import { Injectable } from '@nestjs/common';
import type {
  ActivityEvent,
  ActivityEventPage,
  ActivityEventResponse,
  ActivityEventSource,
  ActivityEventType,
  ActivityEventValue,
  ListActivityEventsQuery,
} from '@trybun/contracts/activity-events';
import { activityEventTypeSchema } from '@trybun/contracts/activity-events';
import type { CommentKind } from '@trybun/contracts/comments';
import { z } from 'zod';
import type { Prisma } from '../../generated/prisma/client.js';
import type { UserPrincipal } from '../../platform/authentication/principal.js';
import { decodeCursor, encodeCursor } from '../../platform/database/cursor.js';
import { PrismaService, type Transaction } from '../../platform/database/prisma.service.js';
import {
  identitySelect,
  PERSON_REFERENCE_SELECT,
  type PersonReferenceRow,
  personReference,
  visiblePerson,
} from '../users/visible-person.js';
import { deletedCommentKinds } from './activity-events.sql.js';
import {
  commentIdsWithoutKind,
  type ReadActivityEventData,
  readActivityEventDataSchema,
  withCommentKind,
} from './domain/comment-kinds.js';
import { originalIdsOf, toEndUserEvent } from './domain/end-user-events.js';
import { fieldChanges, type TrackedTicketFields } from './domain/field-changes.js';
import {
  type StoredActivityEventData,
  storedActivityEventDataSchema,
} from './domain/stored-data.js';

/**
 * The kinds of existing comments by their IDs, read by the module that owns them (§18.3): the
 * caller passes it, as the comments module records its events through this one.
 */
export type CommentKindsOf = (
  commentIds: readonly string[],
) => Promise<ReadonlyMap<string, CommentKind>>;

/** Who made a change: a person, or the system for an automatic change (§4.5). */
export type ActivityActor = { userId: string } | { automaticSource: ActivityEventSource };

const EVENT_SELECT = {
  id: true,
  type: true,
  data: true,
  automaticSource: true,
  createdAt: true,
  actor: { select: PERSON_REFERENCE_SELECT },
} satisfies Prisma.ActivityEventSelect;

type EventRow = Prisma.ActivityEventGetPayload<{ select: typeof EVENT_SELECT }>;

/**
 * The response shape of an event (§18.3): the actor's reference as it is now, the snapshots of
 * `data` as they were at the time of the change.
 */
function toEventResponse(
  principal: UserPrincipal,
  row: EventRow,
  data: ReadActivityEventData | null,
  commentKinds: ReadonlyMap<string, CommentKind>,
): ActivityEvent {
  return {
    id: row.id,
    type: activityEventTypeSchema.parse(row.type),
    data: withCommentKind(data, commentKinds),
    actor: row.actor === null ? null : personReference(principal, row.actor),
    automaticSource: row.automaticSource,
    createdAt: row.createdAt.toISOString(),
  };
}

/** The IDs of the people whose snapshots an event's data holds: the assignees of a change (§4.5). */
function personSnapshotIdsOf(event: ActivityEvent): string[] {
  if (event.type !== 'assignee_changed' || event.data === null || !('from' in event.data)) {
    return [];
  }
  return [event.data.from, event.data.to].flatMap((value) =>
    typeof value === 'object' && value !== null && 'displayName' in value ? [value.id] : [],
  );
}

/**
 * An event with the people of its snapshots as their references say now (#727): the stored name
 * stays, whether the account is anonymized and the GitHub login are added.
 */
function withPersonSnapshots(
  principal: UserPrincipal,
  event: ActivityEvent,
  people: ReadonlyMap<string, PersonReferenceRow>,
): ActivityEvent {
  if (personSnapshotIdsOf(event).length === 0 || event.data === null || !('from' in event.data)) {
    return event;
  }
  const withReference = (value: ActivityEventValue): ActivityEventValue => {
    if (typeof value !== 'object' || value === null || !('displayName' in value)) {
      return value;
    }
    const person = people.get(value.id);
    if (person === undefined) {
      return value;
    }
    const { isAnonymized, githubLogin } = personReference(principal, person);
    return { id: value.id, displayName: value.displayName, isAnonymized, githubLogin };
  };
  return {
    ...event,
    data: { ...event.data, from: withReference(event.data.from), to: withReference(event.data.to) },
  };
}

/** The data of an event as it is written: checked, so nothing but the stored shape is kept. */
function storedData(data: StoredActivityEventData | null): StoredActivityEventData | undefined {
  return data === null ? undefined : storedActivityEventDataSchema.parse(data);
}

/** Events are sorted by their time-ordered ID (UUIDv7). */
export const eventSortKeySchema = z.tuple([z.uuid()]);

/**
 * The activity history of tickets (§4.5): immutable events, written in the transaction of the
 * change they record. Other modules write their events through this service; it never reads or
 * writes their records.
 */
