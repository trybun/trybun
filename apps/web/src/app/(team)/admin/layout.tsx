import { Heading } from '@trybun/ui/components/heading';
import { notFound } from 'next/navigation.js';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { AdministrationNavigation } from '../../../features/administration/components/administration-navigation.js';
import { RateLimitedNotice } from '../../../features/app-shell/components/rate-limited-notice.js';
import { currentUserQueryOptions } from '../../../features/users/queries.js';
import {
  getServerApiClient,
  readOrRateLimited,
} from '../../../lib/api-client/server-api-client.js';
import { pickClientMessages } from '../../../lib/i18n/messages.js';
import { getServerQueryClient } from '../../../lib/query-client/server-query-client.js';

/**
 * The Administrator panel (§15.6). Its pages show a skeleton while they load (`loading.tsx`), and
 * a page that has started to show one can no longer answer `404` (ADR 0022): so the layout, above
 * them, asks the API first whether the account may open the panel – `open_administration` of the
 * signed-in account, which the application shell has already read in this request – and answers
 * others with the not-found page and `404`. Each page still asks the API for its own data, which
 * decides every access (§14.4). Over the rate limit the panel shows the notice of the rate limit
 * under its heading, as its pages do. Each page sets its own width (§2.9): lists use the full
 * width, a detail page the readable one.
 */
export default async function AdministrationLayout({ children }: { children: ReactNode }) {
  const [t, client] = await Promise.all([getTranslations('administration'), getServerApiClient()]);
  const { data: user, rateLimited } = await readOrRateLimited(
    getServerQueryClient().fetchQuery(currentUserQueryOptions(client)),
  );
  if (user !== undefined && !user.allowedActions.includes('open_administration')) {
    notFound();
  }
  return (
    <NextIntlClientProvider messages={pickClientMessages(await getMessages(), 'administration')}>
      <div className="flex flex-col gap-6">
        <Heading level={1}>{t('title')}</Heading>
        <AdministrationNavigation />
        {rateLimited === undefined ? (
          children
        ) : (
          <RateLimitedNotice error={rateLimited} headingLevel={2} />
        )}
      </div>
    </NextIntlClientProvider>
  );
}
