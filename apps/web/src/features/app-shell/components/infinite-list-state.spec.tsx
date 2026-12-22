// @vitest-environment jsdom
import { QueryClient, useInfiniteQuery } from '@tanstack/react-query';
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { loadMoreItem } from '@trybun/ui/lib/load-more-item';
import { useRef, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  announced,
  announcedInTheEnd,
  expectNotPending,
  expectPending,
  renderAnnouncer,
} from '../../../../test/dom/pending.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { ApiError } from '../../../lib/errors/api-error.js';

vi.mock('next/navigation.js', () => ({
  usePathname: () => '/items',
  useSearchParams: () => new URLSearchParams(),
}));

const { InfiniteListState } = await import('./infinite-list-state.js');

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

type Page = { items: string[]; nextCursor: string | null };

/**
 * Lets TanStack Query tell React of an answer – in a batch of `notifyManager`, a `setTimeout(0)` –
 * and `LoadMore` decide its press, all inside `act()`.
 */
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

/** The reads of the list, which the test answers one by one. */
function reads() {
  const pending: { resolve: (page: Page) => void; reject: (error: Error) => void }[] = [];
  let count = 0;
  return {
    read: () => {
      count += 1;
      return new Promise<Page>((resolve, reject) => {
        pending.push({ resolve, reject });
      });
    },
    get count() {
      return count;
    },
    async answer(page: Page) {
      await waitFor(() => expect(pending.length).toBeGreaterThan(0));
      await act(async () => {
        pending.shift()!.resolve(page);
        await settled();
      });
    },
    async fail(error: Error = new ApiError(500, 'server.internal_error')) {
      await waitFor(() => expect(pending.length).toBeGreaterThan(0));
      await act(async () => {
        pending.shift()!.reject(error);
        await settled();
      });
    },
  };
}

