'use client';

import { hashKey, type QueryKey } from '@tanstack/react-query';
import { useState } from 'react';

/** The part of a query result that **Try again** reads. */
interface RetriedQuery {
  error: Error | null;
  isFetching: boolean;
  isPaused: boolean;
  isSuccess: boolean;
  refetch: () => Promise<unknown>;
}

/**
 * The error of a failed read that **Try again** (`QueryErrorRetry`) reads again, kept for as long
 * as the query is read again (#608). TanStack Query clears the error of a query without data as
 * soon as it is read again – `status` goes back to `'pending'` (`fetchState` of `query-core`) –
 * which would take the alert and the button away at the press, the focus with them. The place shows
 * `QueryErrorRetry` while `error` is not `null`, and passes `retry` as its `onRetry`.
 *
 * The last error is kept for the query of `queryKey` only, so a new search or filter shows its own
 * state, and is shown only while that query is read again – a press of **Try again**, or a read in
 * the background, which the button then waits for too. It goes in the render in which the read
 * ends: with the data, or with the error of the read. A place whose query depends on what it shows
 * – a picker of several fields – passes `null` for both while it has none.
 */
export function useQueryRetry(query: RetriedQuery | null, queryKey: QueryKey | null) {
  const key = queryKey === null ? null : hashKey(queryKey);
  const [last, setLast] = useState<{ error: Error; key: string } | null>(null);
  // Derived from the query while it renders (React, "Storing information from previous renders").
  if (query !== null && key !== null) {
    if (query.error !== null && (last?.error !== query.error || last.key !== key)) {
      setLast({ error: query.error, key });
    } else if (query.isSuccess && last?.key === key) {
      setLast(null);
    }
  }
  const isRead = query !== null && (query.isFetching || query.isPaused);
  const error = query?.error ?? (isRead && last !== null && last.key === key ? last.error : null);
  const retry = () => {
    void query?.refetch();
  };
  return { error, retry };
}
