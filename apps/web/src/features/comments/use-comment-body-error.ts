import { useTranslations } from 'next-intl';
import { useErrorMessage } from '../../lib/errors/error-message.js';
import type { CommentTextKind } from './comment-text-kind.js';

/**
 * The message of an error of a comment's text, in the form that writes a comment and in the editor
 * of one: the errors that name the comment name it by its kind (§6.1, question 34 of the situation
 * map) – an empty text, a mention the comment may not make, too many mentions; any other error is
 * the common message of its code.
 */
export function useCommentBodyError(
  textKind: CommentTextKind,
): (code: string | undefined) => string {
  const t = useTranslations('comments');
  const errorMessage = useErrorMessage();
  return (code) => {
    switch (code) {
      case 'comment.mention_not_allowed':
        return t(`mentionNotAllowed.${textKind}`);
      case 'comment.too_many_mentions':
        return t(`tooManyMentions.${textKind}`);
      default:
        return errorMessage(code, { 'string.empty': t(`bodyRequired.${textKind}`) });
    }
  };
}
