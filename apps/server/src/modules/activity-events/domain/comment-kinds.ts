import {
  type ActivityEventData,
  activityEventChangeDataSchema,
  activityEventCommentDataSchema,
} from '@trybun/contracts/activity-events';
import type { CommentKind } from '@trybun/contracts/comments';
import { z } from 'zod';

/**
 * The data of an event as it is read (§4.5). An edit and a redaction of a comment stored no kind
 * before S1-22 PR 6a2; the history is immutable, so those events stay as they are and get the kind
 * when they are read (`withCommentKind`) – the kind of a comment never changes, so it is the kind at
 * the time of the event. Every event written since stores it.
 */
export const readActivityEventDataSchema = z.union([
  activityEventChangeDataSchema,
  activityEventCommentDataSchema.extend({
    kind: activityEventCommentDataSchema.shape.kind.optional(),
  }),
]);
export type ReadActivityEventData = z.infer<typeof readActivityEventDataSchema>;

/** The comments of events stored without their kind, each once. */
export function commentIdsWithoutKind(data: readonly (ReadActivityEventData | null)[]): string[] {
  const ids = data.flatMap((item) =>
    item !== null && 'commentId' in item && item.kind === undefined ? [item.commentId] : [],
  );
  return [...new Set(ids)];
}

/**
 * The data of an event with the kind of its comment: the stored kind, else the one read for it.
 * Every comment of an event either exists or has its `comment_deleted` event, which holds the
 * kind, so a kind that is still missing is a broken invariant, not a case to show.
 */
export function withCommentKind(
  data: ReadActivityEventData | null,
  kinds: ReadonlyMap<string, CommentKind>,
): ActivityEventData | null {
  if (data === null || !('commentId' in data)) {
    return data;
  }
  const kind = data.kind ?? kinds.get(data.commentId);
  if (kind === undefined) {
    throw new Error(`No kind for the comment ${data.commentId} of an activity event`);
  }
  return { ...data, kind };
}
