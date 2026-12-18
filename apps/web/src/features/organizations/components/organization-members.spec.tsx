// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Organization, OrganizationMember } from '@trybun/contracts/organizations';
import { toast, Toaster } from '@trybun/ui/components/toast';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeApiClient } from '../../../../test/dom/fake-api-client.js';
import { announced, expectPending, renderAnnouncer } from '../../../../test/dom/pending.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { findFocusedFormError } from '../../../../test/dom/form-error.js';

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
    // The other Remove takes no press, but keeps the focus (§18 situation map, A; question 7).
    const other = screen.getByRole('button', { name: 'Remove Bob' });
    expect(other.getAttribute('aria-disabled')).toBe('true');
    expect(other.hasAttribute('disabled')).toBe(false);
    expect(other.hasAttribute('data-pending')).toBe(false);
    reply({ data: undefined });
    // Base UI keeps `aria-disabled="false"` on a control that can be unavailable.
    await waitFor(() => expect(other.getAttribute('aria-disabled')).toBe('false'));
  });

  it.each([
    [
      'offers Undo, which adds the person again, when their e-mail address is known',
      'ada@acme.com',
    ],
    ['says the removal, without Undo, when their e-mail address is unknown', null],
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
    renderAnnouncer();
    renderInApp(
      <Toaster>
        <OrganizationMembers organization={ORGANIZATION} />
      </Toaster>,
    );

    await events.click(await screen.findByRole('button', { name: 'Remove Ada' }));

    if (email === null) {
      // Without Undo there is nothing to act on: the removal is said, not a toast (§18.5).
      await waitFor(() => expect(announced()).toBe('Ada removed from the organization'));
      expect(document.querySelector('[data-slot="toast"]')).toBeNull();
      return;
    }
    const title = await screen.findByText('Ada removed from the organization');
    expect(title.closest('[data-slot="toast"]')).not.toBeNull();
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

  // The new row shows in the list, and an existing member's row is there already: both are said,
  // not a toast (§18.5).
  it.each([
    [201, 'Ada added to the organization'],
    [200, 'Ada is already a member'],
  ])('says the answer to Add member (%i)', async (status, message) => {
    fake.on('GET /api/v1/organizations/{organizationId}/members', {
      data: { items: [], nextCursor: null },
    });
    fake.on('POST /api/v1/organizations/{organizationId}/members', {
      status,
      data: member('0199a3f0-0000-7000-8000-000000000001', 'Ada'),
    });
    const toasts = vi.spyOn(toast, 'add');
    const events = userEvent.setup();
    renderAnnouncer();
    renderInApp(<OrganizationMembers organization={ORGANIZATION} />);

    await events.type(
      await screen.findByRole('textbox', { name: 'E-mail address' }),
      'ada@acme.com',
    );
    await events.click(screen.getByRole('button', { name: 'Add member' }));

    await waitFor(() => expect(announced()).toBe(message));
    expect(toasts).not.toHaveBeenCalled();
    toasts.mockRestore();
    // The person goes on adding (open question 3 of the situation map).
    const field = screen.getByRole('textbox', { name: 'E-mail address' });
    await waitFor(() => expect(document.activeElement).toBe(field));
    expect((field as HTMLInputElement).value).toBe('');
  });

  // A person of another organization is moved after the confirmation, which gives the focus back
  // to the field of the form, which goes on; Cancel returns to Add member (§18 situation map).
  it('returns the focus to the field after a confirmed move', async () => {
    fake.on('GET /api/v1/organizations/{organizationId}/members', {
      data: { items: [], nextCursor: null },
    });
    fake.on('POST /api/v1/organizations/{organizationId}/members', (init) =>
      (init as { body: { move?: boolean } }).body.move === true
        ? { status: 200, data: member('0199a3f0-0000-7000-8000-000000000001', 'Ada') }
        : {
            status: 409,
            error: {
              type: 'about:blank',
              title: 'Conflict',
              status: 409,
              code: 'organization.member_of_other_organization',
            },
          },
    );
    const events = userEvent.setup();
    renderAnnouncer();
    renderInApp(<OrganizationMembers organization={ORGANIZATION} />);
    const field = await screen.findByRole('textbox', { name: 'E-mail address' });

    await events.type(field, 'ada@acme.com');
    await events.click(screen.getByRole('button', { name: 'Add member' }));
    const dialog = await screen.findByRole('alertdialog');
    await events.click(
      within(dialog)
        .getAllByRole('button')
        .find((button) => button.textContent !== 'Cancel')!,
    );

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(field));
  });

  // C10 of the situation map: a refused move stays in its confirmation, which says why.
  it('keeps a refused move in its confirmation, with the refusal inside', async () => {
    fake.on('GET /api/v1/organizations/{organizationId}/members', {
      data: { items: [], nextCursor: null },
    });
    fake.on('POST /api/v1/organizations/{organizationId}/members', (init) => ({
      status: (init as { body: { move?: boolean } }).body.move === true ? 500 : 409,
      error: {
        type: 'about:blank',
        title: 'x',
        status: 409,
        code:
          (init as { body: { move?: boolean } }).body.move === true
            ? 'server.internal_error'
            : 'organization.member_of_other_organization',
      },
    }));
    const toasts = vi.spyOn(toast, 'add');
    const events = userEvent.setup();
    renderAnnouncer();
    renderInApp(<OrganizationMembers organization={ORGANIZATION} />);
    const field = await screen.findByRole('textbox', { name: 'E-mail address' });

    await events.type(field, 'ada@acme.com');
    await events.click(screen.getByRole('button', { name: 'Add member' }));
    const dialog = await screen.findByRole('alertdialog');
    await events.click(within(dialog).getByRole('button', { name: 'Move member' }));

    expect((await findFocusedFormError(dialog)).textContent).toBe(
      'Something went wrong. Try again later.',
    );
    expect(toasts).not.toHaveBeenCalled();
    toasts.mockRestore();
  });
});
