import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { PageHeader } from '@trybun/ui/components/page-header';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { pageTitle } from '../../../../features/app-shell/page-title.js';
import { LazyNewProjectDialog } from '../../../../features/projects/components/lazy-new-project-dialog.js';
import { ProjectStateTabs } from '../../../../features/projects/components/project-state-tabs.js';
import { projectsQueryOptions } from '../../../../features/projects/queries.js';
import { projectsSearchParamsSchema } from '../../../../features/projects/search-params.js';
import { currentUserQueryOptions } from '../../../../features/users/queries.js';
import { getServerApiClient } from '../../../../lib/api-client/server-api-client.js';
import { requireSession } from '../../../../lib/auth/session.js';
import { getServerQueryClient } from '../../../../lib/query-client/server-query-client.js';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('projects');
  return pageTitle(t('title'));
}

/**
 * The Projects page (§7.3): the projects the person can see, active or archived, and – for the
 * Administrator – New project. One list serves every role through `allowedActions` (Rule 2). As a
 * list it uses the full width of the content area (§2.9).
 */
export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { state } = projectsSearchParamsSchema.parse(await searchParams);
  await requireSession();
  const [t, client] = await Promise.all([getTranslations('projects'), getServerApiClient()]);
  const queryClient = getServerQueryClient();
  await Promise.all([
    queryClient.prefetchInfiniteQuery(projectsQueryOptions(client, state)),
    queryClient.prefetchQuery(currentUserQueryOptions(client)),
  ]);
  const user = queryClient.getQueryData(currentUserQueryOptions(client).queryKey);
  // The same action in the header and in the empty Active tab (#719 step 3 decision 4).
  const createAction = user?.allowedActions.includes('create_project') === true && (
    <LazyNewProjectDialog />
  );
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('title')} actions={createAction} />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <ProjectStateTabs state={state} createAction={createAction} />
      </HydrationBoundary>
    </div>
  );
}
