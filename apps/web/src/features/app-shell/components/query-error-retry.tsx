'use client';

import { Button } from '@trybun/ui/components/button';
import { Text } from '@trybun/ui/components/text';
import { announce } from '@trybun/ui/lib/announce';
import { moveFocusTo } from '@trybun/ui/lib/move-focus';
import { cn } from '@trybun/ui/lib/utils';
import { useTranslations } from 'next-intl';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { isRateLimited } from '../../../lib/errors/api-error.js';
import { QueryErrorAlert } from './query-error-alert.js';
import { type RateLimitedHeadingLevel, useRateLimitedText } from './rate-limited-message.js';

/**
 * A failed read that its own place reads again (§18.5): the error as `QueryErrorAlert` and a
 * **Try again** button. It is for a read inside something a reload of the page would close or drop
 * – a dialog, a picker, a selection, the first page of a list (`InfiniteListState`) – so the alert
 * offers no **Reload page**. The place renders it only while the read has failed.
 *
 * - While the read runs again (`isFetching`, or `isPaused` while it waits for the network) the
 *   alert stays and the button is a pending `Button`: it keeps its label and the focus, takes no
 *   press – so a second click never cancels and restarts the read (`refetch()` cancels the read
 *   under way by default) – and the announcer of the page says "Trying again…", or that loading
 *   resumes with the connection (#608). A read in the background makes it pending too, as a press
 *   would cancel that read.
 * - A read that fails again with the same text leaves the alert as it was, which assistive
 *   technologies do not announce again (MDN, alert role; w3c/aria#671), so its text – heading and
 *   paragraphs as sentences – is said through the announcer of the page, which repeats an identical
 *   message (`announce()`, #719 decisions 7660945091). An alert whose text changed announces
 *   itself, so nothing is said twice.
 * - A read that succeeds removes the place, the button with it: when the button had the focus,
 *   `successFocus` names what takes it – the first record of a list, the input of a picker, the
 *   field a dialog has read –, so the focus never drops to the document (GitLab Pajamas, Primer
 *   Loading).
 *
 * - `isStale`: the read that failed was a read again of data the place still shows – a list read
 *   again in the background, on focus or after a change (`isRefetchError`). The data stays, and in
 *   place of the alert a line says that it could not be refreshed and may be out of date, with the
 *   wait of a refusal; it is no alert, as a read the person did not start must not interrupt
 *   them (WAI-ARIA APG, alert): the announcer of the page says it once, when it appears, and a
 *   read in the background says nothing – the button is pending only for a press, which may
 *   restart such a read, and only the failure of a press is said again (#719 step 3b decisions
 *   7672047508, ADR 0020).
 *
 * The column starts at the left; `className` changes the alignment and the spacing of the place.
 * The feature passes `message`, as the texts of `errors` are provided by the layouts of the
 * features; **Try again** and its pending message are the component's own texts, provided on every
 * route that provides the texts of `QueryErrorAlert` (`lib/i18n/messages.ts`).
 */
/**
 * The text of the alert as a screen reader says it: its heading and paragraphs as sentences, so a
 * refusal is never "Too many requestsYou have sent…".
 */
