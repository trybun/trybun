'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import type { Attachment } from '@trybun/contracts/attachments';
import { AttachmentItem, AttachmentList } from '@trybun/ui/components/attachment-list';
import { Heading } from '@trybun/ui/components/heading';
import { toast } from '@trybun/ui/components/toast';
import { attachmentContentPath } from '@trybun/ui/lib/attachment-path';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { QueryErrorAlert } from '../../app-shell/components/query-error-alert.js';
import { QueryLoadMore } from '../../app-shell/components/query-load-more.js';
import { LazyConfirmDialog } from '../../app-shell/components/lazy-confirm-dialog.js';
import { attachmentStateOf } from '../attachment-state.js';
import { useDeleteAttachment } from '../mutations.js';
import { ticketAttachmentsQueryOptions } from '../queries.js';

/**
 * The attachments of a ticket (§3.2, §13.3): name, size, type icon or thumbnail and state, polled
 * while one is being checked (Q7). **Delete** only when the attachment's `allowedActions` contain
 * `delete`, after a confirmation (Q19), because a deleted file cannot be restored. Nothing is
 * shown for a ticket without attachments. The list is prefetched on the server.
 */
export function TicketAttachments({ ticketId }: { ticketId: string }) {
  const t = useTranslations('attachments');
  const list = useRef<HTMLUListElement>(null);
  const errorMessage = useErrorMessage();
  const attachments = useInfiniteQuery(ticketAttachmentsQueryOptions(browserApiClient, ticketId));
  const deleteAttachment = useDeleteAttachment();
  const [pending, setPending] = useState<Attachment | null>(null);
  // The Delete button of a deleted file is gone when the dialog closes: the list keeps the focus.
  const heading = useRef<HTMLHeadingElement>(null);
  const items = attachments.data?.pages.flatMap((page) => page.items) ?? [];

  function confirmDelete(attachment: Attachment) {
    deleteAttachment.mutate(attachment, {
      onSuccess: () =>
        toast.add({ title: t('deleted', { name: attachment.fileName }), type: 'success' }),
      onError: (error) => toast.add({ title: errorMessage(error), type: 'error' }),
      onSettled: () => setPending(null),
    });
  }

  // A failure replaces the list only when there is nothing to keep – the first read, or a refetch of
  // a ticket without attachments; a failed **Show more** keeps the files loaded (#434).
  if (attachments.isError && items.length === 0) {
    return (
      <QueryErrorAlert
        error={attachments.error}
        message={errorMessage(attachments.error)}
        headingLevel={2}
      />
    );
  }
  if (items.length === 0) {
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
      <QueryLoadMore
        error={attachments.isError ? attachments.error : null}
        errorMessage={errorMessage(attachments.error)}
        headingLevel={3}
        isFetching={attachments.isFetching}
        isFetchingNextPage={attachments.isFetchingNextPage}
        isPaused={attachments.isPaused}
        hasNextPage={attachments.hasNextPage}
        onLoadMore={() => attachments.fetchNextPage()}
        label={t('loadMore')}
        list={list}
      />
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
