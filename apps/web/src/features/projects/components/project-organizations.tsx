'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { Badge } from '@trybun/ui/components/badge';
import { EmptyText } from '@trybun/ui/components/empty-text';
import { Section } from '@trybun/ui/components/section';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { QueryErrorAlert } from '../../app-shell/components/query-error-alert.js';
import { QueryLoadMore } from '../../app-shell/components/query-load-more.js';
import { organizationsQueryOptions } from '../../organizations/queries.js';
import { organizationHref } from '../../organizations/search-params.js';
import { ListRow, RowContent, RowList, RowTitle } from '../../app-shell/components/list-row.js';

/**
 * The organizations that may access a project, for the Administrator (§7.3): read-only, each
 * linking to the organization, where the access is changed – one way to edit it. Active ones come
 * first, archived ones are marked.
 */
export function ProjectOrganizations({ projectId }: { projectId: string }) {
  const t = useTranslations('projects.organizations');
  const errorMessage = useErrorMessage();
  const active = useInfiniteQuery(organizationsQueryOptions(browserApiClient, 'active', projectId));
  const archived = useInfiniteQuery(
    organizationsQueryOptions(browserApiClient, 'archived', projectId),
  );
  // A failure of the first read of either state stands in for the rows; a failed **Show more**
  // keeps them and is shown above its button (#434).
  const list = useRef<HTMLUListElement>(null);
  const loadError = [active, archived].find((query) => query.isLoadingError)?.error ?? null;
  // **Show more** reads the active organizations until all of them are read. One error of a later
  // read is shown above it: that of the query it reads first, so its own failure is never hidden
  // behind an error the other query keeps. An error of the other query stays while a page is
  // read, as the page is not a retry of that query.
  const [paged, other] = active.hasNextPage ? [active, archived] : [archived, active];
  const failed = [paged, other].find((query) => query.isError && !query.isLoadingError);
  const pageError = failed?.error ?? null;
  const items = [active, archived].flatMap(
    (query) => query.data?.pages.flatMap((page) => page.items) ?? [],
  );

  return (
    <Section
      headingId="project-organizations-title"
      title={t('title')}
      description={t('description')}
    >
      {loadError !== null ? (
        // `h3` under the `h2` of the section.
        <QueryErrorAlert error={loadError} message={errorMessage(loadError)} headingLevel={3} />
      ) : (
        active.isSuccess &&
        archived.isSuccess &&
        items.length === 0 && <EmptyText>{t('empty')}</EmptyText>
      )}
      <RowList ref={list}>
        {items.map((organization) => (
          <ListRow
            key={organization.id}
            loadMoreId={organization.id}
            href={organizationHref(organization.id)}
          >
            <RowContent className="flex-row items-center gap-2">
              <RowTitle>{organization.name}</RowTitle>
              {organization.state === 'archived' && (
                <Badge variant="outline">{t('archived')}</Badge>
              )}
            </RowContent>
          </ListRow>
        ))}
      </RowList>
      {/* One button for both lists: the active organizations first, then the archived ones. */}
      <QueryLoadMore
        error={pageError}
        errorMessage={errorMessage(pageError)}
        headingLevel={3}
        isFetching={active.isFetching || archived.isFetching}
        isFetchingNextPage={active.isFetchingNextPage || archived.isFetchingNextPage}
        isPaused={paged.isPaused}
        isErrorOfAnotherRead={failed === other}
        errorSource={failed === active ? 'active' : 'archived'}
        hasErrorElsewhere={loadError !== null}
        hasNextPage={active.hasNextPage || archived.hasNextPage}
        onLoadMore={() => void (active.hasNextPage ? active : archived).fetchNextPage()}
        list={list}
      />
    </Section>
  );
}