function spokenText(alert: HTMLElement | null): string | undefined {
  if (alert === null) {
    return undefined;
  }
  const blocks = [...alert.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6, p')]
    .map((block) => block.textContent?.trim() ?? '')
    .filter((text) => text !== '');
  return blocks.length === 0
    ? (alert.textContent ?? undefined)
    : blocks.map((text) => (/[.!?…]$/.test(text) ? text : `${text}.`)).join(' ');
}

export function QueryErrorRetry({
  error,
  isFetching,
  isPaused = false,
  onRetry,
  successFocus,
  message,
  headingLevel,
  size,
  className,
  isStale = false,
}: {
  error: Error;
  isFetching: boolean;
  /** The read waits for the network (`isPaused` of the query). */
  isPaused?: boolean;
  onRetry: () => void;
  /** What takes the focus from the button when the read succeeds and the place goes. */
  successFocus: () => HTMLElement | null | undefined;
  /** The text of a failure other than a refusal. */
  message: string;
  headingLevel: RateLimitedHeadingLevel;
  size?: 'default' | 'sm';
  className?: string;
  /** The read again of data still shown failed (`isRefetchError`): a line, not an alert. */
  isStale?: boolean;
}) {
  const t = useTranslations('queryError');
  const tShell = useTranslations('appShell');
  const refusal = useRateLimitedText(isRateLimited(error) ? error.retryAfterSeconds : undefined);
  const isReading = isFetching || isPaused;
  const alert = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // A press counts until its read has ended: a fast read can start and end within one update of
  // the query, with no render that shows it under way (as for **Show more**, #677).
  const pressed = useRef(false);
  // The same for the render: stale data shows a read under way only when it was pressed.
  const [isPressed, setIsPressed] = useState(false);
  const isPending = isStale ? isPressed && isReading : isReading;

  // A read that ended while the place stays has failed again – one under way in a render, or a
  // pressed one that brought another error. An alert whose text stays is not announced again, so it
  // is said once more; one whose text changed – another error, another wait – announces itself.
  const wasReading = useRef(isReading);
  const lastError = useRef(error);
  const lastText = useRef<string | null>(null);
  useEffect(() => {
    const text = spokenText(alert.current) ?? message;
    const hasEnded =
      !isReading && (wasReading.current || (pressed.current && error !== lastError.current));
    // Stale data: a read in the background that fails again is not said again, a press is.
    const hasFailedAgain = hasEnded && (!isStale || pressed.current);
    if (hasEnded) {
      pressed.current = false;
      setIsPressed(false);
    }
    // The line of stale data is no live region: a changed text is said as well.
    if (hasFailedAgain && (isStale || text === lastText.current)) {
      announce(text);
    }
    if (!isReading) {
      lastText.current = text;
    }
    wasReading.current = isReading;
    lastError.current = error;
  }, [isReading, error, message, isStale]);

  // The line of stale data is no live region: it is said once, when it appears.
  useEffect(() => {
    if (isStale) {
      announce(spokenText(alert.current) ?? '');
    }
  }, [isStale]);

  // The place goes when its read succeeds. The cleanup of a layout effect runs before React
  // removes the button, so it still tells whether the button has the focus; the target is
  // rendered by the same commit, so the focus moves once the commit has ended.
  const isReadingNow = useRef(isReading);
  const target = useRef(successFocus);
  useLayoutEffect(() => {
    isReadingNow.current = isReading;
    target.current = successFocus;
  });
  useLayoutEffect(() => {
    const element = button.current;
    return () => {
      const isRead = isReadingNow.current || pressed.current;
      if (isRead && element !== null && document.activeElement === element) {
        queueMicrotask(() => {
          const next = target.current();
          if (next !== null && next !== undefined && next.isConnected) {
            moveFocusTo(next);
          }
        });
      }
    };
  }, []);

  return (
    <div className={cn('flex flex-col items-start gap-2', className)}>
      <div ref={alert} className="contents">
        {isStale ? (
          <Text>
            {t('refreshFailed')}
            {isRateLimited(error) && ` ${refusal}`}
          </Text>
        ) : (
          <QueryErrorAlert
            error={error}
            message={message}
            headingLevel={headingLevel}
            offersReload={false}
          />
        )}
      </div>
      <Button
        ref={button}
        type="button"
        variant="outline"
        size={size}
        pending={isPending}
        pendingMessage={isPaused ? tShell('waitingForConnection') : t('retrying')}
        onClick={() => {
          pressed.current = true;
          setIsPressed(true);
          onRetry();
        }}
      >
        {t('tryAgain')}
      </Button>
    </div>
  );
}
