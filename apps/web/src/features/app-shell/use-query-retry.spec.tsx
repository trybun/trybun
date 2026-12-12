// @vitest-environment jsdom
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { useQueryRetry } from './use-query-retry.js';

afterEach(cleanup);

/** A read whose answers the test gives one by one. */
function reads() {
  const pending: { resolve: (value: string) => void; reject: (error: Error) => void }[] = [];
  return {
    read: () =>
      new Promise<string>((resolve, reject) => {
        pending.push({ resolve, reject });
      }),
    async succeed(value: string) {
      await waitFor(() => expect(pending.length).toBeGreaterThan(0));
      await act(async () => {
        pending.shift()!.resolve(value);
        await Promise.resolve();
      });
    },
    async fail(error: Error) {
      await waitFor(() => expect(pending.length).toBeGreaterThan(0));
      await act(async () => {
        pending.shift()!.reject(error);
        await Promise.resolve();
      });
    },
  };
}

function renderRetry(answers: ReturnType<typeof reads>, initialKey = 'a') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(
    ({ queryKey }: { queryKey: string }) => {
      const query = useQuery({ queryKey: [queryKey], queryFn: answers.read });
      return { query, ...useQueryRetry(query, [queryKey]) };
    },
    { wrapper, initialProps: { queryKey: initialKey } },
  );
}

const FIRST = new Error('first');
const SECOND = new Error('second');

describe('useQueryRetry', () => {
  it('keeps the error while Try again reads the query again, which TanStack Query clears (#608)', async () => {
    const answers = reads();
    const { result } = renderRetry(answers);
    await answers.fail(FIRST);
    expect(result.current.error).toBe(FIRST);

    act(() => result.current.retry());
    await waitFor(() => expect(result.current.query.isFetching).toBe(true));
    // The query itself has no error while it is read again.
    expect(result.current.query.error).toBeNull();
    expect(result.current.error).toBe(FIRST);
  });

  it('takes the error away in the render that brings the data', async () => {
    const answers = reads();
    const { result } = renderRetry(answers);
    await answers.fail(FIRST);
    act(() => result.current.retry());

    await answers.succeed('data');
    expect(result.current.query.data).toBe('data');
    expect(result.current.error).toBeNull();
  });

  it('shows the error of a read that fails again', async () => {
    const answers = reads();
    const { result } = renderRetry(answers);
    await answers.fail(FIRST);
    act(() => result.current.retry());

    await answers.fail(SECOND);
    expect(result.current.error).toBe(SECOND);
  });

  it('keeps the error during a read in the background too', async () => {
    const answers = reads();
    const { result } = renderRetry(answers);
    await answers.fail(FIRST);

    act(() => void result.current.query.refetch());
    await waitFor(() => expect(result.current.query.isFetching).toBe(true));
    expect(result.current.error).toBe(FIRST);
  });

  it('shows no error of another query, e.g. of the search before', async () => {
    const answers = reads();
    const { result, rerender } = renderRetry(answers);
    await answers.fail(FIRST);
    act(() => result.current.retry());

    rerender({ queryKey: 'b' });
    await waitFor(() => expect(result.current.query.isFetching).toBe(true));
    expect(result.current.error).toBeNull();
  });

  it('shows no old error when the query is read again after it succeeded', async () => {
    const answers = reads();
    const { result } = renderRetry(answers);
    await answers.fail(FIRST);
    act(() => result.current.retry());
    await answers.succeed('data');

    act(() => void result.current.query.refetch());
    await waitFor(() => expect(result.current.query.isFetching).toBe(true));
    expect(result.current.error).toBeNull();
  });
});
