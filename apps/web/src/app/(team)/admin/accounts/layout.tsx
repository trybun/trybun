import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { pickClientMessages } from '../../../../lib/i18n/messages.js';

/** The Accounts page of the Administrator panel and its texts in the browser (§18.5). */
export default async function AccountsLayout({ children }: { children: ReactNode }) {
  return (
    <NextIntlClientProvider messages={pickClientMessages(await getMessages(), 'accounts')}>
      {children}
    </NextIntlClientProvider>
  );
}
