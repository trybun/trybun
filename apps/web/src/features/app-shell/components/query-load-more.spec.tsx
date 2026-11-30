// @vitest-environment jsdom
import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import { type ReactElement, useRef } from 'react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderInApp } from '../../../../test/dom/render.js';
import { QueryClient, QueryClientProvider, useInfiniteQuery } from '@tanstack/react-query';
import { CATALOGUES } from '@trybun/i18n/catalogues';
import { NextIntlClientProvider } from 'next-intl';
import { ApiError } from '../../../lib/errors/api-error.js';

vi.mock('next/navigation.js', () => ({
  usePathname: () => '/tickets',
  useSearchParams: () => new URLSearchParams(),
}));

const { QueryLoadMore } = await import('./query-load-more.js');

const FAILURE = new ApiError(500, 'server.internal_error');
const REFUSAL = new ApiError(429, 'request.rate_limited', [], 45);

/** A list that is not on the page, as the options of a closed picker. */
const PICKER = {
  error: null,
  errorMessage: 'The tickets could not be loaded.',
  headingLevel: 3,
  isFetching: false,
  isFetchingNextPage: false,
  hasNextPage: true,
  onLoadMore: () => {},
} as const;

const PAGE = { ...PICKER, list: { current: null } } as const;

afterEach(cleanup);

