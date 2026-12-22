// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Organization } from '@trybun/contracts/organizations';
import { Announcer } from '@trybun/ui/components/announcer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeApiClient } from '../../../../test/dom/fake-api-client.js';
import { renderInApp } from '../../../../test/dom/render.js';

const api = vi.hoisted((): { current: unknown } => ({ current: undefined }));
const push = vi.hoisted(() => vi.fn());
vi.mock('../../../lib/api-client/browser-api-client.js', () => ({
  get browserApiClient() {
    return api.current;
  },
}));
vi.mock('next/navigation.js', () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }),
}));

const { OrganizationDangerZone } = await import('./organization-danger-zone.js');

const fake = createFakeApiClient();
api.current = fake.client;

afterEach(() => {
  cleanup();
  fake.reset();
  push.mockReset();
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
  allowedActions: ['read', 'delete'],
  projects: [],
  hasTickets: false,
};

/** The danger zone as the page renders it, with the place of Unarchive in the banner. */
function renderZone(organization: Organization) {
  return renderInApp(
    <>
      <OrganizationDangerZone organization={organization} unarchiveButton={{ current: null }} />
      <Announcer />
    </>,
  );
}

describe('OrganizationDangerZone', () => {
  // B4 of the situation map: it removes what is inside, so its name is typed first (question 23 of
  // C7); pending until the page has changed (§18.5).
  it('deletes after the typed name, pending until the page has changed (§18.5)', async () => {
    const answer = Promise.withResolvers<unknown>();
    fake.client.DELETE.mockImplementationOnce(() => answer.promise as never);
    const events = userEvent.setup();
    const { container } = renderZone(ORGANIZATION);

    await events.click(screen.getByRole('button', { name: 'Delete organization' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Acme?' });
    const confirm = within(dialog).getByRole('button', { name: 'Delete organization' });
    expect(confirm.hasAttribute('disabled')).toBe(true);
    await events.type(
      within(dialog).getByRole('textbox', { name: 'Type Acme to confirm' }),
      'acme',
    );
    expect(confirm.hasAttribute('disabled')).toBe(true);
    await events.clear(within(dialog).getByRole('textbox', { name: 'Type Acme to confirm' }));
    await events.type(
      within(dialog).getByRole('textbox', { name: 'Type Acme to confirm' }),
      'Acme',
    );
    await events.click(confirm);

    await waitFor(() => expect(confirm.getAttribute('aria-disabled')).toBe('true'));
    expect(document.activeElement).toBe(confirm);
    await waitFor(() =>
      expect(container.querySelector('[data-slot="announcer"]')?.textContent).toBe('Deleting…'),
    );
    answer.resolve({ data: undefined, response: new Response(null, { status: 204 }) });
    await waitFor(() => expect(push).toHaveBeenCalledWith('/admin/organizations'));
    // The list says the deletion in a banner that takes the focus, not a toast (A6).
    expect(JSON.parse(sessionStorage.getItem('trybun.arrival')!)).toEqual({
      kind: 'banner',
      message: 'Organization Acme deleted',
      pathname: '/admin/organizations',
    });
    // Until the next page is shown, the deleted organization cannot be deleted again.
    expect(confirm.getAttribute('aria-disabled')).toBe('true');
  });

  // B2 of the situation map: archiving revokes the pending invitations for good, so it is confirmed
  // with that loss named,, and gives the focus to Unarchive in the banner (its `successFocus`).
  it('archives after a confirmation naming what it loses', async () => {
    const reply = fake.hold('PUT /api/v1/organizations/{organizationId}/archive');
    const events = userEvent.setup();
    const { container } = renderZone({ ...ORGANIZATION, allowedActions: ['read', 'archive'] });

    await events.click(screen.getByRole('button', { name: 'Archive organization' }));
    expect(fake.callsTo('PUT /api/v1/organizations/{organizationId}/archive')).toHaveLength(0);
    const dialog = await screen.findByRole('alertdialog', { name: 'Archive Acme?' });
    expect(dialog.textContent).toContain('pending invitations are revoked');
    const confirm = within(dialog).getByRole('button', { name: 'Archive organization' });
    await events.click(confirm);

    await waitFor(() => expect(confirm.getAttribute('aria-disabled')).toBe('true'));
    await waitFor(() =>
      expect(container.querySelector('[data-slot="announcer"]')?.textContent).toBe('Archiving…'),
    );
    reply({ data: { ...ORGANIZATION, state: 'archived' } });
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });
});
