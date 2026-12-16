// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Organization } from '@trybun/contracts/organizations';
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

const { OrganizationDomains } = await import('./organization-domains.js');

const fake = createFakeApiClient();
api.current = fake.client;

afterEach(() => {
  cleanup();
  fake.reset();
});

const ORGANIZATION: Organization = {
  id: '0199a3f0-0000-7000-8000-000000000020',
  name: 'Acme',
  state: 'active',
  domains: ['acme.com', 'acme.org'],
  memberCount: 0,
  version: 1,
  createdAt: '2026-10-27T09:00:00.000Z',
  updatedAt: '2026-10-27T09:00:00.000Z',
  allowedActions: ['read', 'update'],
  projects: [],
  hasTickets: false,
};

const ok = { data: ORGANIZATION, response: new Response(null, { status: 200 }) };

describe('OrganizationDomains', () => {
  it('keeps Add out of the pending state while a domain is removed (§18.5)', async () => {
    const answer = Promise.withResolvers<unknown>();
    fake.client.PATCH.mockImplementationOnce(() => answer.promise as never);
    renderAnnouncer();
    renderInApp(<OrganizationDomains organization={ORGANIZATION} />);
    const add = screen.getByRole('button', { name: 'Add domain' });

    const removed = screen.getByRole('button', { name: 'Remove acme.com' });
    await userEvent.click(removed);

    const other = screen.getByRole('button', { name: 'Remove acme.org' });
    await waitFor(() => expect(other.hasAttribute('disabled')).toBe(true));
    // Only the pressed Remove is pending, and it keeps the focus.
    expect(removed.getAttribute('aria-disabled')).toBe('true');
    expect(removed.hasAttribute('data-pending')).toBe(true);
    expect(document.activeElement).toBe(removed);
    expect(other.hasAttribute('data-pending')).toBe(false);
    expect(add.hasAttribute('data-pending')).toBe(false);
    expect(add.querySelector('[data-slot="button-spinner"]')).toBeNull();
    answer.resolve(ok);
    await waitFor(() => expect(other.hasAttribute('disabled')).toBe(false));
    // The row leaves the list, so the removal is said, not a toast (§18.5).
    expect(announced()).toBe('acme.com removed');
  });

  it('shows Add pending, and every Remove disabled, while a domain is added (§18.5)', async () => {
    const answer = Promise.withResolvers<unknown>();
    fake.client.PATCH.mockImplementationOnce(() => answer.promise as never);
    renderAnnouncer();
    renderInApp(<OrganizationDomains organization={ORGANIZATION} />);
    const add = screen.getByRole('button', { name: 'Add domain' });

    await userEvent.type(screen.getByRole('textbox', { name: 'Domain' }), 'acme.net');
    await userEvent.click(add);

    await waitFor(() => expect(add.hasAttribute('data-pending')).toBe(true));
    for (const domain of ORGANIZATION.domains) {
      expect(
        screen.getByRole('button', { name: `Remove ${domain}` }).hasAttribute('disabled'),
      ).toBe(true);
    }
    answer.resolve(ok);
    await waitFor(() => expect(add.hasAttribute('data-pending')).toBe(false));
    // The new row shows in the list, so the addition is said, not a toast (§18.5).
    expect(announced()).toBe('acme.net added');
  });
});
