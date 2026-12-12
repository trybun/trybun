'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { Notice } from '@trybun/ui/components/notice';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { InfiniteListState } from '../../app-shell/components/infinite-list-state.js';
import { projectsQueryOptions } from '../../projects/queries.js';
import { portalProjectHref } from '../hrefs.js';
import { ListRow, RowContent, RowList, RowTitle } from '../../app-shell/components/list-row.js';

/**
 * The active projects of an end user on the portal root (§5.7): one large card per project,
 * opening its project home – one column on phones, two from the tablet width on (Rule 9). Its states
 * – loading, a failed first read with **Try again**, empty – are those of `InfiniteListState`
 * (§18.2).
 */
export function PortalProjectList() {
  const t = useTranslations('portal.root');
  const list = useRef<HTMLUListElement>(null);
  const errorMessage = useErrorMessage();
  const options = projectsQueryOptions(browserApiClient, 'active');
  const projects = useInfiniteQuery(options);
  return (
    <InfiniteListState
      query={projects}
      queryKey={options.queryKey}
      loadingText={t('loading')}
      errorMessage={errorMessage(projects.error)}
      headingLevel={2}
      // The page shows the empty state itself when its prefetch read the projects; this one follows
      // a read of the browser, after a failed prefetch (#428).
      empty={
        <Notice title={t('emptyTitle')} headingLevel={2} className="max-w-prose">
          {t('emptyDescription')}
        </Notice>
      }
      loadMoreLabel={t('loadMore')}
      list={list}
      className="flex flex-col gap-4"
    >
      {(items) => (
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
      )}
    </InfiniteListState>
  );
}
