'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import type { ProjectState } from '@trybun/contracts/projects';
import { Empty } from '@trybun/ui/components/empty';
import { ArchiveIcon, FolderKanbanIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ReactNode, useRef } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { InfiniteListState } from '../../app-shell/components/infinite-list-state.js';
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
 * 44 px targets on every device (Rule 9). Its states – loading, a failed first read with **Try
 * again**, empty – are those of `InfiniteListState` (§18.2).
 */
export function ProjectList({
  state,
  createAction,
}: {
  state: ProjectState;
  /** **New project** for the empty Active tab, when the person may create projects. */
  createAction?: ReactNode;
}) {
  const t = useTranslations('projects');
  const list = useRef<HTMLUListElement>(null);
  const errorMessage = useErrorMessage();
  const options = projectsQueryOptions(browserApiClient, state);
  const projects = useInfiniteQuery(options);

  return (
    <InfiniteListState
      query={projects}
      queryKey={options.queryKey}
      loadingText={t('list.loading')}
      errorMessage={errorMessage}
      headingLevel={2}
      empty={
        state === 'active' ? (
          <Empty
            icon={FolderKanbanIcon}
            title={t('list.emptyActive.title')}
            headingLevel={2}
            action={createAction}
          >
            {t('list.emptyActive.description')}
          </Empty>
        ) : (
          <Empty icon={ArchiveIcon} title={t('list.emptyArchived.title')} headingLevel={2}>
            {t('list.emptyArchived.description')}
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
          {items.map((project) => (
            <ListRow
              key={project.id}
              loadMoreId={project.id}
              href={projectSettingsHref(project.id)}
            >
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
      )}
    </InfiniteListState>
  );
}
