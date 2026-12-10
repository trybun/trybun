// @vitest-environment jsdom
import { onlineManager } from '@tanstack/react-query';
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { OrganizationSummary } from '@trybun/contracts/organizations';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeApiClient } from '../../../../test/dom/fake-api-client.js';
import { renderInApp } from '../../../../test/dom/render.js';

const PROJECT_ID = '0199a3f0-0000-7000-8000-000000000010';

const api = vi.hoisted((): { current: unknown } => ({ current: undefined }));
vi.mock('../../../lib/api-client/browser-api-client.js', () => ({
  get browserApiClient() {
    return api.current;
  },
}));
vi.mock('next/link', () => ({ default: (props: ComponentProps<'a'>) => <a {...props} /> }));
vi.mock('next/navigation.js', () => ({
  usePathname: () => `/projects/${PROJECT_ID}/settings`,
  useSearchParams: () => new URLSearchParams('tab=organizations'),
}));

const { ProjectOrganizations } = await import('./project-organizations.js');

const fake = createFakeApiClient();
api.current = fake.client;

afterEach(() => {
  cleanup();
  fake.reset();
  vi.restoreAllMocks();
});

function organization(name: string, state: OrganizationSummary['state']): OrganizationSummary {
  return {
    id: `id-of-${name}`,
    name,
    state,
    domains: [],
    memberCount: 0,
    version: 1,
    createdAt: '2026-10-27T09:00:00.000Z',
    updatedAt: '2026-10-27T09:00:00.000Z',
    allowedActions: ['read'],
  };
}

