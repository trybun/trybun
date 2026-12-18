// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Organization } from '@trybun/contracts/organizations';
import { Toaster } from '@trybun/ui/components/toast';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeApiClient } from '../../../../test/dom/fake-api-client.js';
import { renderInApp } from '../../../../test/dom/render.js';

// The Undo toast with the real toaster of `@trybun/ui`, on a B1 removal – a domain of an
// organization –, where Undo stays (ADR 0028, ADR 0029: the choices that save on selection have
// none). The toaster's other states are tested in the stories of the toast.
const api = vi.hoisted((): { current: unknown } => ({ current: undefined }));
vi.mock('../../../lib/api-client/browser-api-client.js', () => ({
  get browserApiClient() {
    return api.current;
  },
}));

// The toaster places its toasts by the width (jsdom has no `matchMedia`): a desktop.
vi.stubGlobal('matchMedia', (query: string) => ({
  matches: true,
  media: query,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
}));

const { OrganizationDomains } = await import('./organization-domains.js');

const fake = createFakeApiClient();
api.current = fake.client;

const ORGANIZATION: Organization = {
  id: '0199a3f0-0000-7000-8000-000000000020',
  name: 'Acme',
  state: 'active',
  domains: ['acme.com', 'acme.org', 'acme.net'],
  memberCount: 0,
  version: 1,
  createdAt: '2026-10-27T09:00:00.000Z',
  updatedAt: '2026-10-27T09:00:00.000Z',
  allowedActions: ['read', 'update'],
  projects: [],
  hasTickets: false,
};

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  fake.reset();
});

/** The domains of an organization with the real toaster; each PATCH answers its body. */
function renderWithToaster() {
  fake.on('PATCH /api/v1/organizations/{organizationId}', (init) => {
    const { domains } = (init as { body: { domains: string[] } }).body;
    const version = fake.callsTo('PATCH /api/v1/organizations/{organizationId}').length + 1;
    return { data: { ...ORGANIZATION, domains, version } };
  });
  renderInApp(
    <Toaster>
      <OrganizationDomains organization={ORGANIZATION} />
    </Toaster>,
  );
}

function patches() {
  return fake.callsTo('PATCH /api/v1/organizations/{organizationId}');
}

describe('the Undo toast', () => {
  it('closes at once when Undo is pressed and sends one restore on a double click', async () => {
    const user = userEvent.setup();
    renderWithToaster();

    await user.click(screen.getByRole('button', { name: 'Remove acme.com' }));
    const toast = (await screen.findByText('acme.com removed')).closest<HTMLElement>(
      '[data-slot="toast"]',
    );
    expect(toast).not.toBeNull();

    await user.dblClick(within(toast!).getByRole('button', { name: 'Undo' }));

    // The toast closes at once: jsdom runs no exit motion, so it stays in its closing state, with
    // its action disabled until it leaves.
    await waitFor(() => expect(toast!.hasAttribute('data-ending-style')).toBe(true));
    expect(within(toast!).getByRole<HTMLButtonElement>('button', { name: 'Undo' }).disabled).toBe(
      true,
    );
    await waitFor(() => expect(patches()).toHaveLength(2));
    await user.click(within(toast!).getByRole('button', { name: 'Undo' }));
    // The removal and one Undo – the presses after the first repeat nothing.
    expect(patches()).toHaveLength(2);
    expect(patches()[1]?.init).toMatchObject({
      headers: { 'If-Match': 'W/"2"' },
      body: { domains: ['acme.org', 'acme.net', 'acme.com'] },
    });
  });

  it('stays until the person acts, never on a timer (ADR 0025)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
    renderWithToaster();

    await user.click(screen.getByRole('button', { name: 'Remove acme.com' }));
    const toast = (await screen.findByText('acme.com removed')).closest<HTMLElement>(
      '[data-slot="toast"]',
    )!;

    // Well past the 5 s of a toast without an action.
    await vi.advanceTimersByTimeAsync(60_000);
    expect(toast.isConnected).toBe(true);
    expect(toast.hasAttribute('data-ending-style')).toBe(false);
    // The live region reads the text of the toast, never that it holds a button.
    expect(
      within(toast).getByText('The Undo button is in the notifications (from the keyboard: F6).'),
    ).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Notifications' })).toBeTruthy();
  });

  it('is replaced by the next undo toast: one at a time', async () => {
    const user = userEvent.setup();
    renderWithToaster();

    await user.click(screen.getByRole('button', { name: 'Remove acme.com' }));
    const first = (await screen.findByText('acme.com removed')).closest<HTMLElement>(
      '[data-slot="toast"]',
    )!;

    await user.click(await screen.findByRole('button', { name: 'Remove acme.net' }));
    const second = (await screen.findByText('acme.net removed')).closest<HTMLElement>(
      '[data-slot="toast"]',
    )!;

    await waitFor(() => expect(first.hasAttribute('data-ending-style')).toBe(true));
    expect(second.hasAttribute('data-ending-style')).toBe(false);
  });
});
