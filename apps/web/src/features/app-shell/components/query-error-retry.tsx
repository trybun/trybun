'use client';

import { Button } from '@trybun/ui/components/button';
import { cn } from '@trybun/ui/lib/utils';
import { useTranslations } from 'next-intl';
import type { ComponentProps } from 'react';
import { QueryErrorAlert } from './query-error-alert.js';
import type { RateLimitedHeadingLevel } from './rate-limited-message.js';

/**
 * A failed read that its own place reads again (§18.5): the error as `QueryErrorAlert` and a
 * button that tries again. It is for a read inside something a reload of the page would close or
 * drop – a dialog, a picker, a selection – so the alert offers no **Reload page**. The alert is
 * gone while the read runs again (`isFetching`), so a second failure is announced again; the
 * button stays, keeping the focus. The column starts at the left; `className` changes the
 * alignment and the spacing of the place. The feature passes `message`, as the texts of `errors`
 * are provided by the layouts of the features; **Try again** is a text of the shell, so the
 * component is for the routes inside `AccountShell`.
 */
export function QueryErrorRetry({
  error,
  isFetching,
  onRetry,
  message,
  headingLevel,
  size,
  className,
}: {
  error: Error;
  isFetching: boolean;
  onRetry: () => void;
  /** The text of a failure other than a refusal. */
  message: string;
  headingLevel: RateLimitedHeadingLevel;
  size?: ComponentProps<typeof Button>['size'];
  className?: string;
}) {
  const t = useTranslations('appShell');
  return (
    <div className={cn('flex flex-col items-start gap-2', className)}>
      {!isFetching && (
        <QueryErrorAlert
          error={error}
          message={message}
          headingLevel={headingLevel}
          offersReload={false}
        />
      )}
      <Button type="button" variant="outline" size={size} onClick={onRetry}>
        {t('tryAgain')}
      </Button>
    </div>
  );
}
