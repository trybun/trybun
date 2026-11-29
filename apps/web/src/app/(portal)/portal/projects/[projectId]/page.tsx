import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { Alert, AlertDescription } from '@trybun/ui/components/alert';
import { buttonVariants } from '@trybun/ui/components/button';
import { Heading } from '@trybun/ui/components/heading';
import { cn } from '@trybun/ui/lib/utils';
import { ArchiveIcon, PlusIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { RateLimitedNotice } from '../../../../../features/app-shell/components/rate-limited-notice.js';
import { pageTitle } from '../../../../../features/app-shell/page-title.js';
import { myTicketsHref, newTicketHref } from '../../../../../features/portal/hrefs.js';
import { loadPortalProject } from '../../../../../features/portal/project-page.js';
import { MyTicketsList } from '../../../../../features/tickets/components/my-tickets-list.js';
import { myTicketsQueryOptions } from '../../../../../features/tickets/queries.js';
import {
  getServerApiClient,
  metadataAfterRead,
  readOrRateLimited,
} from '../../../../../lib/api-client/server-api-client.js';
import { getServerQueryClient } from '../../../../../lib/query-client/server-query-client.js';

/** The number of the project's tickets the project home shows; **Show all** opens the rest. */
const PROJECT_HOME_TICKETS = 10;

/** A missing or invisible project gets the translated not-found title of the tab (#404). */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ projectId: string }>;
}): Promise<Metadata> {
  const [{ projectId }, t] = await Promise.all([params, getTranslations('portal.root')]);
  return metadataAfterRead(loadPortalProject(projectId), {
    title: (project) => pageTitle(project.name),
    rateLimitedTitle: () => pageTitle(t('title')),
  });
}

/**
 * The project home of the portal (§5.7): the project name, **Create ticket** – the first of the two
 * steps of a new ticket – and "My tickets" of the project. An archived project shows its read-only
 * banner instead of **Create ticket** (§7.3). No search field until the portal search (S2-03, Q5).
 * A person over the rate limit is told so (§14.4).
 */
export default async function PortalProjectPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const [t, { data: project, rateLimited }, client] = await Promise.all([
    getTranslations('portal.projectHome'),
    readOrRateLimited(loadPortalProject(projectId)),
    getServerApiClient(),
  ]);
  if (rateLimited !== undefined) {
    return <RateLimitedNotice error={rateLimited} />;
  }
  const queryClient = getServerQueryClient();
  const ticketsOptions = myTicketsQueryOptions(client, {
    projectId: project.id,
    limit: PROJECT_HOME_TICKETS,
  });
  await queryClient.prefetchInfiniteQuery(ticketsOptions);
  const hasMoreTickets =
    typeof queryClient.getQueryData(ticketsOptions.queryKey)?.pages[0]?.nextCursor === 'string';
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Heading level={1} className="break-words">
        {project.name}
      </Heading>
      {project.state === 'archived' && (
        <Alert variant="warning">
          <ArchiveIcon aria-hidden />
          <AlertDescription>{t('archivedBanner')}</AlertDescription>
        </Alert>
      )}
      {project.allowedActions.includes('create_ticket') && (
        <Link
          href={newTicketHref(project.id)}
          className={cn(buttonVariants({ size: 'lg' }), 'w-full md:w-fit')}
          data-tour="portal-project-create-ticket"
        >
          <PlusIcon aria-hidden />
          {t('createTicket')}
        </Link>
      )}
      <section aria-labelledby="project-tickets" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <Heading level={2} id="project-tickets">
            {t('myTickets')}
          </Heading>
          {hasMoreTickets && (
            <Link
              href={myTicketsHref(project.id)}
              className="flex min-h-11 items-center text-sm font-medium text-link underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none xl:pointer-fine:min-h-0"
            >
              {t('showAll')}
            </Link>
          )}
        </div>
        <HydrationBoundary state={dehydrate(queryClient)}>
          <MyTicketsList projectId={project.id} limit={PROJECT_HOME_TICKETS} headingLevel={3} />
        </HydrationBoundary>
      </section>
    </div>
  );
}
