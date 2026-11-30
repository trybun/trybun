'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import type { TicketListItemResponse } from '@trybun/contracts/tickets';
import { EmptyText } from '@trybun/ui/components/empty-text';
import { Heading } from '@trybun/ui/components/heading';
import { Identifier } from '@trybun/ui/components/identifier';
import { DATE_TIME } from '@trybun/ui/components/timestamp';
import { cn } from '@trybun/ui/lib/utils';
import { useFormatter, useTranslations } from 'next-intl';
import { useRef, type ReactNode } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { LoadingStatus } from '../../app-shell/components/loading-status.js';
import { QueryErrorAlert } from '../../app-shell/components/query-error-alert.js';
import { QueryLoadMore } from '../../app-shell/components/query-load-more.js';
import { portalTicketHref } from '../../portal/hrefs.js';
import { myTicketsQueryOptions } from '../queries.js';
import { PublicStatusBadge } from './public-status-badge.js';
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
 * to the whole list instead of loading more. While the browser reads them, a status says so in
 * their place (§18.5, #428).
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
  limit?: number;
  /** What the empty list offers, e.g. **Create ticket** in a project that takes tickets. */
  emptyAction?: ReactNode;
}) {
  const t = useTranslations('portal.myTickets');
  const errorMessage = useErrorMessage();
  const list = useRef<HTMLDivElement>(null);
  const tickets = useInfiniteQuery(myTicketsQueryOptions(browserApiClient, { projectId, limit }));
  // Only a failure of the first read replaces the rows; a failed **Show more** keeps them (#434).
  if (tickets.isLoadingError) {
    return (
      <QueryErrorAlert
        error={tickets.error}
        message={errorMessage(tickets.error)}
        headingLevel={headingLevel}
      />
    );
  }
  if (tickets.isPending) {
    // Never the empty list or the empty state, which look like "no tickets" (#428).
    return <LoadingStatus fetchStatus={tickets.fetchStatus}>{t('loading')}</LoadingStatus>;
  }
  const items = tickets.data.pages.flatMap((page) => page.items);
  if (items.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        <EmptyText>{t('empty')}</EmptyText>
        {emptyAction}
      </div>
    );
  }
  const awaiting = items.filter((ticket) => ticket.publicStatus === 'awaiting_reply');
  const others = items.filter((ticket) => ticket.publicStatus !== 'awaiting_reply');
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
      {/* A new page can fill both groups: the focus goes to its first ticket on the page. */}
      <QueryLoadMore
        error={tickets.isError ? tickets.error : null}
        errorMessage={errorMessage(tickets.error)}
        headingLevel={headingLevel}
        isFetching={tickets.isFetching}
        isFetchingNextPage={tickets.isFetchingNextPage}
        isPaused={tickets.isPaused}
        hasNextPage={limit === undefined && tickets.hasNextPage}
        onLoadMore={() => void tickets.fetchNextPage()}
        label={t('loadMore')}
        list={list}
      />
    </div>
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
                <PublicStatusBadge status={ticket.publicStatus} />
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
