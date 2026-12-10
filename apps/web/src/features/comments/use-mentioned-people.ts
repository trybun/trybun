'use client';

import { type CommentMention, HIDDEN_MENTION_ID } from '@trybun/contracts/comments';
import type { MarkdownProps } from '@trybun/ui/components/markdown';
import { usePersonName } from '../users/components/person-name.js';

/**
 * The mentioned people of a text as the Markdown renders them (S1-12 Q2): a person the identity
 * rule hides reaches the reader as `@{customer}` and shows as "Customer" (§5.4); every other
 * person is named by `PersonName` (#727).
 */
export function useMentionedPeople(
  mentions: readonly CommentMention[],
): NonNullable<MarkdownProps['mentions']>[number][] {
  const personName = usePersonName({ isMention: true });
  return mentions.map((person) => ({
    id: person.id,
    displayName: personName(person.id === HIDDEN_MENTION_ID ? null : person),
  }));
}
