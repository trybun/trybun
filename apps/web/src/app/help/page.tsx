import { Heading } from '@trybun/ui/components/heading';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { pageTitle } from '../../features/app-shell/page-title.js';
import { HelpSearch } from '../../features/help/components/help-search.js';
import { HelpTopics } from '../../features/help/components/help-topics.js';
import { getHelpPages, getHelpSearchIndex } from '../../features/help/help-content.js';
import { getHelpReaderKind } from '../../features/help/reader.js';
import { requireSession } from '../../lib/auth/session.js';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('help');
  return pageTitle(t('title'));
}

/** The help index (§2.3): the search and every help page the reader receives. */
export default async function HelpPage() {
  await requireSession();
  const [locale, kind, t] = await Promise.all([
    getLocale(),
    getHelpReaderKind(),
    getTranslations('help'),
  ]);
  return (
    <div className="flex max-w-prose flex-col gap-6">
      <Heading level={1}>{t('title')}</Heading>
      <HelpSearch index={getHelpSearchIndex(locale, kind)}>
        <HelpTopics pages={getHelpPages(locale, kind)} />
      </HelpSearch>
    </div>
  );
}
