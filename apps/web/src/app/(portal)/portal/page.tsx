import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { buttonVariants } from '@trybun/ui/components/button';
import { Heading } from '@trybun/ui/components/heading';
import { cn } from '@trybun/ui/lib/utils';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation.js';
import { getTranslations } from 'next-intl/server';
import { Notice } from '../../../features/app-shell/components/notice.js';
import { pageTitle } from '../../../features/app-shell/page-title.js';
import { PortalProjectList } from '../../../features/portal/components/portal-project-list.js';
import { myTicketsHref, portalProjectHref } from '../../../features/portal/hrefs.js';
import { projectsQueryOptions } from '../../../features/projects/queries.js';
import { myTicketsQueryOptions } from '../../../features/tickets/queries.js';
import { getServerApiClient } from '../../../lib/api-client/server-api-client.js';
import { requireSession } from '../../../lib/auth/session.js';
import { getServerQueryClient } from '../../../lib/query-client/server-query-client.js';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('portal.root');
  return pageTitle(t('title'));
}

/**
 * The portal root (§5.7, Q4): the active projects of the end user. With exactly one, the server
 * redirects to its project home without rendering the list, so a user with one project lands in it
 * after sign-in; archived projects do not count. Without any, an empty state – with a link to "My
 * tickets" when the user has tickets, e.g. in archived projects.
 */
export default async function PortalRootPage() {
  await requireSession();
  const [t, client] = await Promise.all([getTranslations('portal.root'), getServerApiClient()]);
  const queryClient = getServerQueryClient();
  const options = projectsQueryOptions(client, 'active');
  // Already prefetched by the portal shell for its navigation.
  await queryClient.prefetchInfiniteQuery(options);
  const firstPage = queryClient.getQueryData(options.queryKey)?.pages[0];
  const [onlyProject, ...otherProjects] = firstPage?.items ?? [];
  if (onlyProject !== undefined && otherProjects.length === 0 && firstPage?.nextCursor === null) {
    redirect(portalProjectHref(onlyProject.id));
  }
  if (firstPage !== undefined && onlyProject === undefined) {
    const ticketsOptions = myTicketsQueryOptions(client, { limit: 1 });
    await queryClient.prefetchInfiniteQuery(ticketsOptions);
    const hasTickets =
      (queryClient.getQueryData(ticketsOptions.queryKey)?.pages[0]?.items.length ?? 0) > 0;
    return (
      <Notice
        title={t('emptyTitle')}
        className="max-w-prose"
        action={
          hasTickets && (
            <Link
              href={myTicketsHref()}
              className={cn(buttonVariants({ variant: 'outline' }), 'w-full md:w-fit')}
            >
              {t('myTickets')}
            </Link>
          )
        }
      >
        {t('emptyDescription')}
      </Notice>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <Heading level={1}>{t('title')}</Heading>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <PortalProjectList />
      </HydrationBoundary>
    </div>
  );
}