describe('QueryLoadMore', () => {
  it('reads the next page with its button', async () => {
    const onLoadMore = vi.fn();
    renderInApp(<QueryLoadMore {...PAGE} onLoadMore={onLoadMore} />);

    expect(screen.queryByRole('alert')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Show more' }));
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('shows the error of a later page above the button, which reads the page again (#434)', async () => {
    const onLoadMore = vi.fn();
    renderInApp(<QueryLoadMore {...PAGE} error={FAILURE} onLoadMore={onLoadMore} />);

    const alert = screen.getByRole('alert');
    const button = screen.getByRole('button', { name: 'Show more' });
    expect(alert.textContent).toBe('The tickets could not be loaded.');
    expect(alert.nextElementSibling?.contains(button)).toBe(true);
    await userEvent.click(button);
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('says when to try again after a refusal, without Reload page, which would drop the pages read', () => {
    renderInApp(<QueryLoadMore {...PAGE} error={REFUSAL} />);

    const alert = screen.getByRole('alert');
    expect(within(alert).getByRole('heading', { level: 3 }).textContent).toBe('Too many requests');
    expect(alert.textContent).toContain('Try again in 45 seconds.');
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('offers Reload page where the same alert also shows the failure of the first page', () => {
    renderInApp(<QueryLoadMore {...PAGE} error={REFUSAL} offersReload hasNextPage={false} />);

    expect(screen.getByRole('link', { name: 'Reload page' })).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('takes the error away while the page is read again, so a second failure is announced again', () => {
    renderInApp(<QueryLoadMore {...PAGE} error={FAILURE} isFetching isFetchingNextPage />);

    expect(screen.queryByRole('alert')).toBeNull();
    const button = screen.getByRole('button', { name: 'Loading…' });
    // Still focusable, so the person keeps their place.
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.hasAttribute('disabled')).toBe(false);
  });

  it('keeps the button from cancelling a read of the list in the background', async () => {
    const onLoadMore = vi.fn();
    renderInApp(<QueryLoadMore {...PAGE} isFetching onLoadMore={onLoadMore} />);

    const button = screen.getByRole('button', { name: 'Show more' });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    await userEvent.click(button);
    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it('puts its children between the error and the button while there is a next page', () => {
    renderInApp(
      <QueryLoadMore {...PAGE} error={FAILURE} label="Show more versions">
        <p>Every version must be listed.</p>
      </QueryLoadMore>,
    );

    const text = screen.getByText('Every version must be listed.');
    const button = screen.getByRole('button', { name: 'Show more versions' });
    expect(screen.getByRole('alert').compareDocumentPosition(text)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(text.compareDocumentPosition(button)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('leaves its children out when there is no next page', () => {
    renderInApp(
      <QueryLoadMore {...PAGE} hasNextPage={false}>
        <p>Every version must be listed.</p>
      </QueryLoadMore>,
    );

    expect(screen.queryByText('Every version must be listed.')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  describe('at the end of a read', () => {
    const picker = { current: null };
    const status = () => document.querySelector('[data-slot="load-more-status"]')?.textContent;

    /** Presses the button and lets its read of a list that is not on the page end with `props`. */
    async function read(props: { error: Error; hasFailed?: boolean }) {
      const place = { ...PICKER, itemCount: 2, fallbackFocus: picker };
      const { rerender } = renderInApp(<QueryLoadMore {...place} {...props} />);
      await userEvent.click(screen.getByRole('button', { name: 'Show more' }));
      // The person moved on, so the status speaks.
      (document.activeElement as HTMLElement).blur();
      const withProviders = (element: ReactElement) =>
        rerender(
          <NextIntlClientProvider locale="en" messages={CATALOGUES.en} timeZone="UTC">
            <QueryClientProvider client={new QueryClient()}>{element}</QueryClientProvider>
          </NextIntlClientProvider>,
        );
      withProviders(<QueryLoadMore {...place} {...props} isFetching isFetchingNextPage />);
      expect(status()).toBe('Loading…');
      withProviders(<QueryLoadMore {...place} {...props} itemCount={5} />);
    }

    it('takes an error that is shown for the failure of the read', async () => {
      await read({ error: FAILURE });

      expect(status()).toBe('');
    });

    it('announces the page of a list of several queries although another of them keeps an error', async () => {
      await read({ error: FAILURE, hasFailed: false });

      expect(status()).toBe('3 more items loaded');
    });
  });

  describe('with a query (TanStack Query)', () => {
    type NumberPage = { items: number[]; next: number | null };

    /** A list that is not on the page, read by `read`: the reads of a real infinite query. */
    function Numbers({ read }: { read: (page: number) => NumberPage | Promise<NumberPage> }) {
      const picker = useRef<HTMLButtonElement>(null);
      const numbers = useInfiniteQuery({
        queryKey: ['numbers'],
        queryFn: ({ pageParam }) => read(pageParam),
        initialPageParam: 0,
        getNextPageParam: (page) => page.next,
      });
      return (
        <>
          <button ref={picker} type="button">
            Choose a number
          </button>
          <QueryLoadMore
            {...PICKER}
            error={numbers.isError ? numbers.error : null}
            isFetching={numbers.isFetching}
            isFetchingNextPage={numbers.isFetchingNextPage}
            hasNextPage={numbers.hasNextPage}
            onLoadMore={() => void numbers.fetchNextPage()}
            itemCount={numbers.data?.pages.flatMap((page) => page.items).length ?? 0}
            fallbackFocus={picker}
          />
        </>
      );
    }
    const status = () => document.querySelector('[data-slot="load-more-status"]')?.textContent;
    const FIRST_PAGE = { items: [1, 2], next: 1 };

    it('says that nothing new was loaded when another read of the list cancelled the read – once that read has ended', async () => {
      let firstPageReads = 0;
      let answerAgain: (page: NumberPage) => void = () => undefined;
      const { client } = renderInApp(
        <Numbers
          read={(page) => {
            if (page !== 0) {
              return new Promise<NumberPage>(() => undefined);
            }
            firstPageReads += 1;
            return firstPageReads === 1
              ? FIRST_PAGE
              : new Promise<NumberPage>((resolve) => {
                  answerAgain = resolve;
                });
          }}
        />,
      );
      const button = await screen.findByRole('button', { name: 'Show more' });
      await userEvent.click(button);
      await screen.findByRole('button', { name: 'Loading…' });

      // A change elsewhere makes the list stale: its read from the first page cancels the page.
      act(() => void client.invalidateQueries({ queryKey: ['numbers'] }));

      // While that read runs the button takes no press, so nothing tells the person to press.
      await waitFor(() => expect(button.textContent).toBe('Show more'));
      expect(button.getAttribute('aria-disabled')).toBe('true');
      expect(status()).toBe('');

      await act(async () => {
        answerAgain(FIRST_PAGE);
        await Promise.resolve();
      });

      await waitFor(() => expect(status()).toBe('Nothing new was loaded. Try again.'));
      expect(button.getAttribute('aria-disabled')).toBe('false');
      expect(document.activeElement).toBe(button);
    });

    it('forgets a failed read: a later read of the list in the background neither speaks nor moves the focus', async () => {
      const { client } = renderInApp(
        <Numbers read={(page) => (page === 0 ? FIRST_PAGE : Promise.reject(FAILURE))} />,
      );
      const button = await screen.findByRole('button', { name: 'Show more' });
      await userEvent.click(button);
      await screen.findByRole('alert');
      expect(status()).toBe('');

      // E.g. the return to the tab: the list is read again, and this time nothing fails.
      await act(() => client.invalidateQueries({ queryKey: ['numbers'] }));

      await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
      await waitFor(() => expect(button.getAttribute('aria-disabled')).toBe('false'));
      expect(status()).toBe('');
      expect(document.activeElement).toBe(button);
    });
  });

  it('has its texts in Polish', () => {
    renderInApp(<QueryLoadMore {...PAGE} />, { locale: 'pl' });

    expect(screen.getByRole('button', { name: 'Pokaż więcej' })).toBeTruthy();
  });
});
