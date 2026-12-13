'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import type { OrganizationState } from '@trybun/contracts/organizations';
import { EmptyText } from '@trybun/ui/components/empty-text';
import { Section } from '@trybun/ui/components/section';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { InfiniteListState } from '../../app-shell/components/infinite-list-state.js';
import { ListRow, RowContent, RowList, RowTitle } from '../../app-shell/components/list-row.js';
import { organizationsQueryOptions } from '../../organizations/queries.js';
import { organizationHref } from '../../organizations/search-params.js';

/**
 * The organizations that may access a project, for the Administrator (§7.3): read-only, each
 * linking to the organization, where the access is changed – one way to edit it. The active and
 * the archived ones are two lists of their own, each under its heading with its loading, its
 * error and **Try again**, its empty text and its **Show more**, named after its list, so a
 * failure of one never stands for the other (#626, #719 step 3b decisions 7672047508). Archived
 * ones stay in sight: their members may still have access.
 */
export function ProjectOrganizations({ projectId }: { projectId: string }) {
  const t = useTranslations('projects.organizations');
  return (
    <Section
      headingId="project-organizations-title"
      title={t('title')}
      description={t('description')}
    >
      <OrganizationGroup projectId={projectId} state="active" />
      <OrganizationGroup projectId={projectId} state="archived" />
    </Section>
  );
}

/** The organizations of one state that may access the project, under an `h3`. */
function OrganizationGroup({ projectId, state }: { projectId: string; state: OrganizationState }) {
  const t = useTranslations('projects.organizations');
  const errorMessage = useErrorMessage();
  const options = organizationsQueryOptions(browserApiClient, state, projectId);
  const organizations = useInfiniteQuery(options);
  const list = useRef<HTMLUListElement>(null);
  return (
    <Section
      headingId={`project-organizations-${state}`}
      title={t(`${state}.title`)}
      headingLevel={3}
    >
      <InfiniteListState
        query={organizations}
        queryKey={options.queryKey}
        loadingText={t(`${state}.loading`)}
        errorMessage={errorMessage}
        // Under the `h3` of the list.
        headingLevel={4}
        empty={<EmptyText>{t(`${state}.empty`)}</EmptyText>}
        loadMoreLabel={t(`${state}.loadMore`)}
        list={list}
      >
        {(items) => (
          <RowList ref={list}>
            {items.map((organization) => (
              <ListRow
                key={organization.id}
                loadMoreId={organization.id}
                href={organizationHref(organization.id)}
              >
                <RowContent>
                  <RowTitle>{organization.name}</RowTitle>
                </RowContent>
              </ListRow>
            ))}
          </RowList>
        )}
      </InfiniteListState>
    </Section>
  );
}
