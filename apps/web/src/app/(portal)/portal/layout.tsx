import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { pickClientMessages } from '../../../lib/i18n/messages.js';

/** The portal views and their texts in the browser (§18.5). */
export default async function PortalViewsLayout({ children }: { children: ReactNode }) {
  return (
    <NextIntlClientProvider messages={pickClientMessages(await getMessages(), 'portal')}>
      {children}
    </NextIntlClientProvider>
  );
}
