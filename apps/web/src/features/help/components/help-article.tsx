import { Markdown } from '@trybun/ui/components/markdown';
import { useTranslations } from 'next-intl';
import { PageHeader } from '../../app-shell/components/page-header.js';
import type { HelpPage } from '../help-content.js';
import { HELP_PATH, resolveHelpLink } from '../help-routes.js';
import { BackLink } from '../../app-shell/components/back-link.js';

/** A help page (§2.3): its title, description and Markdown body, with a link to all topics. */
export function HelpArticle({ page }: { page: HelpPage }) {
  const t = useTranslations('help');
  return (
    <article className="flex max-w-prose flex-col gap-4">
      <BackLink href={HELP_PATH}>{t('allTopics')}</BackLink>
      <PageHeader title={page.title} description={page.description} reading />
      <Markdown urlTransform={(url) => resolveHelpLink(url, page.slug)}>{page.body}</Markdown>
    </article>
  );
}
