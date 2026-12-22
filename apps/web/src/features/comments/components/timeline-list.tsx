'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { ActivityEventResponse } from '@trybun/contracts/activity-events';
import type { CommentResponse } from '@trybun/contracts/comments';
import type { TicketResponse } from '@trybun/contracts/tickets';
import { useKeepFocusInList } from '@trybun/ui/hooks/use-keep-focus-in-list';
import { cn } from '@trybun/ui/lib/utils';
import { useTranslations } from 'next-intl';
import { type ReactNode, type RefObject, useRef } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { InfiniteListState } from '../../app-shell/components/infinite-list-state.js';
import {
  referencedAttachmentIds,
  ticketImageIdsOf,
} from '../../attachments/markdown-references.js';
import { attachmentsQueryOptions } from '../../attachments/queries.js';
import { timelineQueryOptions } from '../queries.js';
import { CommentForm } from './comment-form.js';
import { CommentItem } from './comment-item.js';

/**
 * The timeline of a ticket (S1-12 Q11): its comments and its activity events in one list, oldest
 * first, 50 per page with **Show more**, and the comment field at its end. The shells render the
 * opening item and the events their way; the comments look the same in both. An image shows
 * inline when its attachment belongs to the ticket or to one of the comments the reader sees
 * (§13.3), and a file being checked follows its check (Q7). The list is prefetched on the server; when the browser reads it, its loading status or
 * its error with **Try again** stands below the opening item, and the comment field stays usable
 * (#620, #719 step 3b).
 */
export function TimelineList({
  ticket,
  isTeam,
  attachmentMaxSizeMb,
  opening,
  renderEvent,
  showMoreLabel,
}: {
  ticket: TicketResponse;
  isTeam: boolean;
  attachmentMaxSizeMb: number;
  /** The first item: who opened the ticket and when. */
  opening: ReactNode;
  renderEvent: (event: ActivityEventResponse) => ReactNode;
  /** Another text for **Show more**, e.g. "Show more history" in the portal. */
  showMoreLabel?: string;
}) {
  const t = useTranslations('comments');
  const errorMessage = useErrorMessage();
  const list = useRef<HTMLOListElement>(null);
  const options = timelineQueryOptions(browserApiClient, ticket.id);
  const timeline = useInfiniteQuery(options);
  const items = timeline.data?.pages.flatMap((page) => page.items) ?? [];
  const comments = items.flatMap((item) => (item.type === 'comment' ? [item.comment] : []));
  const { imageIds, withCurrentFiles } = useTimelineFiles(ticket, comments);
  return (
    <>
      {/* The opening item comes from the ticket: it stands above the state of the list, which is
          its own list until the items are read. */}
      {timeline.data === undefined && <ol className={TIMELINE_CLASSES}>{opening}</ol>}
      <InfiniteListState
        query={timeline}
        queryKey={options.queryKey}
        loadingText={t('loadingTimeline')}
        errorMessage={errorMessage}
        headingLevel={3}
        loadMoreLabel={showMoreLabel}
        list={list}
      >
        {(items) => (
          <TimelineEntries list={list}>
            {opening}
            {items.map((item) =>
              item.type === 'comment' ? (
                <CommentItem
                  key={item.comment.id}
                  comment={withCurrentFiles(item.comment)}
                  isTeam={isTeam}
                  imageIds={imageIds}
                  attachmentMaxSizeMb={attachmentMaxSizeMb}
                />
              ) : (
                renderEvent(item.event)
              ),
            )}
          </TimelineEntries>
        )}
      </InfiniteListState>
      <CommentForm
        ticket={ticket}
        isTeam={isTeam}
        imageIds={imageIds}
        attachmentMaxSizeMb={attachmentMaxSizeMb}
      />
    </>
  );
}

/** The line of the timeline, with its items to its right. */
const TIMELINE_CLASSES = cn('flex flex-col gap-3 border-l border-border pl-4');

/**
 * The files of the loaded comments, read by their IDs in one request: the attachments the comments
 * reference and those the timeline read while they were being checked. The timeline is not polled –
 * every page of it would be read again – so this read follows the checks (§18.5, Q7) and
 * `withCurrentFiles` puts its answer in the place of a file the timeline holds in `quarantine`.
 * `imageIds` are the images shown inline (§13.3): the available images of the comments, and the
 * ticket's own images the comments reference.
 */
function useTimelineFiles(ticket: TicketResponse, comments: readonly CommentResponse[]) {
  const referencedIds = referencedAttachmentIds(comments.map((comment) => comment.body).join('\n'));
  const checkedIds = comments.flatMap((comment) =>
    comment.attachments
      .filter((attachment) => attachment.status === 'quarantine')
      .map((attachment) => attachment.id),
  );
  const files = useQuery(
    attachmentsQueryOptions(browserApiClient, [...new Set([...referencedIds, ...checkedIds])]),
  );
  const byId = new Map((files.data ?? []).map((attachment) => [attachment.id, attachment]));
  // The end of a check is final: only a file the timeline holds in `quarantine` can be out of date.
  const withCurrentFiles = (comment: CommentResponse): CommentResponse => ({
    ...comment,
    attachments: comment.attachments.map((attachment) =>
      attachment.status === 'quarantine' ? (byId.get(attachment.id) ?? attachment) : attachment,
    ),
  });
  const commentImages = comments.flatMap((comment) =>
    withCurrentFiles(comment)
      .attachments.filter((attachment) => attachment.isImage && attachment.status === 'available')
      .map((attachment) => attachment.id),
  );
  const imageIds = [
    ...new Set([...ticketImageIdsOf(files.data ?? [], ticket.id), ...commentImages]),
  ];
  return { imageIds, withCurrentFiles };
}

/**
 * The read entries of the timeline. A comment deleted while it holds the focus gives the focus to
 * the same control of the next entry, else of the one before (`keepFocusInList`, §18 situation map,
 * the focus table); the list is mounted once the entries are read, so it keeps the focus from here.
 */
function TimelineEntries({
  list,
  children,
}: {
  list: RefObject<HTMLOListElement | null>;
  children: ReactNode;
}) {
  useKeepFocusInList(list);
  return (
    <ol ref={list} className={TIMELINE_CLASSES}>
      {children}
    </ol>
  );
}
