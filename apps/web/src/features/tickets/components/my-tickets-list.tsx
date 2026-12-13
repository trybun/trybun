'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import type { TicketListItemResponse } from '@trybun/contracts/tickets';
import { Empty } from '@trybun/ui/components/empty';
import { EmptyText } from '@trybun/ui/components/empty-text';
import { TicketIcon } from 'lucide-react';
import { Heading } from '@trybun/ui/components/heading';
import { Identifier } from '@trybun/ui/components/identifier';
import { DATE_TIME } from '@trybun/ui/components/timestamp';
import { cn } from '@trybun/ui/lib/utils';
import { useFormatter, useTranslations } from 'next-intl';
import { useRef, type ReactNode } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { InfiniteListState } from '../../app-shell/components/infinite-list-state.js';
import { portalTicketHref } from '../../portal/hrefs.js';
import { myTicketsQueryOptions } from '../queries.js';
import { StatusBadge } from './status-badge.js';
import {
  ListRow,
  RowContent,
  RowDescription,
  RowList,
  RowTitle,
} from '../../app-shell/components/list-row.js';

/**
 * "My tickets" (§5.7, Q10): the tickets the person requested, those awaiting their reply first
 * under their own heading, then the others, the most recently updated first. Across projects each
 * item names its project. `limit` shows only the first items, e.g. on the project home, which links
 * to the whole list instead of loading more. Its states – loading, a failed first read with **Try
 * again**, empty – are those of `InfiniteListState` (§18.2).
 */
export function MyTicketsList({
  projectId,
  limit,
  emptyAction,
  headingLevel = 2,
}: {
  projectId?: string;
  /** The level of the group headings: 3 inside a section of its own, e.g. on the project home. */
  headingLevel?: 2 | 3;
} & (
  | {
      limit?: undefined;
      /** What the empty page offers, e.g. **Create ticket** in a project that takes tickets. */
      emptyAction?: ReactNode;
    }
  | {
      /** The first items only, in a small section whose empty text offers nothing. */
      limit: number;
      emptyAction?: never;
    }
)) {
  const t = useTranslations('portal.myTickets');
  const errorMessage = useErrorMessage();
  const list = useRef<HTMLDivElement>(null);
  const options = myTicketsQueryOptions(browserApiClient, { projectId, limit });
  const tickets = useInfiniteQuery(options);
  return (
    <InfiniteListState
      query={tickets}
      queryKey={options.queryKey}
      loadingText={t('loading')}
      errorMessage={errorMessage}
      headingLevel={headingLevel}
      empty={
        // The whole page: an empty list; a small section of the project home: its text
        // (#719 step 3 decision 7).
        limit === undefined ? (
          <Empty
            icon={TicketIcon}
            title={t('emptyTitle')}
            headingLevel={headingLevel}
            reading
            action={emptyAction}
          >
            {t('emptyDescription')}
          </Empty>
        ) : (
          <EmptyText>{t('empty')}</EmptyText>
        )
      }
      canLoadMore={limit === undefined}
      loadMoreLabel={t('loadMore')}
      list={list}
      className="flex flex-col gap-6"
    >
      {(items) => {
        const awaiting = items.filter((ticket) => ticket.publicStatus === 'awaiting_reply');
        const others = items.filter((ticket) => ticket.publicStatus !== 'awaiting_reply');
        // A new page can fill both groups: the focus goes to its first ticket on the page.
        return (
          <div ref={list} className="flex flex-col gap-6">
            {awaiting.length > 0 && (
              <TicketGroup
                heading={t('awaitingHeading')}
                tickets={awaiting}
                showsProject={projectId === undefined}
                headingLevel={headingLevel}
                isHighlighted
              />
            )}
            {others.length > 0 && (
              <TicketGroup
                heading={awaiting.length > 0 ? t('otherHeading') : undefined}
                tickets={others}
                showsProject={projectId === undefined}
                headingLevel={headingLevel}
              />
            )}
          </div>
        );
      }}
    </InfiniteListState>
  );
}

function TicketGroup({
  heading,
  tickets,
  showsProject,
  headingLevel,
  isHighlighted = false,
}: {
  heading: string | undefined;
  tickets: TicketListItemResponse[];
  showsProject: boolean;
  headingLevel: 2 | 3;
  isHighlighted?: boolean;
}) {
  const t = useTranslations('portal.myTickets');
  const format = useFormatter();
  return (
    <section className="flex flex-col gap-2" aria-label={heading}>
      {heading !== undefined &&
        (headingLevel === 2 ? (
          <Heading level={2}>{heading}</Heading>
        ) : (
          <Heading level={3}>{heading}</Heading>
        ))}
      <RowList>
        {tickets.map((ticket) => (
          <ListRow
            key={ticket.id}
            loadMoreId={ticket.id}
            href={portalTicketHref(ticket.identifier)}
            size="reading"
            className={cn(isHighlighted && 'border-l-4 border-l-warning')}
          >
            <RowContent>
              <span className="flex flex-wrap items-center gap-2">
                <Identifier className="type-body text-muted-foreground">
                  {ticket.identifier}
                </Identifier>
                <StatusBadge publicStatus={ticket.publicStatus} />
              </span>
              <RowTitle wrap>{ticket.title}</RowTitle>
              <RowDescription>
                {showsProject && `${ticket.project.name} · `}
                {t('updated', {
                  time: format.dateTime(new Date(ticket.updatedAt), DATE_TIME),
                })}
              </RowDescription>
            </RowContent>
          </ListRow>
        ))}
      </RowList>
    </section>
  );
}
