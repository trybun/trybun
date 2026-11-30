// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Organization } from '@trybun/contracts/organizations';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeApiClient } from '../../../../test/dom/fake-api-client.js';
import { renderInApp } from '../../../../test/dom/render.js';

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
});
