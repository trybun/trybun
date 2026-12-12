'use client';

import type { InfiniteData, QueryKey, UseInfiniteQueryResult } from '@tanstack/react-query';
import { shownItems } from '@trybun/ui/lib/load-more-item';
import { useRef, type ReactNode, type RefObject } from 'react';
import { useQueryRetry } from '../use-query-retry.js';
import { LoadingStatus } from './loading-status.js';
import { QueryErrorRetry } from './query-error-retry.js';
import { QueryLoadMore } from './query-load-more.js';
import type { RateLimitedHeadingLevel } from './rate-limited-message.js';

/** The query of a list read page by page, in the cursor envelope of the API (§18.4). */
type PagedQuery<Item> = UseInfiniteQueryResult<InfiniteData<{ items: Item[] }>, Error>;

/** Where the records of the list are, as `LoadMore` of `@trybun/ui` takes it. */
type Place =
  | {
      /** The element that holds the records, each marked with `loadMoreItem`. */
      list: RefObject<HTMLElement | null>;
      itemCount?: never;
      fallbackFocus?: never;
    }
  | {
      list?: never;
      /** The number of items read so far, for a list that is not on the page (a closed picker). */
      itemCount: number;
      /** What takes the focus when the list is not on the page, e.g. the picker it fills. */
      fallbackFocus: RefObject<HTMLElement | null>;
    };

/**
 * The states of a list read page by page in one part (§18.2, #719 step 3a): the place renders only
 * its records, in `children`, from the items of every page read.
 *
 * - **First read without data**: `LoadingStatus` with `loadingText` in place of the records – never
 *   the empty list or its empty state, which look like "no records" (#428).
 * - **First read failed** (`isLoadingError`): `QueryErrorRetry` in place of the records – the error
 *   (a refusal with the wait of `Retry-After`, #433) with **Try again**, never **Reload page**,
 *   which would drop what the page around the list holds (#719 decision 2). The error and its text
 *   stay while **Try again** reads the list again (`useQueryRetry`), also over the records of the
 *   query before that a list with `keepPreviousData` holds meanwhile. When the read succeeds
 *   the focus goes from the button to the first record (as after **Show more**), else to the list,
 *   else to the empty state – or, for a list not on the page, to `fallbackFocus`. What stands
 *   around the list – a heading, its actions, its filters – stays (#719 decisions 7660945091).
 * - **No item** – of those the place shows (`shows`) –: `empty`, e.g. `EmptyText` (`Empty` in step 3c), in place of `children`.
 * - **Records**: `children`. Below them, or below `empty`, `QueryLoadMore` with the error of a later
 *   page or of a read again of the loaded pages, which keeps the records (#434) – a refused read
 *   again of an empty list shows its error there too. `loadMoreKey` names what the list
 *   shows – a state, a filter – so a read of the old list never ends in the status of the new one.
 *   `canLoadMore={false}` shows the first page only, e.g. on the project home, which links to the
 *   whole list instead.
 *
 * It renders no element of its own around a state, so the place keeps its layout; `className`
 * puts the records (or `empty`) and **Show more** in a column of their own, e.g.
 * `flex flex-col gap-4`.
 */
export function InfiniteListState<Item>({
  query,
  queryKey,
  loadingText,
  errorMessage,
  headingLevel,
  empty,
  shows,
  canLoadMore = true,
  loadMoreKey,
  loadMoreLabel,
  className,
  list,
  itemCount,
  fallbackFocus,
  children,
}: {
  query: PagedQuery<Item>;
  /** The key of `query`, whose failed first read **Try again** keeps on screen (`useQueryRetry`). */
  queryKey: QueryKey;
  loadingText: ReactNode;
  /** The text of a failure other than a refusal, from the error shown (`useErrorMessage`). */
  errorMessage: (error: Error) => string;
  headingLevel: RateLimitedHeadingLevel;
  /** Shown when the list has no item; the place renders its records' own empty text otherwise. */
  empty?: ReactNode;
  /** Whether the place shows an item, when it leaves some out; every item by default. */
  shows?: (item: Item) => boolean;
  canLoadMore?: boolean;
  loadMoreKey?: string;
  /** Replaces "Show more", e.g. with a noun. */
  loadMoreLabel?: ReactNode;
  /** The classes of an element around the records and **Show more**; none without it. */
  className?: string;
  children: (items: Item[]) => ReactNode;
} & Place) {
  const emptyState = useRef<HTMLDivElement>(null);
  const firstRead = useQueryRetry(query, queryKey);

  // The first read failed (`isLoadingError`), or **Try again** reads it again – meanwhile a list
  // with `placeholderData: keepPreviousData` has the records of its query before, never shown.
  if ((query.data === undefined || query.isPlaceholderData) && firstRead.error !== null) {
    return (
      <QueryErrorRetry
        error={firstRead.error}
        isFetching={query.isFetching}
        isPaused={query.isPaused}
        onRetry={firstRead.retry}
        successFocus={() =>
          fallbackFocus !== undefined
            ? fallbackFocus.current
            : (shownItems(list.current)[0] ??
              list.current ??
              // The text of the empty state, which says why there is nothing, never its wrapper.
              emptyState.current?.querySelector<HTMLElement>('h1, h2, h3, h4, h5, h6, p'))
        }
        message={errorMessage(firstRead.error)}
        headingLevel={headingLevel}
      />
    );
  }
  if (query.isPending) {
    return <LoadingStatus fetchStatus={query.fetchStatus}>{loadingText}</LoadingStatus>;
  }
  const items = (query.data?.pages.flatMap((page) => page.items) ?? []).filter(
    (item) => shows === undefined || shows(item),
  );
  const place = list === undefined ? { itemCount, fallbackFocus } : { list };
  const records = (
    <>
      {items.length === 0 && empty !== undefined ? (
        <div ref={emptyState} className="contents">
          {empty}
        </div>
      ) : (
        children(items)
      )}
      <QueryLoadMore
        key={loadMoreKey}
        error={query.isError ? query.error : null}
        errorMessage={query.error === null ? '' : errorMessage(query.error)}
        headingLevel={headingLevel}
        isFetching={query.isFetching}
        isFetchingNextPage={query.isFetchingNextPage}
        isPaused={query.isPaused}
        hasNextPage={canLoadMore && query.hasNextPage}
        onLoadMore={() => query.fetchNextPage()}
        label={loadMoreLabel}
        {...place}
      />
    </>
  );
  return className === undefined ? records : <div className={className}>{records}</div>;
}
