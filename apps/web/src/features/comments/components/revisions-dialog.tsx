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
import { InfiniteListState } from '../../app-shell/components/infinite-list-state.js';
import { commentRevisionsQueryOptions, descriptionRevisionsQueryOptions } from '../queries.js';
import { useMentionedPeople } from '../use-mentioned-people.js';
import { usePersonName } from '../../users/components/person-name.js';

/** The text whose history is shown: a comment or a ticket's description. */
export type RevisedText = { commentId: string } | { ticketId: string };

/**
 * The edit history of a text (§6.1, S1-12 Q3): its earlier versions, newest first, each with the
 * person who wrote it and when, rendered as Markdown. A bottom sheet on phones (§18.6). Its loading
 * status and its error with **Try again** stand in the dialog, which a reload would close (#620,
 * #719 step 3b); a successful **Try again** takes the focus to the first version.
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
  const personName = usePersonName();
  const list = useRef<HTMLOListElement>(null);
  const format = useFormatter();
  const errorMessage = useErrorMessage();
  const options =
    'commentId' in text
      ? commentRevisionsQueryOptions(browserApiClient, text.commentId)
      : descriptionRevisionsQueryOptions(browserApiClient, text.ticketId);
  const revisions = useInfiniteQuery(options);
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
        <InfiniteListState
          query={revisions}
          queryKey={options.queryKey}
          loadingText={t('history.loading')}
          errorMessage={errorMessage}
          headingLevel={3}
          empty={<EmptyText>{t('history.empty')}</EmptyText>}
          list={list}
        >
          {(items) => (
            // The padding keeps the focus indicator of a version inside the scrolling list.
            <ol ref={list} className="-m-1 flex max-h-96 flex-col gap-4 overflow-y-auto p-1">
              {items.map((revision) => (
                <li key={revision.id} className="flex flex-col gap-1 border-b border-border pb-3">
                  <Text
                    render={<span />}
                    className="self-start text-muted-foreground"
                    {...loadMoreItem(revision.id)}
                  >
                    {t('history.writtenBy', {
                      person: personName(revision.author),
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
          )}
        </InfiniteListState>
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