@Injectable()
export class ActivityEventsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Records the changes of a ticket from the record before and after the change (§18.3): one
   * internal event per changed field, written with the change in its transaction.
   */
  async recordChanges(
    tx: Transaction,
    actor: ActivityActor,
    ticketId: string,
    before: TrackedTicketFields,
    after: TrackedTicketFields,
  ): Promise<void> {
    const changes = fieldChanges(before, after);
    if (changes.length === 0) {
      return;
    }
    await tx.activityEvent.createMany({
      data: changes.map((change) => ({
        ticketId,
        type: change.type,
        data: storedData(change.data),
        actorId: 'userId' in actor ? actor.userId : null,
        automaticSource: 'automaticSource' in actor ? actor.automaticSource : null,
        isPublic: false,
      })),
    });
  }

  /**
   * Records events a rule of the producing module has decided (§18.3), e.g. a status change, in
   * the transaction of the change; each event says itself whether it is public (§4.5).
   */
  async record(
    tx: Transaction,
    actor: ActivityActor,
    ticketId: string,
    events: readonly {
      type: ActivityEventType;
      data: StoredActivityEventData | null;
      isPublic: boolean;
    }[],
  ): Promise<void> {
    if (events.length === 0) {
      return;
    }
    await tx.activityEvent.createMany({
      data: events.map((event) => ({
        ticketId,
        type: event.type,
        data: storedData(event.data),
        actorId: 'userId' in actor ? actor.userId : null,
        automaticSource: 'automaticSource' in actor ? actor.automaticSource : null,
        isPublic: event.isPublic,
      })),
    });
  }

  /**
   * The events of a ticket for a reader, oldest first (§4.5), in pages of the shared envelope. The
   * caller has checked that the principal may read the ticket and passes the filter of the tickets
   * they read (`accessibleBy`), which decides the originals of duplicates an end user sees.
   */
  async listForViewer(
    principal: UserPrincipal,
    ticketId: string,
    query: ListActivityEventsQuery,
    readableTickets: Prisma.TicketWhereInput,
    commentKindsOf: CommentKindsOf,
  ): Promise<ActivityEventPage> {
    const after = decodeCursor(query.cursor, eventSortKeySchema);
    const items = await this.eventsForViewer(
      principal,
      ticketId,
      { afterId: after?.[0] ?? null, take: query.limit + 1 },
      readableTickets,
      commentKindsOf,
    );
    const page = items.slice(0, query.limit);
    const last = page.at(-1);
    return {
      items: page,
      nextCursor: items.length > query.limit && last !== undefined ? encodeCursor([last.id]) : null,
    };
  }

  /**
   * At most `take` events of a ticket after the event `afterId`, oldest first, in the shape of
   * their reader (§4.5, S1-11 Q9): the team gets every event, an end user only public events with
   * their public data, the originals of duplicates they may read, and no actor the identity rule
   * hides (§5.4). The timeline of comments merges them (S1-12 Q11).
   */
  async eventsForViewer(
    principal: UserPrincipal,
    ticketId: string,
    { afterId, take }: { afterId: string | null; take: number },
    readableTickets: Prisma.TicketWhereInput,
    commentKindsOf: CommentKindsOf,
  ): Promise<ActivityEventResponse[]> {
    const isEndUser = principal.userKind === 'end_user';
    const rows = await this.prisma.activityEvent.findMany({
      where: {
        ticketId,
        ...(isEndUser ? { isPublic: true } : {}),
        ...(afterId === null ? {} : { id: { gt: afterId } }),
      },
      select: EVENT_SELECT,
      orderBy: { id: 'asc' },
      take,
    });
    const data = rows.map((row) =>
      row.data === null ? null : readActivityEventDataSchema.parse(row.data),
    );
    const kinds = await this.kindsOfComments(ticketId, commentIdsWithoutKind(data), commentKindsOf);
    const events = rows.map((row, index) =>
      toEventResponse(principal, row, data[index] ?? null, kinds),
    );
    if (!isEndUser) {
      // Only the team reads the events that hold people: end users get no assignee changes (Q11).
      const personIds = [...new Set(events.flatMap(personSnapshotIdsOf))];
      const people =
        personIds.length === 0
          ? []
          : await this.prisma.user.findMany({
              where: { id: { in: personIds } },
              select: PERSON_REFERENCE_SELECT,
            });
      const byId = new Map(people.map((person) => [person.id, person]));
      return events.map((event) => withPersonSnapshots(principal, event, byId));
    }
    const originalIds = originalIdsOf(events);
    const readableOriginals =
      originalIds.length === 0
        ? []
        : await this.prisma.ticket.findMany({
            where: { AND: [readableTickets, { id: { in: originalIds } }] },
            select: { id: true },
          });
    const readableIds = new Set(readableOriginals.map(({ id }) => id));
    // The actors the identity rule hides from this reader (§5.4, Q9).
    const actorIds = [...new Set(events.flatMap((event) => event.actor?.id ?? []))];
    const actors = await this.prisma.user.findMany({
      where: { id: { in: actorIds } },
      select: identitySelect(principal),
    });
    const hiddenActorIds = new Set(
      actors.filter((actor) => visiblePerson(principal, actor) === null).map(({ id }) => id),
    );
    return events.map((event) => {
      const endUserEvent = toEndUserEvent(event, readableIds);
      return event.actor !== null && hiddenActorIds.has(event.actor.id)
        ? { ...endUserEvent, actor: null }
        : endUserEvent;
    });
  }

  /**
   * The kinds of the comments of events stored without one (S1-22 PR 6a2): a deleted comment's from
   * its `comment_deleted` event, an existing one's from the comments module.
   */
  private async kindsOfComments(
    ticketId: string,
    commentIds: readonly string[],
    commentKindsOf: CommentKindsOf,
  ): Promise<ReadonlyMap<string, CommentKind>> {
    if (commentIds.length === 0) {
      return new Map();
    }
    const deleted = await deletedCommentKinds(this.prisma, ticketId, commentIds);
    const existing = commentIds.filter((id) => !deleted.has(id));
    return new Map([...deleted, ...(existing.length === 0 ? [] : await commentKindsOf(existing))]);
  }
}
