import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { PageHeader } from '@trybun/ui/components/page-header';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getAdministrator } from '../../../../../features/administration/administrator.js';
import { RateLimitedNotice } from '../../../../../features/app-shell/components/rate-limited-notice.js';
import { pageTitle } from '../../../../../features/app-shell/page-title.js';
import { LazyNewOrganizationDialog } from '../../../../../features/organizations/components/lazy-new-organization-dialog.js';
import { OrganizationStateTabs } from '../../../../../features/organizations/components/organization-state-tabs.js';
import { organizationsQueryOptions } from '../../../../../features/organizations/queries.js';
import { organizationsSearchParamsSchema } from '../../../../../features/organizations/search-params.js';
import {
  getServerApiClient,
  metadataAfterRead,
  readOrRateLimited,
} from '../../../../../lib/api-client/server-api-client.js';
import { getServerQueryClient } from '../../../../../lib/query-client/server-query-client.js';

/** A person who is not the Administrator gets the translated not-found title of the tab (#404). */
export async function generateMetadata(): Promise<Metadata> {
  const [t, tAdministration] = await Promise.all([
    getTranslations('organizations'),
    getTranslations('administration'),
  ]);
  const title = () => pageTitle(t('title'), tAdministration('title'));
  return metadataAfterRead(getAdministrator(), { title, rateLimitedTitle: title });
}

/**
 * The Organizations page of the Administrator panel (§7.3): the active or archived organizations
 * and New organization. Others see the not-found page, as the API answers them with `404`; a
 * person over the rate limit is told so.
 */
export default async function OrganizationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { state } = organizationsSearchParamsSchema.parse(await searchParams);
  const [t, client, { data: user, rateLimited }] = await Promise.all([
    getTranslations('organizations'),
    getServerApiClient(),
    readOrRateLimited(getAdministrator()),
  ]);
  if (rateLimited !== undefined) {
    return <RateLimitedNotice error={rateLimited} headingLevel={2} />;
  }
  const queryClient = getServerQueryClient();
  await queryClient.prefetchInfiniteQuery(organizationsQueryOptions(client, state));
  // The same action in the header and in the empty Active tab (#719 step 3 decision 4).
  const createAction = user.allowedActions.includes('create_organization') && (
    <LazyNewOrganizationDialog />
  );
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        headingLevel={2}
        title={t('title')}
        description={t('description')}
        actions={createAction}
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <OrganizationStateTabs state={state} createAction={createAction} />
      </HydrationBoundary>
    </div>
  );
}
