import type { CommentKind } from '@trybun/contracts/comments';
import type { PrismaService } from '../../platform/database/prisma.service.js';

/**
 * The kinds of deleted comments, from their `comment_deleted` events, which have always stored the
 * kind (§4.5, S1-12; raw SQL, as Prisma filters a JSON path by one value only).
 */
export async function deletedCommentKinds(
  prisma: PrismaService,
  commentIds: readonly string[],
): Promise<Map<string, CommentKind>> {
  const rows = await prisma.$queryRaw<{ commentId: string; kind: CommentKind }[]>`
    SELECT "data" ->> 'commentId' AS "commentId", "data" ->> 'kind' AS "kind"
    FROM "activity_events"
    WHERE "type" = 'comment_deleted' AND "data" ->> 'commentId' = ANY(${[...commentIds]}::text[])`;
  return new Map(rows.map(({ commentId, kind }) => [commentId, kind]));
}
