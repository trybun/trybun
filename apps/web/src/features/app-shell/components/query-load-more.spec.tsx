// @vitest-environment jsdom
import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import { type ReactElement, useRef } from 'react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderInApp } from '../../../../test/dom/render.js';
import {
  notifyManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
  useInfiniteQuery,
} from '@tanstack/react-query';
import { ApiError } from '../../../lib/errors/api-error.js';
import { TestIntlProvider } from '../../../../test/dom/intl.js';
import { announced, announcedInTheEnd, renderAnnouncer } from '../../../../test/dom/pending.js';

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
  isPaused: false,
  hasNextPage: true,
  onLoadMore: () => Promise.resolve(),
} as const;

const PAGE = { ...PICKER, list: { current: null } } as const;

afterEach(cleanup);

describe('QueryLoadMore', () => {
  it('reads the next page with its button', async () => {
    const onLoadMore = vi.fn(() => Promise.resolve());
    renderInApp(<QueryLoadMore {...PAGE} onLoadMore={onLoadMore} />);

    expect(screen.queryByRole('alert')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Show more' }));
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('shows the error of a later page above the button, which reads the page again (#434)', async () => {
    const onLoadMore = vi.fn(() => Promise.resolve());
    renderInApp(<QueryLoadMore {...PAGE} error={FAILURE} onLoadMore={onLoadMore} />);

    const alert = screen.getByRole('alert');
    const button = screen.getByRole('button', { name: 'Show more' });
    expect(alert.textContent).toBe('The tickets could not be loaded.');
    expect(alert.compareDocumentPosition(button)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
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

  it('keeps the error while the page is read again, beside a pending button that keeps its label', async () => {
    renderAnnouncer();
    renderInApp(<QueryLoadMore {...PAGE} error={FAILURE} isFetching isFetchingNextPage />);

    expect(screen.getByRole('alert').textContent).toBe('The tickets could not be loaded.');
    const button = screen.getByRole('button', { name: 'Show more' });
    expect(button.hasAttribute('data-pending')).toBe(true);
    expect(button.querySelector('[data-slot="button-spinner"]')).not.toBeNull();
    // Still focusable, so the person keeps their place.
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.hasAttribute('disabled')).toBe(false);
    // Its own status says what is read; the announcer of the page says nothing (ADR 0023).
    expect(document.querySelector('[data-slot="load-more-status"]')?.textContent).toBe('Loading…');
    expect(await announcedInTheEnd()).toBe('');
  });

  describe('when a press of the button fails again', () => {
    /** What a read changes in the place. */
    type Read = { error?: Error | null; isFetching?: boolean; isFetchingNextPage?: boolean };

    /**
     * Renders the place with `props` and a read that ends when the test says: `show` renders it
     * again as a query would during and after the read, `press` presses the button, `end` ends the
     * read of the press.
     */
    function place(props: Read) {
      let end: () => void = () => undefined;
      const onLoadMore = () =>
        new Promise<void>((resolve) => {
          end = resolve;
        });
      const { rerender } = renderInApp(
        <QueryLoadMore {...PAGE} {...props} onLoadMore={onLoadMore} />,
      );
      return {
        show: (next: Read) => {
          rerender(
            <TestIntlProvider locale="en">
              <QueryClientProvider client={new QueryClient()}>
                <QueryLoadMore {...PAGE} {...next} onLoadMore={onLoadMore} />
              </QueryClientProvider>
            </TestIntlProvider>,
          );
        },
        press: () => userEvent.click(screen.getByRole('button', { name: 'Show more' })),
        end: () =>
          act(async () => {
            end();
            await Promise.resolve();
          }),
      };
    }

    it('says the error again, as the alert that stays is not announced (ADR 0019, ADR 0023)', async () => {
      renderAnnouncer();
      const { show, press, end } = place({ error: FAILURE });
      const alert = screen.getByRole('alert');

      await press();
      show({ error: FAILURE, isFetching: true, isFetchingNextPage: true });
      expect(await announcedInTheEnd()).toBe('');
      show({ error: new ApiError(500, 'server.internal_error') });
      await end();
      expect(screen.getByRole('alert')).toBe(alert);
      await waitFor(() => expect(announced()).toBe('The tickets could not be loaded.'));
    });

    it('says a repeated refusal with its heading and its wait as sentences', async () => {
      renderAnnouncer();
      const { show, press, end } = place({ error: REFUSAL });

      await press();
      show({ error: REFUSAL, isFetching: true, isFetchingNextPage: true });
      show({ error: new ApiError(429, 'request.rate_limited', [], 45) });
      await end();
      // Never "Too many requestsYou have sent…".
      await waitFor(() => expect(announced()).toMatch(/^Too many requests\. \S/));
      await waitFor(() => expect(announced()).toContain('Try again in 45 seconds.'));
    });

    it('says nothing more when the read fails with another text, which the alert announces itself', async () => {
      renderAnnouncer();
      const { show, press, end } = place({ error: FAILURE });

      await press();
      show({ error: FAILURE, isFetching: true, isFetchingNextPage: true });
      show({ error: REFUSAL });
      await end();
      expect(screen.getByRole('alert').textContent).toContain('Too many requests');
      expect(await announcedInTheEnd()).toBe('');
    });

    it('says nothing for the first failure, which its alert announces as it appears', async () => {
      renderAnnouncer();
      const { show, press, end } = place({});

      await press();
      show({ isFetching: true, isFetchingNextPage: true });
      show({ error: FAILURE });
      await end();
      expect(screen.getByRole('alert').textContent).toBe('The tickets could not be loaded.');
      expect(await announcedInTheEnd()).toBe('');
    });

    it('says nothing for a read that ended with the error it started with: nothing failed again', async () => {
      renderAnnouncer();
      const { show, press, end } = place({ error: FAILURE });

      await press();
      show({ error: FAILURE, isFetching: true, isFetchingNextPage: true });
      // A read of the list cancelled it: TanStack Query puts the same error back.
      show({ error: FAILURE, isFetching: true });
      await end();
      expect(await announcedInTheEnd()).toBe('');
    });

    it('says nothing when a read in the background fails again: nobody pressed', async () => {
      renderAnnouncer();
      const { show } = place({ error: FAILURE });

      show({ error: FAILURE, isFetching: true });
      show({ error: new ApiError(500, 'server.internal_error') });
      expect(await announcedInTheEnd()).toBe('');
    });
  });

  it('keeps the button from cancelling a read of the list in the background', async () => {
    const onLoadMore = vi.fn(() => Promise.resolve());
    renderInApp(<QueryLoadMore {...PAGE} isFetching onLoadMore={onLoadMore} />);

    const button = screen.getByRole('button', { name: 'Show more' });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    // No read of its own is under way: no spinner.
    expect(button.hasAttribute('data-pending')).toBe(false);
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
    async function read(props: { error: Error; itemCount: number }) {
      // The read ends, as that of a query, once its outcome is rendered.
      let end = () => {};
      const ended = new Promise<void>((resolve) => {
        end = resolve;
      });
      const place = {
        ...PICKER,
        fallbackFocus: picker,
        error: props.error,
        onLoadMore: () => ended,
      };
      const { rerender } = renderInApp(<QueryLoadMore {...place} itemCount={2} />);
      await userEvent.click(screen.getByRole('button', { name: 'Show more' }));
      // The person moved on, so the status speaks.
      (document.activeElement as HTMLElement).blur();
      const withProviders = (element: ReactElement) =>
        rerender(
          <TestIntlProvider locale="en">
            <QueryClientProvider client={new QueryClient()}>{element}</QueryClientProvider>
          </TestIntlProvider>,
        );
      withProviders(<QueryLoadMore {...place} itemCount={2} isFetching isFetchingNextPage />);
      expect(status()).toBe('Loading…');
      withProviders(<QueryLoadMore {...place} itemCount={props.itemCount} />);
      await act(async () => {
        end();
        await ended;
      });
    }

    it('says nothing beside the error it shows when the read brought nothing new', async () => {
      await read({ error: FAILURE, itemCount: 2 });

      expect(status()).toBe('');
    });

    it('announces a page that came although an error is shown, e.g. one of another query of the list', async () => {
      await read({ error: FAILURE, itemCount: 5 });

      expect(status()).toBe('3 more items loaded');
    });
  });

  it('keeps the error while a read of the list in the background waits for the network: nobody pressed', () => {
    renderInApp(<QueryLoadMore {...PAGE} error={FAILURE} isPaused />);

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Show more' })).toBeTruthy();
  });

  describe('with a query (TanStack Query)', () => {
    type NumberPage = { items: number[]; next: number | null };

    /** A list that is not on the page, read by `read`: the reads of a real infinite query. */
    function Numbers({
      read,
      retry = false,
      renders,
      throwOnError = false,
    }: {
      read: (page: number) => NumberPage | Promise<NumberPage>;
      /** Tries a failed read again, as the browser client does for a failure of the network. */
      retry?: boolean;
      /** Gets whether each render showed a page being read. */
      renders?: boolean[];
      /** The promise of the read rejects when it fails (`throwOnError`). */
      throwOnError?: boolean;
    }) {
      const picker = useRef<HTMLButtonElement>(null);
      const numbers = useInfiniteQuery({
        queryKey: ['numbers'],
        queryFn: ({ pageParam }) => read(pageParam),
        // Only a failure of the network, as `retryUnlessRefused` of the browser client.
        retry: (count, error) => retry && error instanceof TypeError && count < 3,
        retryDelay: 50,
        initialPageParam: 0,
        getNextPageParam: (page) => page.next,
      });
      renders?.push(numbers.isFetchingNextPage);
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
            isPaused={numbers.isPaused}
            hasNextPage={numbers.hasNextPage}
            onLoadMore={() => numbers.fetchNextPage({ throwOnError })}
            itemCount={numbers.data?.pages.flatMap((page) => page.items).length ?? 0}
            fallbackFocus={picker}
          />
        </>
      );
    }
    const status = () => document.querySelector('[data-slot="load-more-status"]')?.textContent;
    const FIRST_PAGE = { items: [1, 2], next: 1 };
    const OFFLINE = "You're offline – loading resumes when the connection returns.";

    it('keeps reading a page whose read lost the connection, and decides it when the read has continued', async () => {
      let nextPageReads = 0;
      renderInApp(
        <Numbers
          retry
          read={(page) => {
            if (page === 0) {
              return FIRST_PAGE;
            }
            nextPageReads += 1;
            return nextPageReads === 1
              ? Promise.reject(new TypeError('Failed to fetch'))
              : { items: [3, 4], next: null };
          }}
        />,
      );
      const button = await screen.findByRole('button', { name: 'Show more' });
      await userEvent.click(button);
      // The person moves on, so the page is announced.
      button.blur();
      act(() => onlineManager.setOnline(false));
      try {
        // The read failed on the network and waits for the connection instead of trying again.
        await waitFor(() => expect(status()).toBe(OFFLINE));
        expect(button.textContent).toBe('Show more');
        expect(button.hasAttribute('data-pending')).toBe(true);
        expect(button.getAttribute('aria-disabled')).toBe('true');
      } finally {
        act(() => onlineManager.setOnline(true));
      }

      await waitFor(() => expect(status()).toBe('2 more items loaded'));
      expect(nextPageReads).toBe(2);
    });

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
      await waitFor(() => expect(button.hasAttribute('data-pending')).toBe(true));

      // A change elsewhere makes the list stale: its read from the first page cancels the page.
      act(() => void client.invalidateQueries({ queryKey: ['numbers'] }));

      // While that read runs the press is not decided: the button stays pending and takes no press,
      // so nothing tells the person to press.
      await waitFor(() => expect(firstPageReads).toBe(2));
      expect(button.hasAttribute('data-pending')).toBe(true);
      expect(button.getAttribute('aria-disabled')).toBe('true');
      expect(status()).toBe('');

      // The read ends by itself: the next wait sees every update it brings (#730).
      answerAgain(FIRST_PAGE);

      await waitFor(() => expect(status()).toBe('Nothing new was loaded. Try again.'));
      expect(button.getAttribute('aria-disabled')).toBe('false');
      expect(document.activeElement).toBe(button);
    });

    it.each([
      ['nothing new', FIRST_PAGE, 'Nothing new was loaded. Try again.'],
      ['a record', { items: [1, 2, 3], next: 1 }, '1 more item loaded'],
    ] as const)(
      'decides a retry that another read of the list cancelled by what that read brought, although the query keeps its error until then: %s',
      async (_, again, expected) => {
        let nextPageReads = 0;
        let firstPageReads = 0;
        let answerAgain: (page: NumberPage) => void = () => undefined;
        const { client } = renderInApp(
          <Numbers
            read={(page) => {
              if (page !== 0) {
                nextPageReads += 1;
                return nextPageReads === 1
                  ? Promise.reject(FAILURE)
                  : new Promise<NumberPage>(() => undefined);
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
        await screen.findByRole('alert');
        // The retry, which hangs; the person moves on, so a page would be announced.
        await userEvent.click(button);
        await waitFor(() => expect(button.hasAttribute('data-pending')).toBe(true));
        button.blur();

        act(() => void client.invalidateQueries({ queryKey: ['numbers'] }));
        await waitFor(() => expect(firstPageReads).toBe(2));
        expect(button.hasAttribute('data-pending')).toBe(true);
        expect(status()).toBe('');
        // The read ends by itself: the next wait sees every update it brings (#730).
        answerAgain({ items: [...again.items], next: again.next });

        await waitFor(() => expect(status()).toBe(expected));
        expect(screen.queryByRole('alert')).toBeNull();
      },
    );

    it('says nothing for a retry that another read of the list cancelled: it did not fail again', async () => {
      let nextPageReads = 0;
      let firstPageReads = 0;
      let answerAgain: (page: NumberPage) => void = () => undefined;
      renderAnnouncer();
      const { client } = renderInApp(
        <Numbers
          read={(page) => {
            if (page !== 0) {
              nextPageReads += 1;
              return nextPageReads === 1
                ? Promise.reject(FAILURE)
                : new Promise<NumberPage>(() => undefined);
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
      await screen.findByRole('alert');
      await userEvent.click(button);
      await waitFor(() => expect(button.hasAttribute('data-pending')).toBe(true));

      act(() => void client.invalidateQueries({ queryKey: ['numbers'] }));
      await waitFor(() => expect(firstPageReads).toBe(2));
      expect(await announcedInTheEnd()).toBe('');
      answerAgain({ ...FIRST_PAGE });

      await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
      expect(await announcedInTheEnd()).toBe('');
    });

    it('keeps the error of the earlier failure while the retry waits for the connection, and says a second failure again', async () => {
      let nextPageReads = 0;
      renderAnnouncer();
      renderInApp(
        <Numbers
          retry
          read={(page) => {
            if (page === 0) {
              return FIRST_PAGE;
            }
            nextPageReads += 1;
            // The first press fails for good; the retry fails on the network, then for good. Each
            // failure is an error of its own, as each response of the API client is.
            return Promise.reject(
              nextPageReads === 2
                ? new TypeError('Failed to fetch')
                : new ApiError(500, 'server.internal_error'),
            );
          }}
        />,
      );
      const button = await screen.findByRole('button', { name: 'Show more' });
      await userEvent.click(button);
      const first = await screen.findByRole('alert');

      await userEvent.click(button);
      act(() => onlineManager.setOnline(false));
      try {
        await waitFor(() => expect(status()).toBe(OFFLINE));
        expect(button.hasAttribute('data-pending')).toBe(true);
        // Nothing failed again yet: the alert of the earlier failure stays, and nothing is said.
        expect(screen.getByRole('alert')).toBe(first);
        expect(await announcedInTheEnd()).toBe('');
      } finally {
        act(() => onlineManager.setOnline(true));
      }

      // The second failure leaves the same alert, so its text is said again.
      await waitFor(() => expect(announced()).toBe('The tickets could not be loaded.'));
      expect(screen.getByRole('alert')).toBe(first);
      expect(nextPageReads).toBe(3);
      expect(status()).toBe('');
    });

    it('decides a press made offline, which a read of the list replaced before it started, as a cancelled read', async () => {
      const { client } = renderInApp(<Numbers read={() => FIRST_PAGE} />);
      const button = await screen.findByRole('button', { name: 'Show more' });
      act(() => onlineManager.setOnline(false));
      try {
        await userEvent.click(button);
        // The read waits for the connection: the button and the status say so, as a list does.
        expect(button.hasAttribute('data-pending')).toBe(true);
        expect(button.getAttribute('aria-disabled')).toBe('true');
        expect(status()).toBe(OFFLINE);
        act(() => void client.invalidateQueries({ queryKey: ['numbers'] }));
        expect(status()).toBe(OFFLINE);
      } finally {
        act(() => onlineManager.setOnline(true));
      }

      await waitFor(() => expect(status()).toBe('Nothing new was loaded. Try again.'));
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

    // The other tests run the notifications of TanStack Query in a microtask inside `act()`
    // (`test/setup/query-notifications.ts`), which renders each of them at once. In the browser
    // they run in a `setTimeout(0)`, after the promise of `fetchNextPage` has settled: the order
    // that `QueryLoadMore` relies on, kept here with the defaults of the library.
    describe('with the notifications of the browser', () => {
      const environment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
      beforeEach(() => {
        notifyManager.setScheduler((callback) => setTimeout(callback, 0));
        notifyManager.setNotifyFunction((callback) => {
          callback();
        });
      });
      afterEach(() => {
        environment.IS_REACT_ACT_ENVIRONMENT = true;
        notifyManager.setScheduler(queueMicrotask);
        notifyManager.setNotifyFunction((callback) => {
          act(callback);
        });
      });

      it('decides a page that came with no render of its read under way', async () => {
        const renders: boolean[] = [];
        renderInApp(
          <Numbers
            renders={renders}
            read={(page) => (page === 0 ? FIRST_PAGE : { items: [3, 4], next: 2 })}
          />,
        );
        const button = await screen.findByRole('button', { name: 'Show more' });
        renders.length = 0;
        // Outside `act()`, as in the browser: React renders when the notifications come.
        environment.IS_REACT_ACT_ENVIRONMENT = false;
        button.focus();
        button.click();

        await waitFor(() => expect(status()).toBe('2 more items loaded'));
        // The page came in the same notification as the start of its read.
        expect(renders).not.toContain(true);
        expect(document.activeElement).toBe(button);
        expect(button.getAttribute('aria-disabled')).toBe('false');
      });

      it('says a repeated failure again when no render showed its read under way (#677)', async () => {
        renderAnnouncer();
        const renders: boolean[] = [];
        renderInApp(
          <Numbers
            renders={renders}
            read={(page) => {
              if (page === 0) {
                return FIRST_PAGE;
              }
              // An error of its own for each read, as each response of the API client is.
              throw new ApiError(500, 'server.internal_error');
            }}
          />,
        );
        const button = await screen.findByRole('button', { name: 'Show more' });
        environment.IS_REACT_ACT_ENVIRONMENT = false;
        button.focus();
        button.click();
        await screen.findByRole('alert');
        await waitFor(() => expect(button.getAttribute('aria-disabled')).toBe('false'));
        expect(await announcedInTheEnd()).toBe('');
        renders.length = 0;

        button.click();
        await waitFor(() => expect(announced()).toBe('The tickets could not be loaded.'));
        expect(renders).not.toContain(true);
      });

      it('decides a read whose promise rejects once its error is shown', async () => {
        renderInApp(
          <Numbers
            throwOnError
            read={(page) => {
              if (page === 0) {
                return FIRST_PAGE;
              }
              throw new Error('The page could not be read.');
            }}
          />,
        );
        const button = await screen.findByRole('button', { name: 'Show more' });
        environment.IS_REACT_ACT_ENVIRONMENT = false;
        button.focus();
        button.click();

        await screen.findByRole('alert');
        await waitFor(() => expect(button.getAttribute('aria-disabled')).toBe('false'));
        // The error is the message: nothing is said beside it.
        expect(status()).toBe('');
        expect(document.activeElement).toBe(button);
      });
    });
  });

  it('has its texts in Polish', () => {
    renderInApp(<QueryLoadMore {...PAGE} />, { locale: 'pl' });

    expect(screen.getByRole('button', { name: 'Pokaż więcej' })).toBeTruthy();
  });
});
