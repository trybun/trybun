import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { pickClientMessages } from '../../../../lib/i18n/messages.js';

/** The organization views of the Administrator panel and their texts in the browser (§18.5). */
export default async function OrganizationsLayout({ children }: { children: ReactNode }) {
  return (
    <NextIntlClientProvider messages={pickClientMessages(await getMessages(), 'organizations')}>
      {children}
    </NextIntlClientProvider>
  );
}
