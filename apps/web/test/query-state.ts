import type { InfiniteData, QueryClient, QueryKey } from '@tanstack/react-query';
import { expect } from 'vitest';
import { apiErrorOf } from '../src/lib/errors/api-error.js';

/** The message of the `500` that `seedFailedLaterPage()` fails with (`server.internal_error`). */
export const FAILED_READ_MESSAGE = 'Something went wrong. Try again later.';

/**
 * Seeds the pages of an infinite query and fails it, as `seedFailedLaterPage()` and
 * `seedFailedRefetch()` say. The data is kept fresh, so the query is not read again on mount: the
 * optimistic refetch of stale data would read as a read under way, not as the failure. A read
 * that starts after a failure is therefore not covered here: the component tests in jsdom start
 * one (`infinite-list-state.spec.tsx`).
 */
function seedFailedPages<Page>(
  client: QueryClient,
  queryKey: QueryKey,
  pages: Page[],
  error: Error,
  direction: 'forward' | undefined,
) {
  client.setQueryDefaults(queryKey, { staleTime: Infinity });
  client.setQueryData<InfiniteData<Page, unknown>>(queryKey, {
    pages,
    pageParams: pages.map((_, index) => (index === 0 ? null : `page-${index}`)),
  });
  const query = client.getQueryCache().find({ queryKey, exact: true });
  if (query === undefined) {
    throw new Error(`No query ${JSON.stringify(queryKey)} to fail`);
  }
  query.setState({
    status: 'error',
    error,
    fetchStatus: 'idle',
    fetchMeta: direction === undefined ? null : { fetchMore: { direction } },
  });
}

/**
 * Seeds the state an infinite query is left in when a later page fails (**Show more**, #434): the
 * pages already loaded with the status `error` of a read forward (`isFetchNextPageError`). For a
 * render-state test on the server; a component test in jsdom presses **Show more** instead.
 */
export function seedFailedLaterPage<Page>(
  client: QueryClient,
  queryKey: QueryKey,
  pages: Page[],
  error: Error = apiErrorOf(500, undefined),
) {
  seedFailedPages(client, queryKey, pages, error, 'forward');
}

/**
 * Seeds the state an infinite query is left in when a read again of its loaded pages fails – in
 * the background, on focus, after a change (`isRefetchError`): the pages with the status `error`.
 */
export function seedFailedRefetch<Page>(
  client: QueryClient,
  queryKey: QueryKey,
  pages: Page[],
  error: Error = apiErrorOf(500, undefined),
) {
  seedFailedPages(client, queryKey, pages, error, undefined);
}

/** Asserts that each text occurs in `html`, in this order – e.g. the rows, the alert, the button. */
export function expectInOrder(html: string, ...texts: string[]) {
  const indexes = texts.map((text) => html.indexOf(text));
  expect(indexes).not.toContain(-1);
  expect(indexes).toEqual([...indexes].sort((a, b) => a - b));
}

/**
 * What `LoadMore` moves the focus to in `html` (§18.5): the elements a list marked with
 * `loadMoreItem`, in order, each as its tag – with its slot, or else its role, where it has one.
 */
export function loadMoreItems(html: string): string[] {
  return [...html.matchAll(/<(\w+)\b([^>]*\bdata-load-more-item="[^"]+"[^>]*)>/g)].map(
    ([, tag = '', attributes = '']) => {
      const kind =
        /\bdata-slot="([^"]+)"/.exec(attributes)?.[1] ?? /\brole="([^"]+)"/.exec(attributes)?.[1];
      return kind === undefined ? tag : `${tag}[${kind}]`;
    },
  );
}
