// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Organization } from '@trybun/contracts/organizations';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { notFoundResult } from '../../../../test/factories/not-found.factory.js';
import { BROWSER_QUERY_CLIENT_CONFIG } from '../../../lib/query-client/query-client-config.js';
import { TestIntlProvider } from '../../../../test/dom/intl.js';
import { announced, expectPending, renderAnnouncer } from '../../../../test/dom/pending.js';
import { findSavedMessage } from '../../../../test/dom/saved-message.js';

vi.mock('client-only', () => ({}));
vi.mock('next/link', () => ({ default: (props: ComponentProps<'a'>) => <a {...props} /> }));
const refresh = vi.hoisted(() => vi.fn());
// The router of Next.js is the same object on every render.
const router = vi.hoisted(() => ({ refresh, push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation.js', () => ({ useRouter: () => router }));
const GET = vi.hoisted(() => vi.fn());
const DELETE = vi.hoisted(() => vi.fn());
const PATCH = vi.hoisted(() => vi.fn());
const PUT = vi.hoisted(() => vi.fn());
vi.mock('../../../lib/api-client/browser-api-client.js', () => ({
  browserApiClient: { GET, DELETE, PATCH, PUT },
}));

const { OrganizationDetail } = await import('./organization-detail.js');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('OrganizationDetail of an organization that is gone', () => {
  // Deleted by another Administrator while the page was open: the server answers the refreshed
  // route with the not-found page and its translated tab title (#404).
  it('refreshes the route and shows nothing of the organization', async () => {
    GET.mockImplementation(notFoundResult);
    // The client of the application, which shows a `404` at once, without a retry.
    const client = new QueryClient(BROWSER_QUERY_CLIENT_CONFIG);

    const { container } = render(
      <TestIntlProvider locale="en">
        <QueryClientProvider client={client}>
          <OrganizationDetail organizationId="0199a3f0-0000-7000-8000-000000000020" />
        </QueryClientProvider>
      </TestIntlProvider>,
    );

    await waitFor(() => {
      expect(refresh).toHaveBeenCalledOnce();
    });
    expect(container.innerHTML).toBe('');
  });
});

describe('OrganizationDetail of an archived organization', () => {
  it('unarchives from its banner pending with the focus (§18.5)', async () => {
    const organization: Organization = {
      id: '0199a3f0-0000-7000-8000-000000000020',
      name: 'Acme',
      state: 'archived',
      domains: [],
      memberCount: 0,
      version: 2,
      createdAt: '2026-10-27T09:00:00.000Z',
      updatedAt: '2026-10-27T09:00:00.000Z',
      allowedActions: ['read', 'unarchive'],
      projects: [],
      hasTickets: false,
    };
    GET.mockImplementation((path: string) =>
      Promise.resolve({
        data:
          path === '/api/v1/organizations/{organizationId}'
            ? organization
            : { items: [], nextCursor: null },
        response: new Response(null, { status: 200 }),
      }),
    );
    const answer = Promise.withResolvers<unknown>();
    DELETE.mockImplementationOnce(() => answer.promise);
    render(
      <TestIntlProvider locale="en">
        <QueryClientProvider client={new QueryClient(BROWSER_QUERY_CLIENT_CONFIG)}>
          <OrganizationDetail organizationId={organization.id} />
        </QueryClientProvider>
      </TestIntlProvider>,
    );
    renderAnnouncer();
    const unarchive = await screen.findByRole('button', { name: 'Unarchive organization' });

    await userEvent.click(unarchive);

    await expectPending(unarchive, 'Unarchive organization', 'Unarchiving…');
    answer.resolve({
      data: { ...organization, state: 'active' },
      response: new Response(null, { status: 200 }),
    });
    await waitFor(() => expect(unarchive.hasAttribute('data-pending')).toBe(false));
    // The banner and its Unarchive leave: the focus goes to the organization's heading (#775).
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: 'Acme' })),
    );
    // The page shows the organization active, so the change is said, not a toast (§18.5).
    await waitFor(() => expect(announced()).toBe('Organization unarchived'));
  });
});

