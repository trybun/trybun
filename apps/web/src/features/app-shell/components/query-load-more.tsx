'use client';

import { LoadMore } from '@trybun/ui/components/load-more';
import type { ComponentProps, ReactNode } from 'react';
import { QueryErrorAlert } from './query-error-alert.js';
import type { RateLimitedHeadingLevel } from './rate-limited-message.js';

/** The props of `LoadMore` that a place passes itself; each kind of place keeps its own set. */
type LoadMoreOwnProps =
  ComponentProps<typeof LoadMore> extends infer Props
    ? Props extends unknown
      ? Omit<Props, 'isLoading' | 'isBusy' | 'hasFailed'>
      : never
    : never;

/**
 * The end of a list that a query reads page by page (§18.5): the error of a later page and, below
 * it, `LoadMore` of `@trybun/ui`, which reads the page again – so the error offers no **Reload
 * page**, which would drop the pages already read (#434). The error is gone while the page is
 * read again, so a second failure is announced again.
 *
 * It takes plain values, not the query: `error` is the error to show here or `null` – a list that
 * shows the failure of its first page elsewhere passes `null` for it – and `isFetching` keeps the
 * button from cancelling a read of the list in the background (the guard of the "Infinite Queries"
 * guide of TanStack Query; a click is not queued, and `cancelRefetch: false` would drop it without
 * a sign). `children` stand between the error and the button, e.g. a sentence on why every page is
 * needed. The records of the list mark what takes the focus with `loadMoreItem` of `@trybun/ui`.
 *
 * `LoadMore` is told that an error is shown, whichever read it is of – also that of another query
 * of a list of two, or an old one that the query keeps until a read succeeds: beside it the status
 * says nothing about a read that brought nothing new, and a page that came is announced as usual.
 *
 * A list whose query changes while the button stays – a filter, a search – gives it a `key` of
 * what changes, so a read of the old list never ends in the status of the new one.
 */
export function QueryLoadMore({
  error,
  errorMessage,
  headingLevel,
  offersReload = false,
  isFetching,
  isFetchingNextPage,
  children,
  ...loadMore
}: {
  error: Error | null;
  /** The text of a failure other than a refusal. */
  errorMessage: string;
  headingLevel: RateLimitedHeadingLevel;
  offersReload?: boolean;
  isFetching: boolean;
  isFetchingNextPage: boolean;
  children?: ReactNode;
} & LoadMoreOwnProps) {
  const hasText = loadMore.hasNextPage && children !== undefined;
  return (
    <>
      {error !== null && !isFetchingNextPage && (
        <QueryErrorAlert
          error={error}
          message={errorMessage}
          headingLevel={headingLevel}
          offersReload={offersReload}
        />
      )}
      {/* One element in both cases, so `LoadMore` keeps its state when the last page comes: it
          groups the children with the button, and is no box of its own without them. */}
      <div className={hasText ? 'flex flex-col gap-2' : 'contents'}>
        {hasText && children}
        <LoadMore
          {...loadMore}
          isLoading={isFetchingNextPage}
          hasFailed={error !== null}
          isBusy={isFetching && !isFetchingNextPage}
        />
      </div>
    </>
  );
}
