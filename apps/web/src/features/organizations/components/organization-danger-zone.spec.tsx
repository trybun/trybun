// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Organization } from '@trybun/contracts/organizations';
import { Announcer } from '@trybun/ui/components/announcer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeApiClient } from '../../../../test/dom/fake-api-client.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { expectPending, renderAnnouncer } from '../../../../test/dom/pending.js';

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

describe('OrganizationDangerZone', () => {
  it('keeps the deletion pending until the page has changed, and says so (§18.5)', async () => {
    const answer = Promise.withResolvers<unknown>();
    fake.client.DELETE.mockImplementationOnce(() => answer.promise as never);
    const events = userEvent.setup();
    const { container } = renderInApp(
      <>
        <OrganizationDangerZone organization={ORGANIZATION} />
        <Announcer />
      </>,
    );

    await events.click(screen.getByRole('button', { name: 'Delete organization' }));
    const confirm = within(await screen.findByRole('alertdialog')).getByRole('button', {
      name: 'Delete organization',
    });
    await events.click(confirm);

    await waitFor(() => expect(confirm.getAttribute('aria-disabled')).toBe('true'));
    expect(document.activeElement).toBe(confirm);
    expect(confirm).toHaveProperty('textContent', 'Delete organization');
    expect(container.querySelector('[data-slot="announcer"]')?.textContent).toBe('Deleting…');
    answer.resolve({ data: undefined, response: new Response(null, { status: 204 }) });
    await waitFor(() => expect(push).toHaveBeenCalledTimes(1));
    // Until the next page is shown, the deleted organization cannot be deleted again.
    expect(confirm.getAttribute('aria-disabled')).toBe('true');
    await events.click(confirm);
    expect(fake.client.DELETE).toHaveBeenCalledTimes(1);
  });

  it('archives pending with the focus (§18.5)', async () => {
    const reply = fake.hold('PUT /api/v1/organizations/{organizationId}/archive');
    const events = userEvent.setup();
    renderInApp(
      <OrganizationDangerZone
        organization={{ ...ORGANIZATION, allowedActions: ['read', 'archive'] }}
      />,
    );
    renderAnnouncer();
    const archive = screen.getByRole('button', { name: 'Archive organization' });

    await events.click(archive);

    await expectPending(archive, 'Archive organization', 'Archiving…');
    reply({ data: { ...ORGANIZATION, state: 'archived' } });
    await waitFor(() => expect(archive.hasAttribute('data-pending')).toBe(false));
  });
});
