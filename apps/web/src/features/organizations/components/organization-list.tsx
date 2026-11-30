'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import type { OrganizationState } from '@trybun/contracts/organizations';
import { EmptyText } from '@trybun/ui/components/empty-text';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { LoadingStatus } from '../../app-shell/components/loading-status.js';
import { QueryErrorAlert } from '../../app-shell/components/query-error-alert.js';
import { QueryLoadMore } from '../../app-shell/components/query-load-more.js';
import { organizationsQueryOptions } from '../queries.js';
import { organizationHref } from '../search-params.js';
import {
  ListRow,
  RowContent,
  RowDescription,
  RowList,
  RowTitle,
} from '../../app-shell/components/list-row.js';

/**
 * The organizations of one state, sorted by name (§7.3): one row per organization with its name,
 * e-mail domains and member count, opening its detail. Rows are full-width cards with 44 px
 * targets on every device, as the projects list (Rule 9). While the browser reads them, a status
 * says so in their place (§18.5, #428).
 */
export function OrganizationList({ state }: { state: OrganizationState }) {
  const t = useTranslations('organizations.list');
  const list = useRef<HTMLUListElement>(null);
  const errorMessage = useErrorMessage();
  const organizations = useInfiniteQuery(organizationsQueryOptions(browserApiClient, state));

  // Only a failure of the first read replaces the rows; a failed **Show more** keeps them (#434).
  if (organizations.isLoadingError) {
    return (
      <QueryErrorAlert
        error={organizations.error}
        message={errorMessage(organizations.error)}
        headingLevel={3}
      />
    );
  }
  if (organizations.isPending) {
    // Never the empty list or the empty state, which look like "no organizations" (#428).
    return <LoadingStatus fetchStatus={organizations.fetchStatus}>{t('loading')}</LoadingStatus>;
  }
  const items = organizations.data.pages.flatMap((page) => page.items);
  if (items.length === 0) {
    return <EmptyText>{state === 'active' ? t('emptyActive') : t('emptyArchived')}</EmptyText>;
  }
  return (
    <div className="flex flex-col gap-4">
      <RowList ref={list}>
        {items.map((organization) => (
          <ListRow
            key={organization.id}
            loadMoreId={organization.id}
            href={organizationHref(organization.id)}
          >
            <RowContent className="md:flex-row md:items-center md:gap-3">
              <RowTitle>{organization.name}</RowTitle>
              <RowDescription className="min-w-0 flex-1 truncate">
                {organization.domains.length === 0
                  ? t('noDomains')
                  : organization.domains.join(', ')}
              </RowDescription>
              <RowDescription className="whitespace-nowrap">
                {t('memberCount', { count: organization.memberCount })}
              </RowDescription>
            </RowContent>
          </ListRow>
        ))}
      </RowList>
      <QueryLoadMore
        // A list of another state starts the button anew, or a read of the old list would end in
        // the status of the new one (§18.5).
        key={state}
        error={organizations.isError ? organizations.error : null}
        errorMessage={errorMessage(organizations.error)}
        headingLevel={3}
        isFetching={organizations.isFetching}
        isFetchingNextPage={organizations.isFetchingNextPage}
        isPaused={organizations.isPaused}
        hasNextPage={organizations.hasNextPage}
        onLoadMore={() => void organizations.fetchNextPage()}
        list={list}
      />
    </div>
  );
}
