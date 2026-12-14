'use client';

import { LoadMore } from '@trybun/ui/components/load-more';
import { notifyManager } from '@tanstack/react-query';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { alertText, sayAgainIfUnchanged } from '../alert-said-again.js';
import { QueryErrorAlert } from './query-error-alert.js';
import type { RateLimitedHeadingLevel } from './rate-limited-message.js';

/** The props of `LoadMore` that a place passes itself; each kind of place keeps its own set. */
type LoadMoreOwnProps =
  ComponentProps<typeof LoadMore> extends infer Props
    ? Props extends unknown
      ? Omit<Props, 'isLoading' | 'isBusy' | 'isPaused' | 'hasFailed'>
      : never
    : never;

/**
 * The end of a list that a query reads page by page (§18.5): the error of a later page and, below
 * it, `LoadMore` of `@trybun/ui`, which reads the page again – so the error offers no **Reload
 * page**, which would drop the pages already read (#434). The error stays while the page is read
 * again, and the button is pending; a read that fails again with the same text leaves the alert as
 * it was, which assistive technologies do not announce again, so its text is said through the
 * announcer of the page – as **Try again** of `QueryErrorRetry` does (ADR 0019, ADR 0023). An alert
 * whose text changed announces itself, so nothing is said twice.
 *
 * It takes plain values, not the query: `error` is the error to show here or `null` – a list that
 * shows the failure of its first page elsewhere passes `null` for it – and `isFetching` keeps the
 * button from cancelling a read of the list in the background (the guard of the "Infinite Queries"
 * guide of TanStack Query; a click is not queued, and `cancelRefetch: false` would drop it without
 * a sign). `children` stand between the error and the button, e.g. a sentence on why every page is
 * needed. The records of the list mark what takes the focus with `loadMoreItem` of `@trybun/ui`.
 *
 * `LoadMore` is told that an error is shown, whichever read it is of – also one the place shows
 * itself (`hasErrorElsewhere`), or an old one that the query keeps until a read succeeds: beside
 * it the status says nothing about a read that brought nothing new, and a page that came is
 * announced as usual. A press has failed again when its read has ended – a wait for the network
 * included, and only once its outcome is rendered – with another error than the one shown at the
 * press: a read that another read of the list cancelled ends with the same error, which TanStack
 * Query puts back, and is no failure; a read so fast that no render showed it under way is one
 * (#677). Only a press is said again, never a read in the background.
 *
 * A list whose query changes while the button stays – a filter, a search – gives it a `key` of
 * what changes, so a read of the old list never ends in the status of the new one.
 */
/**
 * Reads the next page, and ends once React has rendered its outcome, as `LoadMore` requires. The
 * promise of `fetchNextPage` settles before TanStack Query tells React of the outcome: it notifies
 * its observers in a batch of `notifyManager`, by default in a `setTimeout(0)` (TanStack/query#8815).
 * A callback scheduled on `notifyManager` once the read has ended runs after that batch, as the
 * batches run first in, first out, and React renders an update of a query store before it.
 * `query-load-more.spec.tsx` checks this order with the default scheduler.
 */
async function readAndRender(read: () => Promise<unknown>) {
  try {
    await read();
  } finally {
    // Also after a read that failed: its outcome is told to React in the same way.
    await new Promise<void>((resolve) => {
      notifyManager.schedule(resolve);
    });
  }
}

export function QueryLoadMore({
  error,
  errorMessage,
  headingLevel,
  isFetching,
  isFetchingNextPage,
  isPaused,
  hasErrorElsewhere = false,
  children,
  ...loadMore
}: {
  error: Error | null;
  /** The text of a failure other than a refusal. */
  errorMessage: string;
  headingLevel: RateLimitedHeadingLevel;
  isFetching: boolean;
  isFetchingNextPage: boolean;
  /** A read of the list waits for the network (`isPaused` of the query). */
  isPaused: boolean;
  /** The place shows another error of a read of the list itself, e.g. that it could not be refreshed. */
  hasErrorElsewhere?: boolean;
  children?: ReactNode;
} & LoadMoreOwnProps) {
  const hasText = loadMore.hasNextPage && children !== undefined;
  const alert = useRef<HTMLDivElement>(null);
  // The error that is shown, for the press, which reads it outside a render.
  const shown = useRef(error);
  useLayoutEffect(() => {
    shown.current = error;
  });
  /** The error and the text of the alert at the press, until its read has ended. */
  const press = useRef<{ error: Error | null; text: string | undefined; hasEnded: boolean } | null>(
    null,
  );
  // Counts the reads of presses that have ended, so that the end of a read renders.
  const [endedReads, setEndedReads] = useState(0);
  useEffect(() => {
    const before = press.current;
    if (before === null || !before.hasEnded) {
      return;
    }
    press.current = null;
    if (error !== null && error !== before.error) {
      sayAgainIfUnchanged(alertText(alert.current, errorMessage), before.text);
    }
  }, [endedReads, error, errorMessage]);
  const readAndSay = async () => {
    const atThePress = {
      error: shown.current,
      text: shown.current === null ? undefined : alertText(alert.current, errorMessage),
      hasEnded: false,
    };
    press.current = atThePress;
    try {
      await readAndRender(loadMore.onLoadMore);
    } finally {
      atThePress.hasEnded = true;
      setEndedReads((count) => count + 1);
    }
  };
  return (
    <>
      {error !== null && (
        <div ref={alert} className="contents">
          <QueryErrorAlert
            error={error}
            message={errorMessage}
            headingLevel={headingLevel}
            offersReload={false}
          />
        </div>
      )}
      {/* One element in both cases, so `LoadMore` keeps its state when the last page comes: it
          groups the children with the button, and is no box of its own without them. */}
      <div className={hasText ? 'flex flex-col gap-2' : 'contents'}>
        {hasText && children}
        <LoadMore
          {...loadMore}
          onLoadMore={readAndSay}
          isLoading={isFetchingNextPage}
          isPaused={isPaused}
          hasFailed={error !== null || hasErrorElsewhere}
          isBusy={isFetching && !isFetchingNextPage}
        />
      </div>
    </>
  );
}
