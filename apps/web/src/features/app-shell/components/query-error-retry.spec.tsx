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

const { QueryErrorRetry } = await import('./query-error-retry.js');

const FAILURE = new ApiError(500, 'server.internal_error');
const REFUSAL = new ApiError(429, 'request.rate_limited', [], 45);

afterEach(cleanup);

describe('QueryErrorRetry', () => {
  it('shows the error and reads again with its button', async () => {
    const onRetry = vi.fn();
    renderInApp(
      <QueryErrorRetry
        error={FAILURE}
        isFetching={false}
        onRetry={onRetry}
        message="The people could not be loaded."
        retryLabel="Try again"
        headingLevel={3}
      />,
    );

    expect(screen.getByRole('alert').textContent).toBe('The people could not be loaded.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('says when to try again after a refusal, without Reload page, which would close its place', () => {
    renderInApp(
      <QueryErrorRetry
        error={REFUSAL}
        isFetching={false}
        onRetry={() => {}}
        message="Never shown."
        retryLabel="Try again"
        headingLevel={3}
      />,
    );

    const alert = screen.getByRole('alert');
    expect(within(alert).getByRole('heading', { level: 3 }).textContent).toBe('Too many requests');
    expect(alert.textContent).toContain('Try again in 45 seconds.');
    expect(screen.queryByRole('link')).toBeNull();
    // The only button is the one that reads again.
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Try again',
    ]);
  });

  it('removes the alert while it reads again and keeps the button, which holds the focus', () => {
    renderInApp(
      <QueryErrorRetry
        error={FAILURE}
        isFetching
        onRetry={() => {}}
        message="The people could not be loaded."
        retryLabel="Try again"
        headingLevel={3}
      />,
    );

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});
