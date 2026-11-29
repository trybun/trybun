import { buttonVariants } from '@trybun/ui/components/button';
import { Heading } from '@trybun/ui/components/heading';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { pageTitle } from '../page-title.js';

/** The home a not-found page leads back to: the side's root, or the index of the help. */
export type NotFoundHome = '/' | '/portal' | '/help';

/**
 * The page of an address that does not exist, shown by the `not-found.tsx` of a route group
 * instead of the untranslated 404 page of Next.js (§18.5, #401) – for `notFound()` and, through
 * `app/not-found.tsx`, for every unmatched address. One text covers a missing record and one the
 * person may not see, as the API answers both with `404` and they must stay indistinguishable
 * (§14.4). The link leads to the home of the side the page belongs to. A Server Component, as
 * Next.js sends every `not-found.tsx` with every page of its segment.
 *
 * The tab title comes from the metadata of each `not-found.tsx` (`notFoundMetadata()`), which
 * Next.js reads when the metadata hits a not-found: an unmatched address, or a page whose
 * `generateMetadata` performs its read and calls `notFound()` itself (`metadataAfterRead()`, #404).
 * So the title is translated on a page load, after a client-side navigation and after a language
 * switch alike – a `<title>` element here would lose to the metadata title on the last two.
 */
export async function NotFoundNotice({ home }: { home: NotFoundHome }) {
  const t = await getTranslations('notFoundPage');
  return (
    <div className="flex max-w-lg flex-col items-start gap-3">
      <Heading level={1}>{t('title')}</Heading>
      <p className="text-muted-foreground">{t('text')}</p>
      <Link href={home} className={buttonVariants()}>
        {home === '/help' ? t('helpHome') : t('home')}
      </Link>
    </div>
  );
}

/**
 * The translated tab title of a page that is not found, the `generateMetadata` of every
 * `not-found.tsx`: its heading, followed by the brand (`pageTitle()`, §13.4).
 */
export async function notFoundMetadata(): Promise<Metadata> {
  const t = await getTranslations('notFoundPage');
  return pageTitle(t('title'));
}
