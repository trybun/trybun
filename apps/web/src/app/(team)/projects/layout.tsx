import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { pickClientMessages } from '../../../lib/i18n/messages.js';

/** The project views and their texts in the browser (§18.5); the toasts are the shell's (#425). */
export default async function ProjectsLayout({ children }: { children: ReactNode }) {
  return (
    <NextIntlClientProvider messages={pickClientMessages(await getMessages(), 'projects')}>
      {children}
    </NextIntlClientProvider>
  );
}
