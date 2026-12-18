import { buttonVariants } from '@trybun/ui/components/button';
import type { HeadingLevel } from '@trybun/ui/components/heading';
import { Notice } from '@trybun/ui/components/notice';
import { useFormatter, useNow, useTranslations } from 'next-intl';

/** The heading level of the message, continuing the outline of the page around it. */
export type RateLimitedHeadingLevel = HeadingLevel;

/**
 * The one presentation of a refusal with `429` (§14.4, §18.5): that the person sent too many
 * requests, when to try again from `Retry-After`, and **Reload page**, which opens `reloadHref`
 * again as a document request – an installed app has no reload button of the browser (Rule 9).
 * An address with a fragment cannot be opened again by a link – the browser only scrolls to the
 * fragment – so there **Reload page** is a button that calls `onReload` (`RateLimitedAlert`).
 * Without either it offers no action: the area it is shown in has its own, e.g. **Show more**
 * below a failed later page, which keeps the pages loaded (#434).
 * It has no `'use client'` and reads its texts with the hooks of `next-intl`, so the page's notice
 * of the server (`RateLimitedNotice`) and the notice of a refused query in the browser
 * (`RateLimitedAlert`) render the same wording and layout and cannot drift apart (Rule 12).
 */
export function RateLimitedMessage({
  retryAfterSeconds,
  headingLevel,
  isPageHeading = false,
  ...reload
}: {
  retryAfterSeconds: number | undefined;
  headingLevel: RateLimitedHeadingLevel;
  /** In place of the page (`RateLimitedNotice`): its heading is the page's (`Notice`). */
  isPageHeading?: boolean;
} & (
  | { reloadHref: string; onReload?: never }
  | { onReload: () => void; reloadHref?: never }
  | { reloadHref?: never; onReload?: never }
)) {
  const t = useTranslations('rateLimited');
  const text = useRateLimitedText(retryAfterSeconds);
  return (
    <Notice
      title={t('title')}
      headingLevel={headingLevel}
      isPageHeading={isPageHeading}
      action={
        // A document request, not a client navigation, so that every read of the page is repeated.
        reload.reloadHref !== undefined ? (
          <a href={reload.reloadHref} className={buttonVariants()}>
            {t('reload')}
          </a>
        ) : (
          reload.onReload !== undefined && (
            <button type="button" className={buttonVariants()} onClick={reload.onReload}>
              {t('reload')}
            </button>
          )
        )
      }
    >
      {text}
    </Notice>
  );
}

/**
 * The sentence of a refusal with `429`: that the person sent too many requests and when to try
 * again from `Retry-After` – one wording for `RateLimitedMessage` and the line of a list that could
 * not be refreshed (`QueryErrorRetry` with `isStale`).
 */
export function useRateLimitedText(retryAfterSeconds: number | undefined): string {
  const t = useTranslations('rateLimited');
  const format = useFormatter();
  const now = useNow();
  return retryAfterSeconds === undefined || retryAfterSeconds === 0
    ? t('text')
    : t('textWithWait', {
        wait: format.relativeTime(new Date(now.getTime() + retryAfterSeconds * 1000), now),
      });
}
