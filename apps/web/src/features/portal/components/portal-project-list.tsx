'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { Notice } from '@trybun/ui/components/notice';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { LoadingStatus } from '../../app-shell/components/loading-status.js';
import { QueryErrorAlert } from '../../app-shell/components/query-error-alert.js';
import { QueryLoadMore } from '../../app-shell/components/query-load-more.js';
import { projectsQueryOptions } from '../../projects/queries.js';
import { portalProjectHref } from '../hrefs.js';
import { ListRow, RowContent, RowList, RowTitle } from '../../app-shell/components/list-row.js';

/**
 * The active projects of an end user on the portal root (§5.7): one large card per project,
 * opening its project home – one column on phones, two from the tablet width on (Rule 9). While the
 * browser reads them, a status says so in their place (§18.5, #428).
 */
export function PortalProjectList() {
  const t = useTranslations('portal.root');
  const list = useRef<HTMLUListElement>(null);
  const errorMessage = useErrorMessage();
  const projects = useInfiniteQuery(projectsQueryOptions(browserApiClient, 'active'));
  // Only a failure of the first read replaces the rows; a failed **Show more** keeps them (#434).
  if (projects.isLoadingError) {
    return (
      <QueryErrorAlert
        error={projects.error}
        message={errorMessage(projects.error)}
        headingLevel={2}
      />
    );
  }
  if (projects.isPending) {
    // Never the empty grid (#428).
    return <LoadingStatus fetchStatus={projects.fetchStatus}>{t('loading')}</LoadingStatus>;
  }
  const items = projects.data.pages.flatMap((page) => page.items);
  // The page shows the empty state itself when its prefetch read the projects; this one follows a
  // read of the browser, after a failed prefetch (#428).
  if (items.length === 0) {
    return (
      <Notice title={t('emptyTitle')} headingLevel={2} className="max-w-prose">
        {t('emptyDescription')}
      </Notice>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <RowList ref={list} className="grid gap-3 md:grid-cols-2">
        {items.map((project) => (
          <ListRow
            key={project.id}
            loadMoreId={project.id}
            href={portalProjectHref(project.id)}
            size="reading"
          >
            <RowContent>
              <RowTitle>{project.name}</RowTitle>
            </RowContent>
          </ListRow>
        ))}
      </RowList>
      <QueryLoadMore
        error={projects.isError ? projects.error : null}
        errorMessage={errorMessage(projects.error)}
        headingLevel={2}
        isFetching={projects.isFetching}
        isFetchingNextPage={projects.isFetchingNextPage}
        isPaused={projects.isPaused}
        hasNextPage={projects.hasNextPage}
        onLoadMore={() => void projects.fetchNextPage()}
        label={t('loadMore')}
        list={list}
      />
    </div>
  );
}
