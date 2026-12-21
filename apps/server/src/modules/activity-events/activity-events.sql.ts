import { type CommentKind, commentKindSchema } from '@trybun/contracts/comments';
import { z } from 'zod';
import type { PrismaService } from '../../platform/database/prisma.service.js';

const deletedCommentKindRowSchema = z.object({ commentId: z.string(), kind: commentKindSchema });

/**
 * The kinds of deleted comments of a ticket, from their `comment_deleted` events, which have always
 * stored the kind (§4.5, S1-12). A comment and its events belong to one ticket, so the ticket's
 * index bounds the read. Raw SQL, as Prisma filters a JSON path by one value only.
 */
export async function deletedCommentKinds(
  prisma: PrismaService,
  ticketId: string,
  commentIds: readonly string[],
): Promise<Map<string, CommentKind>> {
  const rows = await prisma.$queryRaw<unknown[]>`
    SELECT "data" ->> 'commentId' AS "commentId", "data" ->> 'kind' AS "kind"
    FROM "activity_events"
    WHERE "ticket_id" = ${ticketId}::uuid
      AND "type" = 'comment_deleted'
      AND "data" ->> 'commentId' = ANY(${[...commentIds]}::text[])`;
  return new Map(
    rows.map((row) => {
      const { commentId, kind } = deletedCommentKindRowSchema.parse(row);
      return [commentId, kind];
    }),
  );
}
