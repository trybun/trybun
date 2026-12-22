// @vitest-environment jsdom
import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useEffect, useRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  announced,
  announcedInTheEnd,
  expectPending,
  renderAnnouncer,
} from '../../../../test/dom/pending.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { ApiError } from '../../../lib/errors/api-error.js';

vi.mock('next/navigation.js', () => ({
  usePathname: () => '/tickets',
  useSearchParams: () => new URLSearchParams(),
}));

const { QueryErrorRetry } = await import('./query-error-retry.js');

const FAILURE = new ApiError(500, 'server.internal_error');
const REFUSAL = new ApiError(429, 'request.rate_limited', [], 45);
const MESSAGE = 'The people could not be loaded.';

afterEach(cleanup);

type Read = { state: 'failed' | 'reading' | 'paused' | 'done'; error: Error };
/** Changes the read of the rendered `Place`, as its query would. */
const place: { setRead: (read: Read) => void } = { setRead: () => {} };
const setRead = (read: Read) => place.setRead(read);

/**
 * A place of a read that has failed: the error with **Try again** while it fails, the records
 * once the read succeeds, and a field outside it to move the focus to.
 */
function Place({
  onRetry = () => {},
  isStale = false,
}: {
  onRetry?: () => void;
  isStale?: boolean;
}) {
  const [read, setReadState] = useState<Read>({ state: 'failed', error: FAILURE });
  useEffect(() => {
    place.setRead = setReadState;
  }, []);
  const records = useRef<HTMLUListElement>(null);
  return (
    <>
      <input aria-label="Elsewhere" />
      {read.state === 'done' ? (
        <ul ref={records} aria-label="People">
          <li>Anna</li>
        </ul>
      ) : (
        <QueryErrorRetry
          error={read.error}
          isFetching={read.state === 'reading'}
          isPaused={read.state === 'paused'}
          onRetry={onRetry}
          successFocus={() => records.current}
          message={MESSAGE}
          headingLevel={3}
          isStale={isStale}
        />
      )}
    </>
  );
}

