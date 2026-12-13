'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import type { OrganizationState } from '@trybun/contracts/organizations';
import { Empty } from '@trybun/ui/components/empty';
import { ArchiveIcon, Building2Icon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ReactNode, useRef } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { InfiniteListState } from '../../app-shell/components/infinite-list-state.js';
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
 * targets on every device, as the projects list (Rule 9). Its states – loading, a failed first
 * read with **Try again**, empty – are those of `InfiniteListState` (§18.2).
 */
export function OrganizationList({
  state,
  createAction,
}: {
  state: OrganizationState;
  /** **New organization** for the empty Active tab, when the person may create organizations. */
  createAction?: ReactNode;
}) {
  const t = useTranslations('organizations.list');
  const list = useRef<HTMLUListElement>(null);
  const errorMessage = useErrorMessage();
  const options = organizationsQueryOptions(browserApiClient, state);
  const organizations = useInfiniteQuery(options);

  return (
    <InfiniteListState
      query={organizations}
      queryKey={options.queryKey}
      loadingText={t('loading')}
      errorMessage={errorMessage}
      headingLevel={3}
      empty={
        state === 'active' ? (
          <Empty
            icon={Building2Icon}
            title={t('emptyActive.title')}
            headingLevel={3}
            action={createAction}
          >
            {t('emptyActive.description')}
          </Empty>
        ) : (
          <Empty icon={ArchiveIcon} title={t('emptyArchived.title')} headingLevel={3}>
            {t('emptyArchived.description')}
          </Empty>
        )
      }
      // A list of another state starts the button anew, or a read of the old list would end in
      // the status of the new one (§18.5).
      loadMoreKey={state}
      list={list}
      className="flex flex-col gap-4"
    >
      {(items) => (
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
      )}
    </InfiniteListState>
  );
}
