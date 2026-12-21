'use client';

import type { ActivityEventResponse, ActivityEventValue } from '@trybun/contracts/activity-events';
import {
  ticketIdentifier,
  ticketPrioritySchema,
  ticketStatusSchema,
  ticketTypeSchema,
  ticketVisibilitySchema,
  ticketWaitingReasonSchema,
} from '@trybun/contracts/tickets';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { TimelineEvent } from '../../comments/components/timeline-event.js';
import { PriorityBadge } from './priority-badge.js';
import { StatusBadge } from './status-badge.js';
import { type PersonNameSubject, usePersonName } from '../../users/components/person-name.js';

/**
 * A person in a snapshot (§4.5): the name at the time of the change, with whether the account is
 * anonymized and the GitHub login as they are now (#727); a snapshot without them is a person
 * without state.
 */
function personSnapshotOf(value: ActivityEventValue | undefined): PersonNameSubject {
  return typeof value === 'object' && value !== null && 'displayName' in value
    ? value
    : { displayName: null };
}

/** The name of a file in a snapshot (§4.5). */
function fileNameOf(value: ActivityEventValue | undefined): string {
  return typeof value === 'object' && value !== null && 'displayName' in value
    ? (value.displayName ?? '')
    : '';
}

/** A text value of an event, e.g. a title. */
function textOf(value: ActivityEventValue | undefined): string {
  return typeof value === 'string' ? value : '';
}

/** The identifier of a ticket in a snapshot (§4.5), e.g. the original of a duplicate. */
function ticketSnapshotOf(value: unknown): string | undefined {
  return typeof value === 'object' && value !== null && 'projectKey' in value && 'number' in value
    ? ticketIdentifier(String(value.projectKey), Number(value.number))
    : undefined;
}

/**
 * One event of the team's activity timeline (§4.5): its catalogue text with the person – "System"
 * for an automatic change, "Deleted user" for an anonymized actor – the codes with their labels in
 * the reader's language – a status or a priority as its badge (§18.2) – the references with the
 * snapshot names of the event, and its time.
 */
export function ActivityEventItem({ event }: { event: ActivityEventResponse }) {
  const text = useEventText(event);
  return (
    <TimelineEvent at={event.createdAt} loadMoreId={event.id}>
      {text}
    </TimelineEvent>
  );
}

