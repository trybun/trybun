// @vitest-environment jsdom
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
    await screen.findByRole('alert');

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
    await act(() =>
      client.invalidateQueries({ queryKey: ['organizations', 'list', 'active', PROJECT_ID] }),
    );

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
});
