'use client';

import type { CommentResponse } from '@trybun/contracts/comments';
import { AttachmentItem, AttachmentList } from '@trybun/ui/components/attachment-list';
import { Badge } from '@trybun/ui/components/badge';
import { Button } from '@trybun/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@trybun/ui/components/dropdown-menu';
import { Markdown } from '@trybun/ui/components/markdown';
import { Text } from '@trybun/ui/components/text';
import { Timestamp } from '@trybun/ui/components/timestamp';
import { announceChange } from '@trybun/ui/components/toast';
import { useFocusWhenShown } from '@trybun/ui/hooks/use-focus-when-shown';
import { attachmentContentPath } from '@trybun/ui/lib/attachment-path';
import { cn } from '@trybun/ui/lib/utils';
import { loadMoreItem } from '@trybun/ui/lib/load-more-item';
import { EllipsisIcon, LockIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { attachmentStateOf } from '../../attachments/attachment-state.js';
import { useIsOwnUpload } from '../../attachments/use-own-upload.js';
import { LazyConfirmDialog } from '../../app-shell/components/lazy-confirm-dialog.js';
import { useDeleteComment } from '../mutations.js';
import { useMentionedPeople } from '../use-mentioned-people.js';
import { commentTextKind } from '../comment-text-kind.js';
import { CommentEditForm } from './comment-edit-form.js';
import { LazyRedactionDialog } from './lazy-redaction-dialog.js';
import { LazyRevisionsDialog } from './lazy-revisions-dialog.js';
import { EditedMark } from './edited-mark.js';
import { usePersonName } from '../../users/components/person-name.js';

/** Whether the team's shape of a comment is an internal note (§6.1). */
function isInternalNote(comment: CommentResponse): boolean {
  return 'kind' in comment && comment.kind === 'internal';
}

/**
 * A comment in a ticket's timeline (§6.1, S1-12): its author – "Customer" when the identity rule
 * hides them (§5.4) – the time, the text with its mentions, images and files, and the actions
 * `allowedActions` permits in a "⋯" menu: **Edit**, **Delete** after a confirmation, **Redact**
 * (team). An internal note has its own background, a lock icon and the label "Internal note", so
 * colour is never the only signal (§13.4). "edited" opens the history for those who may read it;
 * for the others it is plain text.
 */
export function CommentItem({
  comment,
  isTeam,
  imageIds,
  attachmentMaxSizeMb,
}: {
  comment: CommentResponse;
  /** The team view shows the text as UI text (14 px), the portal as reading text (16 px). */
  isTeam: boolean;
  /** The images the ticket's Markdown shows inline (§13.3). */
  imageIds: readonly string[];
  /** `TRYBUN_ATTACHMENT_MAX_SIZE_MB` of the web server (§13.3). */
  attachmentMaxSizeMb: number;
}) {
  const t = useTranslations('comments');
  const isOwnUpload = useIsOwnUpload();
  const personName = usePersonName();
  const mentions = useMentionedPeople(comment.mentions);
  const deleteComment = useDeleteComment();
  const [dialog, setDialog] = useState<'edit' | 'delete' | 'redact' | 'history' | null>(null);
  const { request: returnFocusToMenu, target: menuTrigger } =
    useFocusWhenShown<HTMLButtonElement>();
  const isNote = isInternalNote(comment);
  const textKind = commentTextKind(comment);
  const textSize = isTeam ? 'compact' : 'reading';
  const can = (action: CommentResponse['allowedActions'][number]) =>
    comment.allowedActions.includes(action);
  const hasActions = can('update') || can('delete') || can('redact');
  const author = personName(comment.author);
  return (
    <li
      className={cn(
        'flex flex-col gap-2 rounded-container border p-3',
        isNote ? 'border-warning-border bg-warning-subtle' : 'border-border bg-card',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 type-body">
          <Text
            render={<span />}
            variant="body-strong"
            className="break-words"
            {...loadMoreItem(comment.id)}
          >
            {author}
          </Text>
          <Timestamp value={comment.createdAt} className="text-muted-foreground" />
          {isNote && (
            <Badge variant="outline">
              <LockIcon aria-hidden />
              {t('internalNote')}
            </Badge>
          )}
          {comment.editedAt !== null && (
            <EditedMark
              onShowHistory={can('read_revisions') ? () => setDialog('history') : undefined}
            />
          )}
        </div>
        {hasActions && dialog !== 'edit' && (
          <DropdownMenu>
            <DropdownMenuTrigger
              ref={menuTrigger}
              render={<Button variant="ghost" size="icon" />}
              aria-label={t(`actions.${textKind}`)}
            >
              <EllipsisIcon aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {can('update') && (
                <DropdownMenuItem onClick={() => setDialog('edit')}>{t('edit')}</DropdownMenuItem>
              )}
              {can('redact') && (
                <DropdownMenuItem onClick={() => setDialog('redact')}>
                  {t('redact')}
                </DropdownMenuItem>
              )}
              {can('delete') && (
                <DropdownMenuItem variant="destructive" onClick={() => setDialog('delete')}>
                  {t('delete')}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {dialog === 'edit' ? (
        <CommentEditForm
          comment={comment}
          textSize={textSize}
          imageIds={imageIds}
          attachmentMaxSizeMb={attachmentMaxSizeMb}
          onClose={() => {
            // Back to the menu that opened the editor, shown again once it closes (§18 situation
            // map, the focus table).
            returnFocusToMenu();
            setDialog(null);
          }}
        />
      ) : (
        <Markdown size={textSize} attachmentImageIds={imageIds} mentions={mentions}>
          {comment.body}
        </Markdown>
      )}
      {comment.attachments.length > 0 && (
        <AttachmentList>
          {comment.attachments.map((attachment) => {
            const href = attachmentContentPath(attachment.id);
            return (
              <AttachmentItem
                key={attachment.id}
                fileName={attachment.fileName}
                size={attachment.size}
                contentType={attachment.contentType}
                href={href}
                state={attachmentStateOf(attachment.status)}
                saysState={isOwnUpload(attachment)}
                {...(attachment.isImage ? { thumbnailUrl: href } : {})}
              />
            );
          })}
        </AttachmentList>
      )}
      {dialog === 'delete' && (
        <LazyConfirmDialog
          title={t(`deleteDialog.title.${textKind}`)}
          description={t(`deleteDialog.description.${textKind}`)}
          confirmLabel={t(`deleteDialog.confirm.${textKind}`)}
          cancelLabel={t('cancel')}
          isDestructive
          pendingMessage={t('deleteDialog.deleting')}
          onConfirm={async () => {
            await deleteComment.mutateAsync({ comment });
            // The timeline keeps the focus at the comment's place (A2).
            announceChange(t(`deleted.${textKind}`));
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'history' && (
        <LazyRevisionsDialog
          text={{ commentId: comment.id }}
          size={textSize}
          imageIds={imageIds}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'redact' && (
        <LazyRedactionDialog
          text={{ comment }}
          imageIds={imageIds}
          onClose={() => setDialog(null)}
        />
      )}
    </li>
  );
}