function useEventText(event: ActivityEventResponse): ReactNode {
  const t = useTranslations('tickets');
  const personName = usePersonName();
  const person = event.actor === null ? t('timeline.system') : personName(event.actor);
  // The changed value of a change event; a comment event (S1-12) has none.
  const data = event.data !== null && 'from' in event.data ? event.data : null;
  // The comment of a comment event and its kind, which every entry names as the team view names
  // it (§6.1, S1-22 question 34); the API gives the kind of every such event.
  const comment = event.data !== null && 'commentId' in event.data ? event.data : null;
  const assignee = (value: ActivityEventValue | undefined) => personName(personSnapshotOf(value));
  // A status or a priority is its badge; a value this version does not know stays its code.
  const status = (value: unknown) => () => {
    const parsed = ticketStatusSchema.safeParse(value);
    return parsed.success ? <StatusBadge status={parsed.data} /> : String(value);
  };
  const type = (value: unknown) => {
    const parsed = ticketTypeSchema.safeParse(value);
    return parsed.success ? t(`types.${parsed.data}`) : t('view.notSet');
  };
  const priority = (value: unknown) => () => {
    const parsed = ticketPrioritySchema.safeParse(value);
    return parsed.success ? <PriorityBadge priority={parsed.data} /> : String(value);
  };
  const visibility = (value: unknown) => {
    const parsed = ticketVisibilitySchema.safeParse(value);
    return parsed.success ? t(`visibilities.${parsed.data}`) : String(value);
  };
  const original = (value: unknown) => ticketSnapshotOf(value) ?? '';
  switch (event.type) {
    case 'title_changed':
      return t('timeline.events.titleChanged', {
        person,
        from: textOf(data?.from),
        to: textOf(data?.to),
      });
    case 'description_edited':
      return t('timeline.events.descriptionEdited', { person });
    case 'type_changed':
      return t('timeline.events.typeChanged', {
        person,
        from: type(data?.from),
        to: type(data?.to),
      });
    case 'priority_changed':
      return t.rich('timeline.events.priorityChanged', {
        person,
        from: priority(data?.from),
        to: priority(data?.to),
      });
    case 'assignee_changed':
      if (data?.from == null) {
        return t('timeline.events.assigneeSet', { person, assignee: assignee(data?.to) });
      }
      if (data.to === null) {
        return t('timeline.events.assigneeRemoved', { person, assignee: assignee(data.from) });
      }
      return t('timeline.events.assigneeChanged', {
        person,
        from: assignee(data.from),
        to: assignee(data.to),
      });
    case 'status_changed':
      return statusText();
    case 'duplicate_original_changed':
      return t('timeline.events.duplicateOriginalChanged', {
        person,
        from: original(data?.from),
        to: original(data?.to),
      });
    case 'duplicate_link_removed':
      return t('timeline.events.duplicateLinkRemoved', { person, original: original(data?.from) });
    case 'rejection_reason_changed':
      return t('timeline.events.rejectionReasonChanged', { person });
    case 'attachment_added':
      return t('timeline.events.attachmentAdded', { person, file: fileNameOf(data?.to) });
    case 'attachment_deleted':
      return t('timeline.events.attachmentDeleted', { person, file: fileNameOf(data?.from) });
    case 'visibility_changed':
      return t('timeline.events.visibilityChanged', {
        person,
        from: visibility(data?.from),
        to: visibility(data?.to),
      });
    case 'sharing_requested':
      return t('timeline.events.sharingRequested', { person });
    case 'sharing_request_withdrawn':
      return t('timeline.events.sharingRequestWithdrawn', { person });
    case 'sharing_approved':
      return t('timeline.events.sharingApproved', { person });
    case 'sharing_rejected':
      return t('timeline.events.sharingRejected', { person });
    case 'comment_edited':
      return comment && t(`timeline.events.commentEdited.${comment.kind}`, { person });
    case 'comment_deleted':
      return comment && t(`timeline.events.commentDeleted.${comment.kind}`, { person });
    case 'comment_redacted':
      return comment && t(`timeline.events.commentRedacted.${comment.kind}`, { person });
    case 'description_redacted':
      return t('timeline.events.descriptionRedacted', { person });
  }

  /**
   * A status change (S1-06): a duplicate names its original, a reopen says so, a wait names its
   * reason, and a new reason of an unchanged wait is a change of the reason only.
   */
  function statusText(): ReactNode {
    const from = data?.from;
    const to = data?.to;
    const reason = ticketWaitingReasonSchema.safeParse(
      data !== null && 'waitingReason' in data ? data.waitingReason : undefined,
    );
    const duplicateOf = data !== null && 'duplicateOf' in data ? data.duplicateOf : undefined;
    const isReopen = data !== null && 'reopen' in data && data.reopen === true;
    if (duplicateOf != null) {
      return t('timeline.events.markedDuplicate', { person, original: original(duplicateOf) });
    }
    if (from === to && reason.success) {
      return t('timeline.events.waitingReasonChanged', {
        person,
        reason: t(`waitingReasons.${reason.data}`),
      });
    }
    const values = { person, from: status(from), to: status(to) };
    if (reason.success) {
      const withReason = { ...values, reason: t(`waitingReasons.${reason.data}`) };
      return isReopen
        ? t.rich('timeline.events.reopenedWaiting', withReason)
        : t.rich('timeline.events.statusChangedWaiting', withReason);
    }
    return isReopen
      ? t.rich('timeline.events.reopened', values)
      : t.rich('timeline.events.statusChanged', values);
  }
}
