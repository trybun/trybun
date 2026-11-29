// @vitest-environment jsdom
import { act, cleanup, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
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

  it('removes the alert while it reads again, keeps the focus on its button and announces a second failure', async () => {
    let setFetching: (isFetching: boolean) => void = () => {};
    function Place() {
      const [isFetching, setIsFetching] = useState(false);
      setFetching = setIsFetching;
      return (
        <QueryErrorRetry
          error={FAILURE}
          isFetching={isFetching}
          onRetry={() => {}}
          message="The people could not be loaded."
          headingLevel={3}
        />
      );
    }
    renderInApp(<Place />);
    const button = screen.getByRole('button', { name: 'Try again' });
    const firstAlert = screen.getByRole('alert');
    await userEvent.click(button);
    expect(document.activeElement).toBe(button);

    act(() => setFetching(true));
    expect(screen.queryByRole('alert')).toBeNull();
    // The same button, so the focus stays where the person left it.
    expect(screen.getByRole('button', { name: 'Try again' })).toBe(button);
    expect(document.activeElement).toBe(button);

    act(() => setFetching(false));
    // A new alert element: assistive technologies announce the second failure.
    const secondAlert = screen.getByRole('alert');
    expect(secondAlert).not.toBe(firstAlert);
    expect(secondAlert.textContent).toBe('The people could not be loaded.');
    expect(document.activeElement).toBe(button);
  });

  it('takes the alignment of its place, which wins over its own', () => {
    renderInApp(
      <QueryErrorRetry
        error={FAILURE}
        isFetching={false}
        onRetry={() => {}}
        message="The people could not be loaded."
        headingLevel={2}
        size="sm"
        className="hidden items-center md:flex"
      />,
    );

    const button = screen.getByRole('button', { name: 'Try again' });
    const classes = button.parentElement!.className.split(' ');
    // jsdom applies no CSS, so the classes say it: hidden on phones, never also `flex`.
    expect(classes).toEqual(expect.arrayContaining(['hidden', 'md:flex', 'items-center']));
    expect(classes).not.toContain('flex');
    expect(classes).not.toContain('items-start');
  });

  it('has its text in Polish', () => {
    renderInApp(
      <QueryErrorRetry
        error={FAILURE}
        isFetching={false}
        onRetry={() => {}}
        message="Nie udało się wczytać osób."
        headingLevel={3}
      />,
      { locale: 'pl' },
    );

    expect(screen.getByRole('button', { name: 'Spróbuj ponownie' })).toBeTruthy();
  });
});
