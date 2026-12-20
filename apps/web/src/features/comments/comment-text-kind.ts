import type { CommentKind, CommentResponse } from '@trybun/contracts/comments';

/**
 * The variant of a text that names one comment (S1-22 PR 6a): the team view names its kind – an
 * internal note or a public comment, which look different there and must never be mistaken for
 * each other (§6.1) – and the portal, where every comment is public, says only "comment".
 */
export type CommentTextKind = CommentKind | 'comment';

/** The text variant of a comment as the API gives it: only the team's response carries its kind. */
export function commentTextKind(comment: CommentResponse): CommentTextKind {
  return 'kind' in comment ? comment.kind : 'comment';
}

/** The text variant of a comment being written, from the kind chosen in its form. */
export function draftTextKind(kind: CommentKind, isTeam: boolean): CommentTextKind {
  return isTeam ? kind : 'comment';
}
