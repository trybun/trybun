// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { ORGANIZATION_MAX_DOMAINS, type Organization } from '@trybun/contracts/organizations';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../../lib/errors/api-error.js';
import { createFakeApiClient } from '../../../../test/dom/fake-api-client.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { announced, announcedInTheEnd, renderAnnouncer } from '../../../../test/dom/pending.js';

const api = vi.hoisted((): { current: unknown } => ({ current: undefined }));
vi.mock('../../../lib/api-client/browser-api-client.js', () => ({
  get browserApiClient() {
    return api.current;
  },
}));
// The toasts are recorded; an undo toast with its `onUndo`. The toaster itself is tested in the
// stories of the toast; `announceChange` says its text, as the real one does.
const toasts = vi.hoisted(() => ({
  add: vi.fn(),
  undo: vi.fn<(options: { title: string; onUndo: () => void }) => void>(),
}));
vi.mock('@trybun/ui/components/toast', async () => {
  const { announce } = await import('@trybun/ui/lib/announce');
  return {
    toast: { add: toasts.add },
    undoToast: toasts.undo,
    announceChange: (message: string) => announce(message),
  };
});

const { OrganizationDomains } = await import('./organization-domains.js');

const fake = createFakeApiClient();
api.current = fake.client;

afterEach(() => {
  cleanup();
  fake.reset();
  toasts.add.mockClear();
  toasts.undo.mockClear();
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

const answered = (organization: Organization) => ({
  data: organization,
  response: new Response(null, { status: 200 }),
});

/** The body and the version of the n-th PATCH of the organization. */
function patch(index: number) {
  const [, init] = fake.client.PATCH.mock.calls[index] as unknown as [
    string,
    { body: { domains: string[] }; headers: Record<string, string> },
  ];
  return { domains: init.body.domains, ifMatch: init.headers['If-Match'] };
}

describe('OrganizationDomains', () => {
  // The other actions take no press while a change runs, but keep the focus (§18 situation map,
  // A; question 7): the next row's Remove takes the focus when a row leaves.
  it('keeps the other actions focusable while a domain is removed', async () => {
    const answer = Promise.withResolvers<unknown>();
    fake.client.PATCH.mockImplementationOnce(() => answer.promise as never);
    renderAnnouncer();
    renderInApp(<OrganizationDomains organization={ORGANIZATION} />);
    const add = screen.getByRole('button', { name: 'Add domain' });

    const removed = screen.getByRole('button', { name: 'Remove acme.com' });
    await userEvent.click(removed);

    const other = screen.getByRole('button', { name: 'Remove acme.org' });
    await waitFor(() => expect(other.getAttribute('aria-disabled')).toBe('true'));
    for (const button of [removed, other, add]) {
      expect(button.hasAttribute('disabled')).toBe(false);
    }
    expect(add.getAttribute('aria-disabled')).toBe('true');
    // Only the pressed Remove is pending, and it keeps the focus.
    expect(removed.hasAttribute('data-pending')).toBe(true);
    expect(document.activeElement).toBe(removed);
    expect(other.hasAttribute('data-pending')).toBe(false);
    expect(add.hasAttribute('data-pending')).toBe(false);
    // A press of an unavailable action does nothing.
    other.focus();
    await userEvent.keyboard('{Enter}');
    expect(fake.client.PATCH).toHaveBeenCalledOnce();

    answer.resolve(answered({ ...ORGANIZATION, domains: ['acme.org'], version: 2 }));
    // Base UI keeps `aria-disabled="false"` on a control that can be unavailable.
    await waitFor(() => expect(other.getAttribute('aria-disabled')).toBe('false'));
  });

  // B1 of the situation map (ADR 0028): Undo instead of a confirmation; the title of its toast
  // says the removal, and Undo adds the domain back with the version the removal returned.
  it('removes a domain with Undo, which restores it', async () => {
    fake.client.PATCH.mockResolvedValueOnce(
      answered({ ...ORGANIZATION, domains: ['acme.org'], version: 2 }),
    ).mockResolvedValueOnce(answered({ ...ORGANIZATION, version: 3 }));
    renderAnnouncer();
    renderInApp(<OrganizationDomains organization={ORGANIZATION} />);

    await userEvent.click(screen.getByRole('button', { name: 'Remove acme.com' }));

    await waitFor(() => expect(toasts.undo).toHaveBeenCalledOnce());
    const [{ title, onUndo }] = toasts.undo.mock.calls[0]!;
    expect(title).toBe('acme.com removed');
    expect(patch(0)).toEqual({ domains: ['acme.org'], ifMatch: 'W/"1"' });
    // The removal is said by the toast's title, not by the announcer (§18 situation map, A).
    expect(await announcedInTheEnd()).not.toContain('removed');

    onUndo();
    await waitFor(() => expect(announced()).toBe('acme.com restored'));
    expect(patch(1)).toEqual({ domains: ['acme.org', 'acme.com'], ifMatch: 'W/"2"' });
    expect(toasts.add).not.toHaveBeenCalled();
  });

  // A failed removal shows its error under its row, linked to Remove, which keeps the focus; the
  // next press clears it (ADR 0030).
  it('shows a failed removal at its row', async () => {
    fake.client.PATCH.mockRejectedValueOnce(new ApiError(412, 'request.precondition_failed'));
    renderAnnouncer();
    renderInApp(<OrganizationDomains organization={ORGANIZATION} />);
    const remove = screen.getByRole('button', { name: 'Remove acme.com' });

    await userEvent.click(remove);

    await waitFor(() => expect(remove.getAttribute('aria-describedby')).not.toBeNull());
    const error = document.getElementById(remove.getAttribute('aria-describedby')!)!;
    expect(error.textContent).not.toBe('');
    expect(error.closest('li')).toBe(remove.closest('li'));
    await waitFor(() => expect(announced()).toBe(error.textContent));
    expect(document.activeElement).toBe(remove);
    expect(toasts.add).not.toHaveBeenCalled();
    expect(toasts.undo).not.toHaveBeenCalled();

    fake.client.PATCH.mockImplementationOnce(() => new Promise(() => undefined) as never);
    await userEvent.click(remove);
    expect(remove.hasAttribute('aria-describedby')).toBe(false);
  });

  it('shows Add pending, and every Remove unavailable, while a domain is added', async () => {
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
        screen.getByRole('button', { name: `Remove ${domain}` }).getAttribute('aria-disabled'),
      ).toBe('true');
    }
    answer.resolve(answered({ ...ORGANIZATION, domains: [...ORGANIZATION.domains, 'acme.net'] }));
    await waitFor(() => expect(add.hasAttribute('data-pending')).toBe(false));
    // The new row shows in the list, so the addition is said, not a toast.
    await waitFor(() => expect(announced()).toBe('acme.net added'));
  });

  // Open question 3 of the situation map: the person goes on adding.
  it('keeps the focus in the field after an addition', async () => {
    fake.client.PATCH.mockResolvedValueOnce(
      answered({ ...ORGANIZATION, domains: [...ORGANIZATION.domains, 'acme.net'] }),
    );
    renderAnnouncer();
    renderInApp(<OrganizationDomains organization={ORGANIZATION} />);
    const field = screen.getByRole('textbox', { name: 'Domain' });

    await userEvent.type(field, 'acme.net');
    await userEvent.click(screen.getByRole('button', { name: 'Add domain' }));

    await waitFor(() => expect(announced()).toBe('acme.net added'));
    expect(document.activeElement).toBe(field);
    expect((field as HTMLInputElement).value).toBe('');
  });

  // At the limit a text takes the form's place, and the addition that reached it gives it the
  // focus (§18 situation map, the focus edge cases of an inline add).
  it('replaces the form by a text at the limit, which takes the focus', async () => {
    const domains = Array.from(
      { length: ORGANIZATION_MAX_DOMAINS - 1 },
      (_, index) => `acme${index}.com`,
    );
    const organization = { ...ORGANIZATION, domains };
    fake.client.PATCH.mockResolvedValueOnce(
      answered({ ...organization, domains: [...domains, 'last.com'], version: 2 }),
    );
    renderAnnouncer();
    const view = renderInApp(<OrganizationDomains organization={organization} />);

    await userEvent.type(screen.getByRole('textbox', { name: 'Domain' }), 'last.com');
    await userEvent.click(screen.getByRole('button', { name: 'Add domain' }));
    await waitFor(() => expect(announced()).toBe('last.com added'));
    // The page reads the organization again; its new set arrives as a prop.
    view.rerenderInApp(
      <OrganizationDomains
        organization={{ ...organization, domains: [...domains, 'last.com'], version: 2 }}
      />,
    );

    const text = await screen.findByText(/maximum number of domains \(50\)/);
    expect(screen.queryByRole('textbox', { name: 'Domain' })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(text));
  });
});
