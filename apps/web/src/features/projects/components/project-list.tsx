'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import type { ProjectState } from '@trybun/contracts/projects';
import { EmptyText } from '@trybun/ui/components/empty-text';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { LoadingStatus } from '../../app-shell/components/loading-status.js';
import { QueryErrorAlert } from '../../app-shell/components/query-error-alert.js';
import { QueryLoadMore } from '../../app-shell/components/query-load-more.js';
import { projectsQueryOptions } from '../queries.js';
import { projectSettingsHref } from '../search-params.js';
import { ProjectKeyBadge } from './project-key-badge.js';
import {
  ListRow,
  RowContent,
  RowDescription,
  RowList,
  RowTitle,
} from '../../app-shell/components/list-row.js';

/**
 * The projects of one state the person can see, sorted by name (§7.3): one row per project with
 * its name, key and the person's role, opening its settings. Rows are full-width cards with
 * 44 px targets on every device (Rule 9). While the browser reads them, a status says so in their
 * place (§18.5, #428).
 */
export function ProjectList({ state }: { state: ProjectState }) {
  const t = useTranslations('projects');
  const list = useRef<HTMLUListElement>(null);
  const errorMessage = useErrorMessage();
  const projects = useInfiniteQuery(projectsQueryOptions(browserApiClient, state));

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
    // Never the empty list or the empty state, which look like "no projects" (#428).
    return <LoadingStatus fetchStatus={projects.fetchStatus}>{t('list.loading')}</LoadingStatus>;
  }
  const items = projects.data.pages.flatMap((page) => page.items);
  if (items.length === 0) {
    return (
      <EmptyText>{state === 'active' ? t('list.emptyActive') : t('list.emptyArchived')}</EmptyText>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <RowList ref={list}>
        {items.map((project) => (
          <ListRow key={project.id} loadMoreId={project.id} href={projectSettingsHref(project.id)}>
            <RowContent className="md:flex-row md:items-center md:gap-3">
              <RowTitle>{project.name}</RowTitle>
              <span className="flex items-center gap-2">
                <ProjectKeyBadge projectKey={project.key} />
                <RowDescription>
                  {!('role' in project) || project.role === null
                    ? t('list.noRole')
                    : t(`roles.${project.role}`)}
                </RowDescription>
              </span>
            </RowContent>
          </ListRow>
        ))}
      </RowList>
      <QueryLoadMore
        // A list of another state starts the button anew, or a read of the old list would end in
        // the status of the new one (§18.5).
        key={state}
        error={projects.isError ? projects.error : null}
        errorMessage={errorMessage(projects.error)}
        headingLevel={2}
        isFetching={projects.isFetching}
        isFetchingNextPage={projects.isFetchingNextPage}
        isPaused={projects.isPaused}
        hasNextPage={projects.hasNextPage}
        onLoadMore={() => void projects.fetchNextPage()}
        list={list}
      />
    </div>
  );
}
