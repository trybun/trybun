'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@trybun/ui/components/dialog';
import type { CommentMention } from '@trybun/contracts/comments';
import { EmptyText } from '@trybun/ui/components/empty-text';
import { Markdown, type MarkdownProps } from '@trybun/ui/components/markdown';
import { Text } from '@trybun/ui/components/text';
import { DATE_TIME } from '@trybun/ui/components/timestamp';
import { loadMoreItem } from '@trybun/ui/lib/load-more-item';
import { useFormatter, useTranslations } from 'next-intl';
import { useRef } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { QueryLoadMore } from '../../app-shell/components/query-load-more.js';
import { commentRevisionsQueryOptions, descriptionRevisionsQueryOptions } from '../queries.js';
import { useMentionedPeople } from '../use-mentioned-people.js';

/** The text whose history is shown: a comment or a ticket's description. */
export type RevisedText = { commentId: string } | { ticketId: string };

/**
 * The edit history of a text (§6.1, S1-12 Q3): its earlier versions, newest first, each with the
 * person who wrote it and when, rendered as Markdown. A bottom sheet on phones (§18.6).
 */
export function RevisionsDialog({
  text,
  size,
  imageIds,
  onClose,
}: {
  text: RevisedText;
  /** The size the text is shown at on the page; reading text by default. */
  size?: MarkdownProps['size'];
  imageIds: readonly string[];
  onClose: () => void;
}) {
  const t = useTranslations('comments');
  const list = useRef<HTMLOListElement>(null);
  const format = useFormatter();
  const errorMessage = useErrorMessage();
  const revisions = useInfiniteQuery(
    'commentId' in text
      ? commentRevisionsQueryOptions(browserApiClient, text.commentId)
      : descriptionRevisionsQueryOptions(browserApiClient, text.ticketId),
  );
  const items = revisions.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <Dialog
      defaultOpen
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('history.title')}</DialogTitle>
          <DialogDescription>{t('history.description')}</DialogDescription>
        </DialogHeader>
        {/* The padding keeps the focus indicator of a version inside the scrolling list. */}
        <ol ref={list} className="-m-1 flex max-h-96 flex-col gap-4 overflow-y-auto p-1">
          {items.map((revision) => (
            <li key={revision.id} className="flex flex-col gap-1 border-b border-border pb-3">
              <Text
                render={<span />}
                className="self-start text-muted-foreground"
                {...loadMoreItem(revision.id)}
              >
                {t('history.writtenBy', {
                  person:
                    revision.author === null
                      ? t('customer')
                      : (revision.author.displayName ?? t('unknownPerson')),
                  time: format.dateTime(new Date(revision.writtenAt), DATE_TIME),
                })}
              </Text>
              <RevisionBody
                body={revision.body}
                size={size}
                mentions={revision.mentions}
                imageIds={imageIds}
              />
            </li>
          ))}
        </ol>
        {revisions.isSuccess && items.length === 0 && <EmptyText>{t('history.empty')}</EmptyText>}
        <QueryLoadMore
          error={revisions.isError ? revisions.error : null}
          errorMessage={errorMessage(revisions.error)}
          headingLevel={3}
          offersReload={revisions.isLoadingError}
          isFetching={revisions.isFetching}
          isFetchingNextPage={revisions.isFetchingNextPage}
          isPaused={revisions.isPaused}
          hasNextPage={revisions.hasNextPage}
          onLoadMore={() => void revisions.fetchNextPage()}
          list={list}
        />
      </DialogContent>
    </Dialog>
  );
}

/** A version of the text with the people it mentions as the reader may see them (§5.4). */
function RevisionBody({
  body,
  size,
  mentions,
  imageIds,
}: {
  body: string;
  size: MarkdownProps['size'];
  mentions: readonly CommentMention[];
  imageIds: readonly string[];
}) {
  const people = useMentionedPeople(mentions);
  return (
    <Markdown size={size} attachmentImageIds={imageIds} mentions={people}>
      {body}
    </Markdown>
  );
}