// B2 and the focus table of the situation map: archiving is confirmed, and its counterpart, Unarchive
// in the banner, takes the focus as the confirmation closes.
describe('OrganizationDetail, archived from its Danger zone', () => {
  it('gives the focus to Unarchive in the banner after Archive is confirmed', async () => {
    let organization: Organization = {
      id: '0199a3f0-0000-7000-8000-000000000020',
      name: 'Acme',
      state: 'active',
      domains: [],
      memberCount: 0,
      version: 2,
      createdAt: '2026-10-27T09:00:00.000Z',
      updatedAt: '2026-10-27T09:00:00.000Z',
      allowedActions: ['read', 'archive'],
      projects: [],
      hasTickets: false,
    };
    GET.mockImplementation((path: string) =>
      Promise.resolve({
        data:
          path === '/api/v1/organizations/{organizationId}'
            ? organization
            : { items: [], nextCursor: null },
        response: new Response(null, { status: 200 }),
      }),
    );
    PUT.mockImplementation(() => {
      organization = {
        ...organization,
        state: 'archived',
        version: 3,
        allowedActions: ['read', 'unarchive'],
      };
      return Promise.resolve({
        data: organization,
        response: new Response(null, { status: 200 }),
      });
    });
    const events = userEvent.setup();
    render(
      <TestIntlProvider locale="en">
        <QueryClientProvider client={new QueryClient(BROWSER_QUERY_CLIENT_CONFIG)}>
          <OrganizationDetail organizationId={organization.id} />
        </QueryClientProvider>
      </TestIntlProvider>,
    );
    renderAnnouncer();

    await events.click(await screen.findByRole('button', { name: 'Archive organization' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Archive Acme?' });
    await events.click(within(dialog).getByRole('button', { name: 'Archive organization' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Unarchive organization' }),
      ),
    );
  });
});

describe('OrganizationDetail, its name saved', () => {
  // The save reads the organization again with its new version: the form stays, with "Saved" and
  // the focus on Save, and takes the new values (review of #781, ADR 0027).
  it('keeps the form with "Saved" and the focus across the refetch of the save', async () => {
    let organization: Organization = {
      id: '0199a3f0-0000-7000-8000-000000000020',
      name: 'Acme',
      state: 'active',
      domains: [],
      memberCount: 0,
      version: 2,
      createdAt: '2026-10-27T09:00:00.000Z',
      updatedAt: '2026-10-27T09:00:00.000Z',
      allowedActions: ['read', 'update'],
      projects: [],
      hasTickets: false,
    };
    GET.mockImplementation((path: string) =>
      Promise.resolve({
        data:
          path === '/api/v1/organizations/{organizationId}'
            ? organization
            : { items: [], nextCursor: null },
        response: new Response(null, { status: 200 }),
      }),
    );
    PATCH.mockImplementation(() => {
      organization = { ...organization, name: 'Acme Ltd', version: 3 };
      return Promise.resolve({
        data: organization,
        response: new Response(null, { status: 200 }),
      });
    });
    const events = userEvent.setup();
    render(
      <TestIntlProvider locale="en">
        <QueryClientProvider client={new QueryClient(BROWSER_QUERY_CLIENT_CONFIG)}>
          <OrganizationDetail organizationId={organization.id} />
        </QueryClientProvider>
      </TestIntlProvider>,
    );
    renderAnnouncer();
    const name = await screen.findByRole('textbox', { name: 'Name' });

    await events.type(name, ' Ltd');
    const save = screen.getByRole('button', { name: 'Save' });
    await events.click(save);

    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Acme Ltd'),
    );
    expect(await findSavedMessage()).toBeDefined();
    await waitFor(() => expect(announced()).toBe('Saved'));
    expect(document.activeElement).toBe(save);
    expect(screen.getByRole('textbox', { name: 'Name' })).toBe(name);
  });
});
