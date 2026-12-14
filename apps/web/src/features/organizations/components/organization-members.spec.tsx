// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Organization, OrganizationMember } from '@trybun/contracts/organizations';
import { toast, Toaster } from '@trybun/ui/components/toast';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeApiClient } from '../../../../test/dom/fake-api-client.js';
import { expectPending, renderAnnouncer } from '../../../../test/dom/pending.js';
import { renderInApp } from '../../../../test/dom/render.js';

const api = vi.hoisted((): { current: unknown } => ({ current: undefined }));
vi.mock('../../../lib/api-client/browser-api-client.js', () => ({
  get browserApiClient() {
    return api.current;
  },
}));

// The toaster reads the breakpoint of its stack; jsdom has no `matchMedia`.
vi.stubGlobal('matchMedia', (query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
}));

const { OrganizationMembers } = await import('./organization-members.js');

const fake = createFakeApiClient();
api.current = fake.client;

afterEach(() => {
  cleanup();
  fake.reset();
  toast.close();
});

const ORGANIZATION: Organization = {
  id: '0199a3f0-0000-7000-8000-000000000020',
  name: 'Acme',
  state: 'active',
  domains: [],
  memberCount: 2,
  version: 1,
  createdAt: '2026-10-27T09:00:00.000Z',
  updatedAt: '2026-10-27T09:00:00.000Z',
  allowedActions: ['read', 'manage_members'],
  projects: [],
  hasTickets: false,
};

const member = (id: string, displayName: string): OrganizationMember => ({
  user: { id, displayName, email: `${displayName.toLowerCase()}@acme.com`, state: 'active' },
  createdAt: '2026-10-27T09:00:00.000Z',
});

describe('OrganizationMembers', () => {
  it('keeps only the pressed Remove pending, with the focus (§18.5)', async () => {
    fake.on('GET /api/v1/organizations/{organizationId}/members', {
      data: {
        items: [
          member('0199a3f0-0000-7000-8000-000000000001', 'Ada'),
          member('0199a3f0-0000-7000-8000-000000000002', 'Bob'),
        ],
        nextCursor: null,
      },
    });
    const reply = fake.hold('DELETE /api/v1/organizations/{organizationId}/members/{userId}');
    const events = userEvent.setup();
    renderInApp(<OrganizationMembers organization={ORGANIZATION} />);
    renderAnnouncer();
    const removed = await screen.findByRole('button', { name: 'Remove Ada' });

    await events.click(removed);

    await expectPending(removed, 'Remove', 'Removing…');
    const other = screen.getByRole('button', { name: 'Remove Bob' });
    expect(other.hasAttribute('disabled')).toBe(true);
    expect(other.hasAttribute('data-pending')).toBe(false);
    reply({ data: undefined });
    await waitFor(() => expect(other.hasAttribute('disabled')).toBe(false));
  });

  it.each([
    [
      'offers Undo, which adds the person again, when their e-mail address is known',
      'ada@acme.com',
    ],
    ['confirms without Undo when their e-mail address is unknown', null],
  ])('%s', async (_, email) => {
    fake.on('GET /api/v1/organizations/{organizationId}/members', {
      data: {
        items: [
          {
            ...member('0199a3f0-0000-7000-8000-000000000001', 'Ada'),
            user: { ...member('0199a3f0-0000-7000-8000-000000000001', 'Ada').user, email },
          },
        ],
        nextCursor: null,
      },
    });
    fake.on('DELETE /api/v1/organizations/{organizationId}/members/{userId}', { data: undefined });
    fake.on('POST /api/v1/organizations/{organizationId}/members', { data: undefined });
    const events = userEvent.setup();
    renderInApp(
      <Toaster>
        <OrganizationMembers organization={ORGANIZATION} />
      </Toaster>,
    );

    await events.click(await screen.findByRole('button', { name: 'Remove Ada' }));
    const title = await screen.findByText('Ada removed from the organization');
    const toastElement = title.closest<HTMLElement>('[data-slot="toast"]')!;

    if (email === null) {
      expect(toastElement.querySelector('[data-slot="toast-action"]')).toBeNull();
      return;
    }
    await events.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() =>
      expect(fake.callsTo('POST /api/v1/organizations/{organizationId}/members')).toHaveLength(1),
    );
    expect(
      fake.callsTo('POST /api/v1/organizations/{organizationId}/members')[0]?.init,
    ).toMatchObject({
      body: { email },
    });
  });
});
