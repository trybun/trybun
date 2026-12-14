// @vitest-environment jsdom
import { QueryClient } from '@tanstack/react-query';
import { cleanup, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { toast } from '@trybun/ui/components/toast';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { announced, renderAnnouncer } from '../../../../test/dom/pending.js';
import { renderInApp } from '../../../../test/dom/render.js';

// The Server Action of the language switch reads the server environment.
vi.mock('../../../lib/i18n/change-language.js', () => ({ changeLanguage: vi.fn() }));
const signOut = vi.hoisted(() => vi.fn());
vi.mock('next-auth/react', () => ({ signOut }));

const { UserMenu } = await import('./user-menu.js');

afterEach(() => {
  cleanup();
  signOut.mockReset();
  vi.restoreAllMocks();
});

/** The menu of a signed-in team member, opened. */
async function openMenu() {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(['users', 'me'], {
    id: '0199a3f0-0000-7000-8000-000000000003',
    displayName: 'Dorota Developer',
    email: 'developer@example.com',
    kind: 'team',
    allowedActions: [],
  });
  renderAnnouncer();
  renderInApp(<UserMenu />, { client });
  await userEvent.click(screen.getByRole('button', { name: 'Account menu' }));
  return screen.findByRole('menuitem', { name: 'Sign out' });
}

describe('UserMenu', () => {
  it('keeps the menu open with Sign out pending until the page has left, and signs out once (#425)', async () => {
    signOut.mockResolvedValue(undefined);
    const item = await openMenu();

    await userEvent.dblClick(item);

    await waitFor(() => expect(item.getAttribute('aria-disabled')).toBe('true'));
    expect(item.hasAttribute('data-pending')).toBe(true);
    expect(item.querySelector('[data-slot="dropdown-menu-item-spinner"]')).not.toBeNull();
    // The label stays; the menu stays open, so the person sees that it works.
    expect(item.textContent).toBe('Sign out');
    expect(screen.getByRole('menu')).toBeTruthy();
    expect(announced()).toBe('Signing out…');
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
    expect(signOut).toHaveBeenCalledWith({ callbackUrl: '/' });
  });

  it('says a failed sign-out in an error toast, and the item takes a press again', async () => {
    const add = vi.spyOn(toast, 'add');
    signOut.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const item = await openMenu();

    await userEvent.click(item);

    await waitFor(() =>
      expect(add).toHaveBeenCalledWith({
        title: 'Signing out failed. Check your connection and try again.',
        type: 'error',
      }),
    );
    expect(item.hasAttribute('data-pending')).toBe(false);
    signOut.mockResolvedValue(undefined);
    await userEvent.click(item);
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(2));
  });
});
