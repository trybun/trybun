import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { pickClientMessages } from '../../../lib/i18n/messages.js';

/** The team ticket views and their texts in the browser (§18.5). */
export default async function TicketsLayout({ children }: { children: ReactNode }) {
  return (
    <NextIntlClientProvider messages={pickClientMessages(await getMessages(), 'tickets')}>
      {children}
    </NextIntlClientProvider>
  );
}
