// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderInApp } from '../../../../test/dom/render.js';
import { ApiError } from '../../../lib/errors/api-error.js';

vi.mock('next/navigation.js', () => ({
  usePathname: () => '/tickets',
  useSearchParams: () => new URLSearchParams(),
}));

const { QueryLoadMore } = await import('./query-load-more.js');

const FAILURE = new ApiError(500, 'server.internal_error');
const REFUSAL = new ApiError(429, 'request.rate_limited', [], 45);

const PAGE = {
  error: null,
  errorMessage: 'The tickets could not be loaded.',
  headingLevel: 3,
  isFetching: false,
  isFetchingNextPage: false,
  hasNextPage: true,
  onLoadMore: () => {},
  list: { current: null },
} as const;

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

  it('has its texts in Polish', () => {
    renderInApp(<QueryLoadMore {...PAGE} />, { locale: 'pl' });

    expect(screen.getByRole('button', { name: 'Pokaż więcej' })).toBeTruthy();
  });
});
