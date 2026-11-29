import { Heading } from '@trybun/ui/components/heading';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { pageTitle } from '../../features/app-shell/page-title.js';
import { requireSession } from '../../lib/auth/session.js';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('home');
  return pageTitle(t('title'));
}

/** The empty home page of Stage 0 inside the application shell. */
export default async function HomePage() {
  await requireSession();
  const t = await getTranslations('home');
  return <Heading level={1}>{t('title')}</Heading>;
}