describe('QueryErrorRetry', () => {
  it('shows the error and reads again with its button', async () => {
    const onRetry = vi.fn();
    renderInApp(<Place onRetry={onRetry} />);

    expect(screen.getByRole('alert').textContent).toBe(MESSAGE);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('says when to try again after a refusal, without Reload page, which would close its place', () => {
    renderInApp(
      <QueryErrorRetry
        error={REFUSAL}
        isFetching={false}
        onRetry={() => {}}
        successFocus={() => null}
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

  it('keeps the alert while it reads again, with its button pending, which takes no second press (#608)', async () => {
    renderAnnouncer();
    const onRetry = vi.fn();
    renderInApp(<Place onRetry={onRetry} />);
    const button = screen.getByRole('button', { name: 'Try again' });
    const alert = screen.getByRole('alert');
    await userEvent.click(button);
    act(() => setRead({ state: 'reading', error: FAILURE }));

    // The same alert, so nothing is announced for it; the button says what is under way.
    expect(screen.getByRole('alert')).toBe(alert);
    await expectPending(button, 'Try again', 'Trying again…');
    // A second press would cancel the read and start it again.
    await userEvent.click(button);
    await userEvent.keyboard('{Enter}');
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('says that the read waits for the network while the browser is offline', async () => {
    renderAnnouncer();
    renderInApp(<Place />);
    const button = screen.getByRole('button', { name: 'Try again' });
    await userEvent.click(button);
    act(() => setRead({ state: 'paused', error: FAILURE }));

    await expectPending(
      button,
      'Try again',
      "You're offline – loading resumes when the connection returns.",
    );
  });

  it('says the error again when the read fails again, as the alert that stays is not announced', async () => {
    renderAnnouncer();
    renderInApp(<Place />);
    const button = screen.getByRole('button', { name: 'Try again' });
    const alert = screen.getByRole('alert');
    await userEvent.click(button);

    act(() => setRead({ state: 'reading', error: FAILURE }));
    await waitFor(() => expect(announced()).toBe('Trying again…'));
    act(() => setRead({ state: 'failed', error: FAILURE }));
    expect(screen.getByRole('alert')).toBe(alert);
    await waitFor(() => expect(announced()).toBe(MESSAGE));
    expect(document.activeElement).toBe(button);
    expect(button.hasAttribute('aria-disabled')).toBe(false);

    // A third failure with the same text is said again too, so soon that only it is said.
    act(() => setRead({ state: 'reading', error: FAILURE }));
    act(() => setRead({ state: 'failed', error: FAILURE }));
    await waitFor(() => expect(announced()).toBe(`${MESSAGE}\u00A0`));
  });

  it('says a repeated refusal with its heading and its wait as sentences', async () => {
    renderAnnouncer();
    renderInApp(<Place />);
    act(() => setRead({ state: 'failed', error: REFUSAL }));
    act(() => setRead({ state: 'reading', error: REFUSAL }));
    act(() =>
      setRead({ state: 'failed', error: new ApiError(429, 'request.rate_limited', [], 45) }),
    );

    // Never "Too many requestsYou have sent…".
    await waitFor(() => expect(announced()).toMatch(/^Too many requests\. \S/));
    await waitFor(() => expect(announced()).toContain('Try again in 45 seconds.'));
  });

  it('says nothing more when the read fails with another text, which the alert announces itself', async () => {
    renderAnnouncer();
    renderInApp(<Place />);
    act(() => setRead({ state: 'reading', error: FAILURE }));
    act(() => setRead({ state: 'failed', error: REFUSAL }));

    expect(screen.getByRole('alert').textContent).toContain('Too many requests');
    // Neither the changed alert a second time, nor the pending button, whose read has ended.
    expect(await announcedInTheEnd()).toBe('');
  });

  it.each([
    ['the line of stale data', true],
    ['an error that is said again', false],
  ])('withdraws %s when a read succeeds before it is said', async (_, isStale) => {
    renderAnnouncer();
    renderInApp(<Place isStale={isStale} />);
    act(() => setRead({ state: 'reading', error: FAILURE }));
    act(() => setRead({ state: 'failed', error: FAILURE }));
    act(() => setRead({ state: 'done', error: FAILURE }));

    expect(await announcedInTheEnd()).toBe('');
  });

  it('says nothing for the first failure, which its alert announces as it appears', async () => {
    renderAnnouncer();
    renderInApp(<Place />);

    expect(screen.getByRole('alert').textContent).toBe(MESSAGE);
    expect(await announcedInTheEnd()).toBe('');
  });

  it('moves the focus to what its place names when the read succeeds and the button goes', async () => {
    renderInApp(<Place />);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    act(() => setRead({ state: 'reading', error: FAILURE }));

    await act(async () => {
      setRead({ state: 'done', error: FAILURE });
      // The focus moves once the commit has ended.
      await Promise.resolve();
    });
    expect(document.activeElement).toBe(screen.getByRole('list', { name: 'People' }));
  });

  it('moves the focus also after a read so fast that no render showed it under way (#677)', async () => {
    renderInApp(<Place />);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await act(async () => {
      setRead({ state: 'done', error: FAILURE });
      // The focus moves once the commit has ended.
      await Promise.resolve();
    });
    expect(document.activeElement).toBe(screen.getByRole('list', { name: 'People' }));
  });

  it('says the error again after a read so fast that no render showed it under way', async () => {
    renderAnnouncer();
    renderInApp(<Place />);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    // Another failure, the only sign of a read that has ended.
    act(() => setRead({ state: 'failed', error: new ApiError(500, 'server.internal_error') }));
    await waitFor(() => expect(announced()).toBe(MESSAGE));
  });

  it('leaves the focus of the person who moved on during the read', async () => {
    renderInApp(<Place />);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    act(() => setRead({ state: 'reading', error: FAILURE }));
    const elsewhere = screen.getByRole('textbox', { name: 'Elsewhere' });
    act(() => elsewhere.focus());

    await act(async () => {
      setRead({ state: 'done', error: FAILURE });
      // The focus moves once the commit has ended.
      await Promise.resolve();
    });
    expect(document.activeElement).toBe(elsewhere);
  });

  it('moves no focus when its place goes without a read, e.g. a dialog that closes', async () => {
    renderInApp(<Place />);
    const button = screen.getByRole('button', { name: 'Try again' });
    act(() => button.focus());

    await act(async () => {
      setRead({ state: 'done', error: FAILURE });
      // The focus moves once the commit has ended.
      await Promise.resolve();
    });
    expect(document.activeElement).toBe(document.body);
  });

  it('takes the alignment of its place, which wins over its own', () => {
    renderInApp(
      <QueryErrorRetry
        error={FAILURE}
        isFetching={false}
        onRetry={() => {}}
        successFocus={() => null}
        message={MESSAGE}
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

  it('has its texts in Polish', async () => {
    renderAnnouncer();
    renderInApp(<Place />, { locale: 'pl' });
    const button = screen.getByRole('button', { name: 'Spróbuj ponownie' });
    await userEvent.click(button);
    act(() => setRead({ state: 'reading', error: FAILURE }));

    await expectPending(button, 'Spróbuj ponownie', 'Ponawianie próby…');
  });
});
