// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { announced, expectPending, renderAnnouncer } from '../../../../test/dom/pending.js';
import { useUnsavedChanges } from '../../../lib/forms/use-unsaved-changes.js';
import { SignOutButton } from './sign-out-button.js';

const signOut = vi.hoisted(() => vi.fn());
vi.mock('next-auth/react', () => ({ signOut }));
vi.mock('next/navigation.js', () => ({ useRouter: () => ({ push: vi.fn() }) }));

/** A form with typed text and its question before leaving. */
function TypedText() {
  const leaving = useUnsavedChanges(true);
  return leaving.isAsking ? (
    <button type="button" onClick={leaving.leave}>
      Leave
    </button>
  ) : null;
}

const TEXTS = {
  label: 'Sign out',
  pendingMessage: 'Signing out…',
  failedMessage: 'Signing out failed. Check your connection and try again.',
};

afterEach(() => {
  cleanup();
  signOut.mockReset();
});

describe('SignOutButton', () => {
  it('is the main button by default', () => {
    render(<SignOutButton {...TEXTS} />);

    const button = screen.getByRole('button', { name: 'Sign out' });
    expect(button.className).toMatch(/(^| )bg-primary( |$)/);
    expect(button.className).toMatch(/(^| )h-control( |$)/);
  });

  it('is a secondary button with the outline variant (#384)', () => {
    render(<SignOutButton {...TEXTS} label="Wyloguj się" variant="outline" />);

    const { className } = screen.getByRole('button', { name: 'Wyloguj się' });
    expect(className).toMatch(/(^| )border-border( |$)/);
    expect(className).not.toMatch(/(^| )bg-primary( |$)/);
    // The touch target of every button (Rule 9).
    expect(className).toMatch(/(^| )h-control( |$)/);
  });

  it('ends the session and returns to the start page', async () => {
    render(<SignOutButton {...TEXTS} variant="outline" />);

    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    await waitFor(() => expect(signOut).toHaveBeenCalledWith({ callbackUrl: '/' }));
  });

  it('is pending from the press until the page has left, and signs out once (#425)', async () => {
    // Auth.js sets the address of the next page and settles while this page is still shown.
    signOut.mockResolvedValue(undefined);
    renderAnnouncer();
    render(<SignOutButton {...TEXTS} />);
    const button = screen.getByRole('button', { name: 'Sign out' });

    await userEvent.dblClick(button);

    await expectPending(button, 'Sign out', 'Signing out…');
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
    await act(() => Promise.resolve());
    expect(button.hasAttribute('data-pending')).toBe(true);
  });

  it('says a failed sign-out under the button, which takes a press again', async () => {
    signOut.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    render(<SignOutButton {...TEXTS} />);
    const button = screen.getByRole('button', { name: 'Sign out' });

    await userEvent.click(button);

    expect((await screen.findByRole('alert')).textContent).toBe(TEXTS.failedMessage);
    expect(button.hasAttribute('data-pending')).toBe(false);
    signOut.mockResolvedValue(undefined);
    await userEvent.click(button);
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(2));
  });

  it('asks about typed text first, and signs out only when the person leaves (review of #765)', async () => {
    signOut.mockResolvedValue(undefined);
    render(
      <>
        <TypedText />
        <SignOutButton {...TEXTS} />
      </>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(signOut).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Sign out' }).hasAttribute('data-pending')).toBe(
      false,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Leave' }));
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
  });

  it('takes a press again when the browser shows the page again from its back-forward cache', async () => {
    signOut.mockResolvedValue(undefined);
    renderAnnouncer();
    render(<SignOutButton {...TEXTS} />);
    const button = screen.getByRole('button', { name: 'Sign out' });
    await userEvent.click(button);
    await waitFor(() => expect(button.hasAttribute('data-pending')).toBe(true));
    await waitFor(() => expect(announced()).toBe('Signing out…'));

    act(() => {
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    });

    expect(button.hasAttribute('data-pending')).toBe(false);
  });
});