describe('ProjectOrganizations', () => {
  it('moves the focus to the first organization of a new page although the read of the archived ones keeps an error', async () => {
    // jsdom has no layout: every marked record counts as shown.
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([
      new DOMRect(),
    ] as unknown as DOMRectList);
    let isArchivedFailing = false;
    fake.on('GET /api/v1/organizations', (init) => {
      const query = (init as { params: { query: { state: string; cursor?: string } } }).params
        .query;
      if (query.state === 'archived') {
        return isArchivedFailing
          ? { status: 500, error: {} }
          : { data: { items: [organization('Old Co', 'archived')], nextCursor: null } };
      }
      return query.cursor === undefined
        ? { data: { items: [organization('Acme', 'active')], nextCursor: 'next' } }
        : { data: { items: [organization('Beta', 'active')], nextCursor: null } };
    });
    const { client } = renderInApp(<ProjectOrganizations projectId={PROJECT_ID} />);
    await screen.findByRole('link', { name: /Old Co/ });
    isArchivedFailing = true;
    await client.refetchQueries({ queryKey: ['organizations', 'list', 'archived', PROJECT_ID] });
    // The failed read of the archived organizations is shown, and stays.
    const alert = await screen.findByRole('alert');

    await userEvent.click(screen.getByRole('button', { name: 'Show more' }));

    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Beta' })),
    );
    // The same alert, never taken away and put back: a new one would be announced with the focus.
    expect(screen.getByRole('alert')).toBe(alert);
    expect(alert.isConnected).toBe(true);
    expect(document.querySelector('[data-slot="load-more-status"]')?.textContent).toBe('');
  });

  it.each([
    ['active', true],
    ['archived', false],
  ] as const)(
    'takes a failed page of the %s organizations for a failure: the alert, the focus on the button, no status',
    async (_, hasActivePage) => {
      fake.on('GET /api/v1/organizations', (init) => {
        const query = (init as { params: { query: { state: string; cursor?: string } } }).params
          .query;
        if (query.cursor !== undefined) {
          return { status: 500, error: {} };
        }
        const hasNextPage = (query.state === 'active') === hasActivePage;
        return {
          data: {
            items: [organization(`Co ${query.state}`, query.state as 'active' | 'archived')],
            nextCursor: hasNextPage ? 'next' : null,
          },
        };
      });
      renderInApp(<ProjectOrganizations projectId={PROJECT_ID} />);
      await screen.findByRole('link', { name: /Co archived/ });
      const button = screen.getByRole('button', { name: 'Show more' });

      await userEvent.click(button);

      await screen.findByRole('alert');
      await waitFor(() => expect(button.getAttribute('aria-disabled')).toBe('false'));
      expect(document.activeElement).toBe(button);
      expect(document.querySelector('[data-slot="load-more-status"]')?.textContent).toBe('');
    },
  );

  it('leaves a cancelled read whose list then fails to read to the alert: the status says nothing beside it', async () => {
    let isFailing = false;
    fake.on('GET /api/v1/organizations', (init) => {
      const query = (init as { params: { query: { state: string; cursor?: string } } }).params
        .query;
      if (query.cursor !== undefined) {
        return new Promise<never>(() => undefined);
      }
      if (isFailing && query.state === 'active') {
        return { status: 500, error: {} };
      }
      return {
        data: {
          items: [organization(`Co ${query.state}`, query.state as 'active' | 'archived')],
          nextCursor: query.state === 'active' ? 'next' : null,
        },
      };
    });
    const { client } = renderInApp(<ProjectOrganizations projectId={PROJECT_ID} />);
    await screen.findByRole('link', { name: /Co archived/ });
    const button = screen.getByRole('button', { name: 'Show more' });
    await userEvent.click(button);
    await screen.findByRole('button', { name: 'Loading…' });

    // A change elsewhere makes the active organizations stale; their read cancels the page, and fails.
    isFailing = true;
    // The cancelled read ends after the refetch: the waits below see its updates (#730).
    void client.invalidateQueries({ queryKey: ['organizations', 'list', 'active', PROJECT_ID] });

    await screen.findByRole('alert');
    await waitFor(() => expect(button.getAttribute('aria-disabled')).toBe('false'));
    expect(document.querySelector('[data-slot="load-more-status"]')?.textContent).toBe('');
    expect(document.activeElement).toBe(button);
  });

  it('says nothing beside the error of the first read of the other organizations, which the section shows itself', async () => {
    fake.on('GET /api/v1/organizations', (init) => {
      const query = (init as { params: { query: { state: string; cursor?: string } } }).params
        .query;
      if (query.state === 'archived') {
        return { status: 500, error: {} };
      }
      return query.cursor === undefined
        ? { data: { items: [organization('Acme', 'active')], nextCursor: 'next' } }
        : new Promise<never>(() => undefined);
    });
    const { client } = renderInApp(<ProjectOrganizations projectId={PROJECT_ID} />);
    await screen.findByRole('alert');
    const button = await screen.findByRole('button', { name: 'Show more' });
    await userEvent.click(button);
    await screen.findByRole('button', { name: 'Loading…' });

    // A change elsewhere: both lists are read again, the page is cancelled, the archived fail again.
    await act(() => client.invalidateQueries({ queryKey: ['organizations', 'list'] }));

    await screen.findByRole('alert');
    await waitFor(() => expect(button.getAttribute('aria-disabled')).toBe('false'));
    expect(document.querySelector('[data-slot="load-more-status"]')?.textContent).toBe('');
  });

  it('shows one error when the later reads of both lists fail', async () => {
    let isFailing = false;
    fake.on('GET /api/v1/organizations', (init) => {
      const { state } = (init as { params: { query: { state: 'active' | 'archived' } } }).params
        .query;
      return isFailing
        ? { status: 500, error: {} }
        : { data: { items: [organization(`Co ${state}`, state)], nextCursor: 'next' } };
    });
    const { client } = renderInApp(<ProjectOrganizations projectId={PROJECT_ID} />);
    await screen.findByRole('link', { name: /Co archived/ });

    // E.g. the return to the tab during an outage: both lists are read again, and both fail.
    isFailing = true;
    await act(() => client.invalidateQueries({ queryKey: ['organizations', 'list'] }));

    await screen.findByRole('alert');
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  it('takes the error of a failed page away while Show more reads that page again, so a second failure is announced (#434)', async () => {
    let answerRetry: (reply: { status: number; error: object }) => void = () => undefined;
    let pageReads = 0;
    fake.on('GET /api/v1/organizations', (init) => {
      const query = (init as { params: { query: { state: string; cursor?: string } } }).params
        .query;
      if (query.cursor === undefined) {
        return {
          data: {
            items: [organization(`Co ${query.state}`, query.state as 'active' | 'archived')],
            nextCursor: query.state === 'active' ? 'next' : null,
          },
        };
      }
      pageReads += 1;
      return pageReads === 1
        ? { status: 500, error: {} }
        : new Promise<{ status: number; error: object }>((resolve) => {
            answerRetry = resolve;
          });
    });
    renderInApp(<ProjectOrganizations projectId={PROJECT_ID} />);
    await screen.findByRole('link', { name: /Co archived/ });
    const button = screen.getByRole('button', { name: 'Show more' });
    await userEvent.click(button);
    const first = await screen.findByRole('alert');

    await userEvent.click(button);
    await screen.findByRole('button', { name: 'Loading…' });
    expect(screen.queryByRole('alert')).toBeNull();

    // The read ends by itself: the next wait sees every update it brings (#730).
    answerRetry({ status: 500, error: {} });
    expect(await screen.findByRole('alert')).not.toBe(first);
  });

  it('announces a failed page of the archived organizations beside an error the active ones keep, and its second failure too', async () => {
    let isActiveFailing = false;
    let answerRetry: (reply: { status: number; error: object }) => void = () => undefined;
    let pageReads = 0;
    fake.on('GET /api/v1/organizations', (init) => {
      const query = (init as { params: { query: { state: string; cursor?: string } } }).params
        .query;
      if (query.cursor !== undefined) {
        pageReads += 1;
        return pageReads === 1
          ? { status: 500, error: {} }
          : new Promise<{ status: number; error: object }>((resolve) => {
              answerRetry = resolve;
            });
      }
      if (query.state === 'active') {
        return isActiveFailing
          ? { status: 500, error: {} }
          : { data: { items: [organization('Acme', 'active')], nextCursor: null } };
      }
      return { data: { items: [organization('Old Co', 'archived')], nextCursor: 'next' } };
    });
    const { client } = renderInApp(<ProjectOrganizations projectId={PROJECT_ID} />);
    await screen.findByRole('link', { name: /Old Co/ });
    // The active organizations are all read, and a later read of them in the background failed.
    isActiveFailing = true;
    await client.refetchQueries({ queryKey: ['organizations', 'list', 'active', PROJECT_ID] });
    const ofActive = await screen.findByRole('alert');
    const button = screen.getByRole('button', { name: 'Show more' });

    // The page of the archived organizations fails: its error is another alert, so it is heard.
    await userEvent.click(button);
    await waitFor(() => expect(button.getAttribute('aria-disabled')).toBe('false'));
    const ofPage = screen.getByRole('alert');
    expect(ofPage).not.toBe(ofActive);
    // The alert is the message: no status beside it, and the focus stays for the retry.
    expect(document.querySelector('[data-slot="load-more-status"]')?.textContent).toBe('');
    expect(document.activeElement).toBe(button);

    // Its retry takes that alert away, and a second failure brings a new one (#434).
    await userEvent.click(button);
    await screen.findByRole('button', { name: 'Loading…' });
    expect(screen.queryByRole('alert')).toBeNull();
    // The read ends by itself: the next wait sees every update it brings (#730).
    answerRetry({ status: 500, error: {} });
    expect(await screen.findByRole('alert')).not.toBe(ofPage);
  });

  it('announces a failed page of the active organizations beside an error the archived ones keep', async () => {
    let isArchivedFailing = false;
    fake.on('GET /api/v1/organizations', (init) => {
      const query = (init as { params: { query: { state: string; cursor?: string } } }).params
        .query;
      if (query.state === 'archived') {
        return isArchivedFailing
          ? { status: 500, error: {} }
          : { data: { items: [organization('Old Co', 'archived')], nextCursor: null } };
      }
      return query.cursor === undefined
        ? { data: { items: [organization('Acme', 'active')], nextCursor: 'next' } }
        : { status: 500, error: {} };
    });
    const { client } = renderInApp(<ProjectOrganizations projectId={PROJECT_ID} />);
    await screen.findByRole('link', { name: /Old Co/ });
    isArchivedFailing = true;
    await client.refetchQueries({ queryKey: ['organizations', 'list', 'archived', PROJECT_ID] });
    const ofArchived = await screen.findByRole('alert');
    const button = screen.getByRole('button', { name: 'Show more' });

    await userEvent.click(button);
    await waitFor(() => expect(button.getAttribute('aria-disabled')).toBe('false'));

    // The error of the page is another alert than the one that stood there, so it is heard.
    await waitFor(() => expect(screen.getByRole('alert')).not.toBe(ofArchived));
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(document.activeElement).toBe(button);
  });

  it('keeps reading a page for which the press was made offline', async () => {
    fake.on('GET /api/v1/organizations', (init) => {
      const { state } = (init as { params: { query: { state: 'active' | 'archived' } } }).params
        .query;
      return { data: { items: [organization(`Co ${state}`, state)], nextCursor: 'next' } };
    });
    renderInApp(<ProjectOrganizations projectId={PROJECT_ID} />);
    await screen.findByRole('link', { name: /Co archived/ });
    const button = screen.getByRole('button', { name: 'Show more' });
    act(() => onlineManager.setOnline(false));
    try {
      await userEvent.click(button);

      expect(button.textContent).toBe('Loading…');
      expect(document.querySelector('[data-slot="load-more-status"]')?.textContent).toBe(
        "You're offline – loading resumes when the connection returns.",
      );
    } finally {
      act(() => onlineManager.setOnline(true));
    }
  });
});