function List({
  answers,
  empty = <p>No items yet.</p>,
  canLoadMore,
  className,
  picker = false,
}: {
  answers: ReturnType<typeof reads>;
  empty?: ReactNode;
  canLoadMore?: boolean;
  className?: string;
  /** A list not on the page: its items fill a picker, which takes the focus. */
  picker?: boolean;
}) {
  const list = useRef<HTMLUListElement>(null);
  const field = useRef<HTMLSelectElement>(null);
  const query = useInfiniteQuery({
    queryKey: ['items'],
    queryFn: answers.read,
    initialPageParam: null as string | null,
    getNextPageParam: (page: Page) => page.nextCursor,
  });
  const common = {
    query,
    queryKey: ['items'],
    loadingText: 'Loading items…',
    // The text of the error shown, as `useErrorMessage` gives it.
    errorMessage: (error: Error) =>
      error instanceof ApiError && error.status === 403
        ? 'You are not allowed to see the items.'
        : 'The items could not be loaded.',
    headingLevel: 3 as const,
    empty,
    ...(canLoadMore === undefined ? {} : { canLoadMore }),
    ...(className === undefined ? {} : { className }),
  };
  return (
    <section>
      <h2>Items</h2>
      <button type="button">Add item</button>
      {picker ? (
        <InfiniteListState {...common} itemCount={0} fallbackFocus={field}>
          {(items) => (
            <select ref={field} aria-label="Item">
              {items.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          )}
        </InfiniteListState>
      ) : (
        <InfiniteListState {...common} list={list}>
          {(items) => (
            <ul ref={list} aria-label="Items">
              {items.map((item) => (
                <li key={item}>
                  <a href={`#${item}`} {...loadMoreItem(item)}>
                    {item}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </InfiniteListState>
      )}
    </section>
  );
}

function renderList(props: Omit<Parameters<typeof List>[0], 'answers'> = {}) {
  return renderListAndClient(props).answers;
}

function renderListAndClient(props: Omit<Parameters<typeof List>[0], 'answers'> = {}) {
  const answers = reads();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  renderInApp(<List answers={answers} {...props} />, { client });
  return { answers, client };
}

const STALE = 'The list could not be refreshed. It may be out of date.';
/** The text of the page, not the copy the announcer of the page says. */
const ON_PAGE = { ignore: '[data-slot="announcer"], script, style' };

/** Renders the list with its records, then fails a read again in the background. */
async function failRefetch(props: Omit<Parameters<typeof List>[0], 'answers'> = {}, error?: Error) {
  const { answers, client } = renderListAndClient(props);
  await answers.answer({ items: ['First', 'Second'], nextCursor: null });
  void client.refetchQueries({ queryKey: ['items'] });
  await answers.fail(error);
  return { answers, client };
}

/** Renders the list, fails its first read and presses Try again. */
async function pressTryAgain(props: Omit<Parameters<typeof List>[0], 'answers'> = {}) {
  const answers = renderList(props);
  await answers.fail();
  const button = await screen.findByRole('button', { name: 'Try again' });
  await userEvent.click(button);
  return { answers, button };
}

describe('InfiniteListState', () => {
  it('says the list is loading in place of its records, never its empty state (#428)', () => {
    renderList();

    expect(screen.getByRole('status').textContent).toBe('Loading items…');
    expect(screen.queryByText('No items yet.')).toBeNull();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('shows a failed first read with Try again in place of the records, never Reload page (#719)', async () => {
    const answers = renderList();
    await answers.fail(new ApiError(429, 'request.rate_limited', [], 45));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Too many requests');
    expect(alert.textContent).toContain('Try again in 45 seconds.');
    expect(screen.queryByRole('link', { name: 'Reload page' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    // What stands around the list stays.
    expect(screen.getByRole('heading', { name: 'Items' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add item' })).toBeTruthy();
  });

  it('keeps the alert and a pending Try again while it reads the list again, never its loading status (#608)', async () => {
    renderAnnouncer();
    const { answers, button } = await pressTryAgain();
    const alert = screen.getByRole('alert');

    await expectPending(button, 'Try again', 'Trying again…');
    expect(screen.getByRole('alert')).toBe(alert);
    expect(screen.queryByText('Loading items…')).toBeNull();
    // A second press would restart the read.
    await userEvent.click(button);
    expect(answers.count).toBe(2);
  });

  it('keeps the text of the error while it reads again, which the query no longer has', async () => {
    const answers = renderList();
    await answers.fail(new ApiError(403, 'request.forbidden'));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('You are not allowed to see the items.');

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(answers.count).toBe(2));
    expect(screen.getByRole('alert').textContent).toBe('You are not allowed to see the items.');
  });

  it('moves the focus to the first record when the read succeeds', async () => {
    // jsdom has no layout: every marked record counts as shown.
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([
      new DOMRect(),
    ] as unknown as DOMRectList);
    const { answers } = await pressTryAgain();

    await answers.answer({ items: ['First', 'Second'], nextCursor: null });
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('link', { name: 'First' })),
    );
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('moves the focus to the empty state when the read finds no record', async () => {
    const { answers } = await pressTryAgain();

    await answers.answer({ items: [], nextCursor: null });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText('No items yet.')));
  });

  it('moves the focus to what a list not on the page names, e.g. its picker', async () => {
    const { answers } = await pressTryAgain({ picker: true });

    await answers.answer({ items: ['First'], nextCursor: null });
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'Item' })),
    );
  });

  it('says the error again when the read fails again, with the focus on Try again', async () => {
    renderAnnouncer();
    const { answers, button } = await pressTryAgain();

    await answers.fail();
    expect(await screen.findByRole('alert')).toBeTruthy();
    await waitFor(() => expect(announced()).toBe('The items could not be loaded.'));
    expect(document.activeElement).toBe(button);
    expect(button.hasAttribute('aria-disabled')).toBe(false);
  });

  it('keeps the records when a later page fails, with the error above Show more (#434)', async () => {
    const answers = renderList();
    await answers.answer({ items: ['First'], nextCursor: 'next' });
    await userEvent.click(await screen.findByRole('button', { name: 'Show more' }));

    await answers.fail();
    expect(screen.getByRole('alert').textContent).toBe('The items could not be loaded.');
    expect(screen.getByRole('link', { name: 'First' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Show more' })).toBeTruthy();
  });

  it('shows the first page only with canLoadMore={false}', async () => {
    const answers = renderList({ canLoadMore: false });

    await answers.answer({ items: ['First'], nextCursor: 'next' });
    expect(await screen.findByRole('link', { name: 'First' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
  });

  it('puts the records and Show more in the element of className, and no state in one', async () => {
    const answers = renderList({ className: 'flex flex-col gap-4' });
    expect(screen.getByRole('status').parentElement?.tagName).toBe('SECTION');

    await answers.answer({ items: ['First'], nextCursor: 'next' });
    const records = await screen.findByRole('list', { name: 'Items' });
    expect(records.parentElement?.className).toBe('flex flex-col gap-4');
    expect(screen.getByRole('button', { name: 'Show more' }).closest('.gap-4')).toBe(
      records.parentElement,
    );
  });

  describe('when a read again of the loaded pages fails (#620, #719 step 3b, ADR 0020)', () => {
    it('keeps the records, says they may be out of date with Try again, and says it once, never as an alert', async () => {
      renderAnnouncer();
      // The first page only: no **Show more** that would read the list again (#620).
      await failRefetch({ canLoadMore: false });

      const line = await screen.findByText(STALE, ON_PAGE);
      expect(screen.getByRole('link', { name: 'First' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(line.closest('[role="status"], [aria-live]')).toBeNull();
      await waitFor(() => expect(announced()).toBe(STALE));
      // Above the records.
      expect(
        line.compareDocumentPosition(screen.getByRole('list')) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it('says nothing again when a read in the background fails again', async () => {
      renderAnnouncer();
      const { answers, client } = await failRefetch();
      await screen.findByText(STALE, ON_PAGE);
      await waitFor(() => expect(announced()).toBe(STALE));
      const region = document.querySelector<HTMLElement>('[data-slot="announcer"]')!;
      region.textContent = '';

      void client.refetchQueries({ queryKey: ['items'] });
      // Nobody pressed: the read in the background shows no pending button.
      await waitFor(() => expect(answers.count).toBe(3));
      await expectNotPending(screen.getByRole('button', { name: 'Try again' }));
      await answers.fail();

      expect(screen.getByText(STALE, ON_PAGE)).toBeTruthy();
      expect(await announcedInTheEnd()).toBe('');
    });

    it('says the line again when a press of Try again fails again', async () => {
      renderAnnouncer();
      const { answers } = await failRefetch();
      const button = await screen.findByRole('button', { name: 'Try again' });
      await waitFor(() => expect(announced()).toBe(STALE));
      const region = document.querySelector<HTMLElement>('[data-slot="announcer"]')!;

      await userEvent.click(button);
      await expectPending(button, 'Try again', 'Trying again…');
      region.textContent = '';
      await answers.fail();

      await waitFor(() => expect(announced()).toBe(STALE));
      expect(document.activeElement).toBe(button);
    });

    it('moves the focus to the first record when Try again succeeds', async () => {
      // jsdom has no layout: every marked record counts as shown.
      vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([
        new DOMRect(),
      ] as unknown as DOMRectList);
      const { answers } = await failRefetch();
      await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));

      await answers.answer({ items: ['First', 'Second'], nextCursor: null });

      await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole('link', { name: 'First' })),
      );
      expect(screen.queryByText(STALE, ON_PAGE)).toBeNull();
    });

    it('says when to try again after a refused read', async () => {
      await failRefetch({}, new ApiError(429, 'request.rate_limited', [], 45));

      const line = await screen.findByText(/^The list could not be refreshed/);
      expect(line.textContent).toBe(
        `${STALE} You have sent more requests than Trybun allows in a short time. Try again in 45 seconds.`,
      );
    });

    it('keeps the alert of a failed later page while a read again runs, and shows the line only when that read fails (#747)', async () => {
      const { answers, client } = renderListAndClient();
      await answers.answer({ items: ['First'], nextCursor: 'next' });
      await userEvent.click(screen.getByRole('button', { name: 'Show more' }));
      await answers.fail();
      const alert = await screen.findByRole('alert');

      void client.refetchQueries({ queryKey: ['items'] });
      await waitFor(() => expect(answers.count).toBe(3));

      expect(screen.getByRole('alert')).toBe(alert);
      expect(screen.queryByText(STALE, ON_PAGE)).toBeNull();

      await answers.fail();
      expect(await screen.findByText(STALE, ON_PAGE)).toBeTruthy();
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('says the line again when a press fails with another text, as the line is no live region (#747)', async () => {
      renderAnnouncer();
      const { answers } = await failRefetch();
      const button = await screen.findByRole('button', { name: 'Try again' });

      await userEvent.click(button);
      await answers.fail(new ApiError(429, 'request.rate_limited', [], 45));

      await waitFor(() => expect(announced()).toContain('Try again in 45 seconds.'));
    });
  });
});
