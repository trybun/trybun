import { Notice } from '@trybun/ui/components/notice';
import { Heading } from '@trybun/ui/components/heading';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { RateLimitedNotice } from '../../../../features/app-shell/components/rate-limited-notice.js';
import { pageTitle } from '../../../../features/app-shell/page-title.js';
import { TeamTicketForm } from '../../../../features/tickets/components/team-ticket-form.js';
import { getNewTicketPage } from '../../../../features/tickets/new-ticket-page.js';
import { newTicketSearchParamsSchema } from '../../../../features/tickets/search-params.js';
import { readOrRateLimited } from '../../../../lib/api-client/server-api-client.js';
import { requireSession } from '../../../../lib/auth/session.js';
import { getEnv } from '../../../../lib/env/env.js';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('tickets.form');
  return pageTitle(t('heading'));
}

/**
 * The full ticket form of the team (§3.3, change specification of S1-10), opened from the
 * **New ticket** button of the header or with the project of a list in `?projectId=` (Q6, Q7).
 * Without a project that allows `create_ticket` the page says so instead of the form, and a person
 * over the rate limit is told so (§14.4).
 */
export default async function NewTicketPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { projectId } = newTicketSearchParamsSchema.parse(await searchParams);
  await requireSession();
  const [t, { data, rateLimited }] = await Promise.all([
    getTranslations('tickets.form'),
    readOrRateLimited(getNewTicketPage()),
  ]);
  if (rateLimited !== undefined) {
    return <RateLimitedNotice error={rateLimited} />;
  }
  const { projects, templates } = data;
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Heading level={1}>{t('heading')}</Heading>
      {projects.length === 0 ? (
        // A whole view without the permission it needs: a notice, not an empty list (#719 step 3
        // decision 7), under the heading of the page.
        <Notice title={t('noProjects.title')} headingLevel={2}>
          {t('noProjects.description')}
        </Notice>
      ) : (
        <TeamTicketForm
          projects={projects}
          requestedProjectId={projectId}
          templates={templates}
          attachmentMaxSizeMb={getEnv().attachmentMaxSizeMb}
        />
      )}
    </div>
  );
}
