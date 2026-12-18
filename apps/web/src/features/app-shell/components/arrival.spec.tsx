// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { type ReactNode, StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setArrival } from '../arrival.js';
import { Arrival } from './arrival.js';

const pathname = vi.hoisted(() => ({ current: '/', search: '' }));
vi.mock('next/navigation.js', () => ({
  usePathname: () => pathname.current,
  useSearchParams: () => new URLSearchParams(pathname.search),
}));

/** The shell's `main` with the arrival before the page. */
function Shell({ children }: { children: ReactNode }) {
  return (
    <main id="main">
      <Arrival />
      {children}
    </main>
  );
}

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  pathname.current = '/';
  pathname.search = '';
});

describe('Arrival', () => {
  it('gives the focus to the heading of the new page after a creation (A5)', async () => {
    pathname.current = '/tickets/ERP-12';
    setArrival('/tickets/ERP-12', { kind: 'heading' });

    render(
      <Shell>
        <h1 data-page-heading="">Invoice PDF is empty</h1>
      </Shell>,
    );

    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('heading', { name: 'Invoice PDF is empty' }),
      ),
    );
    // No message: the new page says itself.
    expect(screen.queryByRole('heading', { level: 1, name: /created/ })).toBeNull();
  });

  it('waits for the heading the page marks, never taking the h1 of a layout meanwhile', async () => {
    pathname.current = '/admin/organizations/o1';
    setArrival('/admin/organizations/o1', { kind: 'heading' });

    // The organization is read in the browser: for a moment only the layout's h1 is there.
    const { rerender } = render(
      <Shell>
        <h1>Administration</h1>
        <p>Loading the organization…</p>
      </Shell>,
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(document.activeElement).toBe(document.body);

    rerender(
      <Shell>
        <h1>Administration</h1>
        <h2 data-page-heading="">Acme</h2>
      </Shell>,
    );

    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Acme' })),
    );
  });

  it('waits past the loading skeleton for the heading of the page', async () => {
    pathname.current = '/tickets/ERP-12';
    setArrival('/tickets/ERP-12', { kind: 'heading' });

    const { rerender } = render(
      <Shell>
        <div data-slot="skeleton-group">
          <h1 data-page-heading="">Ticket</h1>
        </div>
      </Shell>,
    );
    expect(document.activeElement).toBe(document.body);

    rerender(
      <Shell>
        <h1 data-page-heading="">Invoice PDF is empty</h1>
      </Shell>,
    );

    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('heading', { name: 'Invoice PDF is empty' }),
      ),
    );
  });

  it('shows the outcome of a deletion in a banner that takes the focus, until the next navigation (A6)', async () => {
    pathname.current = '/projects';
    setArrival('/projects', { kind: 'banner', message: 'Project ERP deleted' });

    const { rerender } = render(
      <Shell>
        <h1>Projects</h1>
      </Shell>,
    );

    const banner = await screen.findByText('Project ERP deleted');
    const alert = banner.closest<HTMLElement>('[data-arrival-banner]')!;
    await waitFor(() => expect(document.activeElement).toBe(alert));
    // Said by the focus, not by a live region: a region named by its text.
    expect(alert.getAttribute('role')).toBe('region');
    expect(alert.getAttribute('aria-live')).toBeNull();

    pathname.current = '/projects/p2';
    act(() => {
      rerender(
        <Shell>
          <h1>CRM</h1>
        </Shell>,
      );
    });

    await waitFor(() => expect(screen.queryByText('Project ERP deleted')).toBeNull());

    // Back on the list, the banner of the past does not return.
    pathname.current = '/projects';
    act(() => {
      rerender(
        <Shell>
          <h1>Projects</h1>
        </Shell>,
      );
    });
    expect(screen.queryByText('Project ERP deleted')).toBeNull();
  });

  it('takes the banner away when the query changes on the same page, e.g. another tab', async () => {
    pathname.current = '/projects';
    setArrival('/projects', { kind: 'banner', message: 'Project ERP deleted' });
    const { rerender } = render(
      <Shell>
        <h1>Projects</h1>
      </Shell>,
    );
    await screen.findByText('Project ERP deleted');

    pathname.search = 'state=archived';
    act(() => {
      rerender(
        <Shell>
          <h1>Projects</h1>
        </Shell>,
      );
    });

    await waitFor(() => expect(screen.queryByText('Project ERP deleted')).toBeNull());
  });

  it('names the banner by its text, a region and no live region', async () => {
    pathname.current = '/projects';
    setArrival('/projects', { kind: 'banner', message: 'Project ERP deleted' });

    render(
      <Shell>
        <h1>Projects</h1>
      </Shell>,
    );

    const region = await screen.findByRole('region', { name: 'Project ERP deleted' });
    await waitFor(() => expect(document.activeElement).toBe(region));
  });

  it('keeps the arrival through the second effect of Strict Mode while the page loads', async () => {
    pathname.current = '/tickets/ERP-12';
    setArrival('/tickets/ERP-12', { kind: 'heading' });

    const { rerender } = render(
      <StrictMode>
        <Shell>
          <div data-slot="skeleton-group" />
        </Shell>
      </StrictMode>,
    );
    rerender(
      <StrictMode>
        <Shell>
          <h1 data-page-heading="">Invoice PDF is empty</h1>
        </Shell>
      </StrictMode>,
    );

    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('heading', { name: 'Invoice PDF is empty' }),
      ),
    );
  });

  it('leaves the focus where the person moved it while the page loaded', async () => {
    pathname.current = '/tickets/ERP-12';
    setArrival('/tickets/ERP-12', { kind: 'heading' });
    const { rerender } = render(
      <>
        <button type="button">Tickets</button>
        <Shell>
          <div data-slot="skeleton-group" />
        </Shell>
      </>,
    );

    screen.getByRole('button', { name: 'Tickets' }).focus();
    rerender(
      <>
        <button type="button">Tickets</button>
        <Shell>
          <h1 data-page-heading="">Invoice PDF is empty</h1>
        </Shell>
      </>,
    );

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Tickets' }));
  });

  it('does nothing on a page reached without an action', () => {
    pathname.current = '/projects';

    render(
      <Shell>
        <h1>Projects</h1>
      </Shell>,
    );

    expect(document.querySelector('[data-arrival-banner]')).toBeNull();
    expect(document.activeElement).toBe(document.body);
  });

  it('drops an arrival written for another page', () => {
    pathname.current = '/sign-in';
    setArrival('/projects', { kind: 'banner', message: 'Project ERP deleted' });

    render(
      <Shell>
        <h1>Sign in</h1>
      </Shell>,
    );

    expect(screen.queryByText('Project ERP deleted')).toBeNull();
    expect(sessionStorage.getItem('trybun.arrival')).toBeNull();
  });

  it('takes the banner away with the shell that showed it', async () => {
    pathname.current = '/projects';
    setArrival('/projects', { kind: 'banner', message: 'Project ERP deleted' });
    const first = render(
      <Shell>
        <h1>Projects</h1>
      </Shell>,
    );
    await screen.findByText('Project ERP deleted');

    // Another layout in between, then the list again: no banner of the past.
    first.unmount();
    await new Promise((resolve) => setTimeout(resolve, 0));
    render(
      <Shell>
        <h1>Projects</h1>
      </Shell>,
    );

    expect(screen.queryByText('Project ERP deleted')).toBeNull();
  });
});
