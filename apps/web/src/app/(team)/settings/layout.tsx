import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { pickClientMessages } from '../../../lib/i18n/messages.js';

/** The Account settings page and its texts in the browser (§18.5). */
export default async function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <NextIntlClientProvider messages={pickClientMessages(await getMessages(), 'settings')}>
      {children}
    </NextIntlClientProvider>
  );
}
