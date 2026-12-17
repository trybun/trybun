'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import type { Attachment } from '@trybun/contracts/attachments';
import { AttachmentItem, AttachmentList } from '@trybun/ui/components/attachment-list';
import { EmptyText } from '@trybun/ui/components/empty-text';
import { Heading } from '@trybun/ui/components/heading';
import { announceChange, toast } from '@trybun/ui/components/toast';
import { attachmentContentPath } from '@trybun/ui/lib/attachment-path';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { InfiniteListState } from '../../app-shell/components/infinite-list-state.js';
import { LazyConfirmDialog } from '../../app-shell/components/lazy-confirm-dialog.js';
import { useSectionShown } from '../../app-shell/use-section-shown.js';
import { attachmentStateOf } from '../attachment-state.js';
import { useDeleteAttachment } from '../mutations.js';
import { ticketAttachmentsQueryOptions } from '../queries.js';

/**
 * The attachments of a ticket (§3.2, §13.3): name, size, type icon or thumbnail and state, polled
 * while one is being checked (Q7). **Delete** only when the attachment's `allowedActions` contain
 * `delete`, after a confirmation (Q19), because a deleted file cannot be restored. The list is
 * prefetched on the server, so nothing is shown for a ticket without attachments; when the browser
 * reads it – the prefetch failed – the section shows its loading status, its error with
 * **Try again** or, once shown, its empty text (`useSectionShown`, #719 step 3b).
 */
export function TicketAttachments({ ticketId }: { ticketId: string }) {
  const t = useTranslations('attachments');
  const list = useRef<HTMLUListElement>(null);
  const errorMessage = useErrorMessage();
  const options = ticketAttachmentsQueryOptions(browserApiClient, ticketId);
  const attachments = useInfiniteQuery(options);
  const deleteAttachment = useDeleteAttachment({ draft: false });
  const [pending, setPending] = useState<Attachment | null>(null);
  // The Delete button of a deleted file is gone when the dialog closes: the list keeps the focus.
  const heading = useRef<HTMLHeadingElement>(null);
  const itemCount = attachments.data?.pages.reduce((count, page) => count + page.items.length, 0);
  const isShown = useSectionShown(attachments, itemCount ?? 0);

  function confirmDelete(attachment: Attachment) {
    deleteAttachment.mutate(attachment, {
      onSuccess: () => announceChange(t('deleted', { name: attachment.fileName })),
      onError: (error) => toast.add({ title: errorMessage(error), type: 'error' }),
      onSettled: () => setPending(null),
    });
  }

  if (!isShown) {
    return null;
  }

  return (
    <section aria-labelledby="ticket-attachments" className="flex flex-col gap-2">
      <Heading
        level={2}
        id="ticket-attachments"
        ref={heading}
        tabIndex={-1}
        className="focus-unmarked"
      >
        {t('heading')}
      </Heading>
      <InfiniteListState
        query={attachments}
        queryKey={options.queryKey}
        loadingText={t('loading')}
        errorMessage={errorMessage}
        // Under the `h2` of the section.
        headingLevel={3}
        empty={<EmptyText>{t('empty')}</EmptyText>}
        loadMoreLabel={t('loadMore')}
        list={list}
      >
        {(items) => (
          <AttachmentList ref={list}>
            {items.map((attachment) => {
              const href = attachmentContentPath(attachment.id);
              return (
                <AttachmentItem
                  key={attachment.id}
                  fileName={attachment.fileName}
                  size={attachment.size}
                  contentType={attachment.contentType}
                  href={href}
                  state={attachmentStateOf(attachment.status)}
                  loadMoreId={attachment.id}
                  {...(attachment.isImage ? { thumbnailUrl: href } : {})}
                  {...(attachment.allowedActions.includes('delete')
                    ? { onDelete: () => setPending(attachment) }
                    : {})}
                />
              );
            })}
          </AttachmentList>
        )}
      </InfiniteListState>
      {pending !== null && (
        <LazyConfirmDialog
          title={t('deleteTitle', { name: pending.fileName })}
          description={t('deleteDescription')}
          confirmLabel={t('deleteConfirm')}
          cancelLabel={t('cancel')}
          isDestructive
          // Pending only for its own file: one cancelled while sent may still be under way.
          isPending={deleteAttachment.isPending && deleteAttachment.variables.id === pending.id}
          pendingMessage={t('deleting')}
          finalFocus={heading}
          onConfirm={() => confirmDelete(pending)}
          onClose={() => setPending(null)}
        />
      )}
    </section>
  );
}
