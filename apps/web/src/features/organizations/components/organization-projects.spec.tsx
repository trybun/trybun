// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { ORGANIZATION_MAX_PROJECTS, type Organization } from '@trybun/contracts/organizations';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeApiClient } from '../../../../test/dom/fake-api-client.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { announced, renderAnnouncer } from '../../../../test/dom/pending.js';

const api = vi.hoisted((): { current: unknown } => ({ current: undefined }));
vi.mock('../../../lib/api-client/browser-api-client.js', () => ({
  get browserApiClient() {
    return api.current;
  },
}));
vi.mock('next/link', () => ({ default: (props: ComponentProps<'a'>) => <a {...props} /> }));
vi.mock('next/navigation.js', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/organizations/acme',
  useSearchParams: () => new URLSearchParams(),
}));

const { OrganizationProjects } = await import('./organization-projects.js');

const fake = createFakeApiClient();
api.current = fake.client;

afterEach(() => {
  cleanup();
  fake.reset();
});

const project = (key: string) => ({
  id: `id-of-${key}`,
  key,
  name: `Project ${key}`,
  state: 'active' as const,
});

const ORGANIZATION: Organization = {
  id: '0199a3f0-0000-7000-8000-000000000020',
  name: 'Acme',
  state: 'active',
  domains: [],
  memberCount: 0,
  version: 1,
  createdAt: '2026-10-27T09:00:00.000Z',
  updatedAt: '2026-10-27T09:00:00.000Z',
  allowedActions: ['read', 'manage_projects'],
  // Two of the four active projects are added already, one on each page.
  projects: [project('AA'), project('DD')],
  hasTickets: false,
};

describe('OrganizationProjects', () => {
  it('says how many projects the picker gained with Show more, and leaves the focus on the picker after the last page (§18.5)', async () => {
    fake.on('GET /api/v1/projects', (init) =>
      (init as { params: { query: { cursor?: string } } }).params.query.cursor === undefined
        ? { data: { items: [project('AA'), project('BB')], nextCursor: 'next' } }
        : { data: { items: [project('CC'), project('DD')], nextCursor: null } },
    );
    renderInApp(<OrganizationProjects organization={ORGANIZATION} />);

    await userEvent.click(await screen.findByRole('button', { name: 'Show more projects' }));

    const picker = screen.getByRole('combobox');
    await waitFor(() => expect(document.activeElement).toBe(picker));
    // Counted as the picker offers them, not as read: one of the two is added already.
    expect(document.querySelector('[data-slot="load-more-status"]')?.textContent).toBe(
      '1 more item loaded',
    );
    expect(screen.queryByRole('button', { name: /Show more/ })).toBeNull();
  });

  // The other actions take no press while a change runs, but keep the focus (§18 situation map,
  // A; question 7).
  it('keeps Add out of the pending state while a project is removed (§18.5)', async () => {
    fake.on('GET /api/v1/projects', {
      data: { items: [project('AA'), project('BB')], nextCursor: null },
    });
    const answer = Promise.withResolvers<unknown>();
    fake.client.PATCH.mockImplementationOnce(() => answer.promise as never);
    renderAnnouncer();
    renderInApp(<OrganizationProjects organization={ORGANIZATION} />);
    const add = await screen.findByRole('button', { name: 'Add project' });

    const removed = screen.getByRole('button', { name: 'Remove Project AA' });
    await userEvent.click(removed);

    const other = screen.getByRole('button', { name: 'Remove Project DD' });
    await waitFor(() => expect(other.getAttribute('aria-disabled')).toBe('true'));
    expect(other.hasAttribute('disabled')).toBe(false);
    expect(add.hasAttribute('data-pending')).toBe(false);
    expect(add.querySelector('[data-slot="button-spinner"]')).toBeNull();
    // Only the pressed Remove is pending, and it keeps the focus.
    expect(removed.getAttribute('aria-disabled')).toBe('true');
    expect(removed.hasAttribute('data-pending')).toBe(true);
    expect(document.activeElement).toBe(removed);
    expect(
      screen.getByRole('button', { name: 'Remove Project DD' }).hasAttribute('data-pending'),
    ).toBe(false);
    answer.resolve({ data: ORGANIZATION, response: new Response(null, { status: 200 }) });
    // Base UI keeps `aria-disabled="false"` on a control that can be unavailable.
    await waitFor(() => expect(other.getAttribute('aria-disabled')).toBe('false'));
    // The row leaves the list, so the removal is said, not a toast (§18.5).
    expect(announced()).toBe('Project AA removed');
  });

  it('says a project added, as the list shows it (§18.5)', async () => {
    fake.on('GET /api/v1/projects', {
      data: { items: [project('AA'), project('BB')], nextCursor: null },
    });
    fake.on('PATCH /api/v1/organizations/{organizationId}', { data: ORGANIZATION });
    renderAnnouncer();
    renderInApp(<OrganizationProjects organization={ORGANIZATION} />);

    await userEvent.click(await screen.findByRole('combobox'));
    await userEvent.click(await screen.findByRole('option', { name: /Project BB/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Add project' }));

    await waitFor(() => expect(announced()).toBe('Project BB added'));
    // The person goes on adding: the focus is back on the picker (open question 3).
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('combobox')));
  });

  // A failed addition shows under Add, linked to it, said once; Add keeps the focus (ADR 0030).
  it('shows a failed addition under Add', async () => {
    fake.on('GET /api/v1/projects', {
      data: { items: [project('AA'), project('BB')], nextCursor: null },
    });
    fake.on('PATCH /api/v1/organizations/{organizationId}', {
      status: 412,
      error: {
        type: 'about:blank',
        title: 'Precondition Failed',
        status: 412,
        code: 'request.precondition_failed',
      },
    });
    renderAnnouncer();
    renderInApp(<OrganizationProjects organization={ORGANIZATION} />);

    await userEvent.click(await screen.findByRole('combobox'));
    await userEvent.click(await screen.findByRole('option', { name: /Project BB/ }));
    const add = screen.getByRole('button', { name: 'Add project' });
    await userEvent.click(add);

    await waitFor(() => expect(add.getAttribute('aria-describedby')).not.toBeNull());
    const error = document.getElementById(add.getAttribute('aria-describedby')!)!;
    expect(error.textContent).not.toBe('');
    expect(announced()).toBe(error.textContent);
    expect(document.activeElement).toBe(add);
  });

  // At the limit a text stands in for the picker (§18 situation map, the focus edge cases of an
  // inline add).
  it('shows a text in place of the picker at the limit', () => {
    const projects = Array.from({ length: ORGANIZATION_MAX_PROJECTS }, (_, index) =>
      project(`P${index}`),
    );
    renderInApp(<OrganizationProjects organization={{ ...ORGANIZATION, projects }} />);

    expect(screen.getByText(/maximum number of projects \(100\)/)).toBeTruthy();
    expect(screen.queryByRole('combobox')).toBeNull();
  });
});
