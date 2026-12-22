// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { User, UserAction } from '@trybun/contracts/users';
import { Announcer } from '@trybun/ui/components/announcer';
import { toast } from '@trybun/ui/components/toast';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';
import { createFakeApiClient, laterPagesFail } from '../../../../test/dom/fake-api-client.js';
import {
  BROWSER_QUERY_CLIENT_CONFIG,
  QUERY_CLIENT_CONFIG,
} from '../../../lib/query-client/query-client-config.js';
import { rateLimitedResult } from '../../../../test/factories/rate-limited.factory.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { findSavedMessage, querySavedMessage } from '../../../../test/dom/saved-message.js';
import { TestIntlProvider } from '../../../../test/dom/intl.js';
import { findFocusedFormError } from '../../../../test/dom/form-error.js';
import { loadMoreItems } from '../../../../test/query-state.js';
import {
  announced,
  announcedInTheEnd,
  findPendingShowMore,
  findShowMoreAtRest,
  renderAnnouncer,
} from '../../../../test/dom/pending.js';
import { ACCOUNTS_HEADING_ID } from '../search-params.js';

const api = vi.hoisted((): { current: unknown } => ({ current: undefined }));
const replace = vi.hoisted(() => vi.fn());
const changeLanguage = vi.hoisted(() => vi.fn());
const changeTimeZone = vi.hoisted(() => vi.fn());

vi.mock('../../../lib/api-client/browser-api-client.js', () => ({
  get browserApiClient() {
    return api.current;
  },
}));
vi.mock('next/navigation.js', () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  usePathname: () => '/admin/accounts',
  useSearchParams: () => new URLSearchParams('kind=team'),
}));
vi.mock('../../../lib/i18n/change-language.js', () => ({ changeLanguage }));
vi.mock('../../../lib/i18n/change-time-zone.js', () => ({ changeTimeZone }));

const { AccountActions } = await import('./account-actions.js');
const { AccountList } = await import('./account-list.js');
const { AccountSettingsForm } = await import('./account-settings-form.js');

const fake = createFakeApiClient();
api.current = fake.client;

const USER_ID = '0199a3f0-0000-7000-8000-000000000001';

function user(overrides: Partial<User> = {}): User {
  return {
    id: USER_ID,
    displayName: 'Anna Kowalska',
    email: 'anna@acme.com',
    kind: 'end_user',
    state: 'active',
    isAdmin: false,
    githubLogin: null,
    createdAt: '2026-10-27T09:00:00.000Z',
    pendingInvitationCount: 0,
    allowedActions: [],
    ...overrides,
  };
}

let toasts: MockInstance<typeof toast.add>;
beforeEach(() => {
  fake.reset();
  replace.mockClear();
  changeLanguage.mockClear();
  changeTimeZone.mockClear();
  toasts = vi.spyOn(toast, 'add');
});
afterEach(() => {
  cleanup();
  toasts.mockRestore();
});

describe('AccountActions', () => {
  it('renders nothing for an account without allowed actions', () => {
    const { container } = renderInApp(<AccountActions user={user()} name="Anna" />);

    expect(container.innerHTML).toBe('');
  });

  async function open(actions: UserAction[]) {
    const events = userEvent.setup();
    renderInApp(<AccountActions user={user({ allowedActions: actions })} name="Anna" />);
    await events.click(screen.getByRole('button', { name: /Anna/ }));
    return events;
  }

  it('offers only the allowed actions', async () => {
    await open(['reactivate', 'grant_admin']);

    expect(await screen.findByRole('menuitem', { name: 'Reactivate' })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: 'Grant Administrator role' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'Deactivate' })).toBeNull();
  });

  it('reactivates at once, without a confirmation', async () => {
    fake.on('POST /api/v1/users/{userId}/reactivation', { status: 200, data: {} });
    renderAnnouncer();
    const events = await open(['reactivate']);

    await events.click(await screen.findByRole('menuitem', { name: 'Reactivate' }));

    await waitFor(() =>
      expect(fake.callsTo('POST /api/v1/users/{userId}/reactivation')).toHaveLength(1),
    );
    // The state of the row shows the change, so it is said, not a toast (§18.5).
    await waitFor(() => expect(announced()).toBe('Anna is reactivated.'));
    expect(toasts).not.toHaveBeenCalled();
  });

  it('grants the Administrator role at once', async () => {
    fake.on('PUT /api/v1/users/{userId}/administrator-role', { status: 200, data: {} });
    renderAnnouncer();
    const events = await open(['grant_admin']);

    await events.click(await screen.findByRole('menuitem', { name: 'Grant Administrator role' }));

    await waitFor(() =>
      expect(fake.callsTo('PUT /api/v1/users/{userId}/administrator-role')).toHaveLength(1),
    );
    await waitFor(() => expect(announced()).toBe('Anna is an Administrator now.'));
  });

  it('deactivates only after the confirmation with its effects', async () => {
    fake.on('POST /api/v1/users/{userId}/deactivation', { status: 200, data: {} });
    const events = await open(['deactivate']);

    await events.click(await screen.findByRole('menuitem', { name: 'Deactivate' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(fake.callsTo('POST /api/v1/users/{userId}/deactivation')).toHaveLength(0);
    await events.click(
      within(dialog)
        .getAllByRole('button')
        .find((b) => /Deactivate/.test(b.textContent))!,
    );

    await waitFor(() =>
      expect(fake.callsTo('POST /api/v1/users/{userId}/deactivation')).toHaveLength(1),
    );
  });

  it.each([
    {
      action: 'deactivate',
      item: 'Deactivate',
      confirm: 'Deactivate account',
      method: 'POST',
      message: 'Deactivating…',
      done: 'Anna is deactivated.',
    },
  ] as const)(
    'keeps $confirm with the focus while it is sent, and says so (§18.5)',
    async ({ action, item, confirm, method, message, done }) => {
      const answer = Promise.withResolvers<unknown>();
      fake.client[method].mockImplementationOnce(() => answer.promise as never);
      const events = userEvent.setup();
      const { container } = renderInApp(
        <>
          <AccountActions user={user({ allowedActions: [action] })} name="Anna" />
          <Announcer />
        </>,
      );
      await events.click(screen.getByRole('button', { name: /Anna/ }));
      await events.click(await screen.findByRole('menuitem', { name: item }));
      const button = within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: confirm,
      });

      await events.click(button);

      await waitFor(() => expect(button.getAttribute('aria-disabled')).toBe('true'));
      expect(document.activeElement).toBe(button);
      expect(button).toHaveProperty('textContent', confirm);
      await waitFor(() =>
        expect(container.querySelector('[data-slot="announcer"]')?.textContent).toBe(message),
      );
      answer.resolve({ data: {}, response: new Response(null, { status: 200 }) });
      await waitFor(() => expect(announced()).toBe(done));
      expect(toasts).not.toHaveBeenCalled();
    },
  );

  it.each([
    { action: 'reactivate', item: 'Reactivate', method: 'POST', message: 'Reactivating…' },
    {
      action: 'grant_admin',
      item: 'Grant Administrator role',
      method: 'PUT',
      message: 'Granting the role…',
    },
    {
      action: 'revoke_admin',
      item: 'Revoke Administrator role',
      method: 'DELETE',
      message: 'Revoking the role…',
    },
  ] as const)(
    'keeps the focus on the menu button while $item is sent, and says so (§18.5)',
    async ({ action, item, method, message }) => {
      const answer = Promise.withResolvers<unknown>();
      fake.client[method].mockImplementationOnce(() => answer.promise as never);
      const events = userEvent.setup();
      const { container } = renderInApp(
        <>
          <AccountActions user={user({ allowedActions: [action] })} name="Anna" />
          <Announcer />
        </>,
      );
      const trigger = screen.getByRole('button', { name: 'Actions for Anna' });
      await events.click(trigger);
      await events.click(await screen.findByRole('menuitem', { name: item }));

      await waitFor(() => expect(trigger.getAttribute('aria-disabled')).toBe('true'));
      await waitFor(() => expect(document.activeElement).toBe(trigger));
      expect(trigger.hasAttribute('disabled')).toBe(false);
      expect(trigger.querySelector('[data-slot="button-spinner"]')).not.toBeNull();
      await waitFor(() =>
        expect(container.querySelector('[data-slot="announcer"]')?.textContent).toBe(message),
      );
      // The menu does not open again while the change is sent.
      await events.click(trigger);
      await events.keyboard('{Enter}');
      expect(screen.queryByRole('menu')).toBeNull();
      answer.resolve({ data: {}, response: new Response(null, { status: 200 }) });
      // Base UI keeps `aria-disabled="false"` on a control that can be unavailable.
      await waitFor(() => expect(trigger.getAttribute('aria-disabled')).toBe('false'));
    },
  );

  // B1 of the situation map (ADR 0028): granting the role restores everything, so revoking it
  // takes effect at once with Undo; the title of the Undo toast says the change.
  it('revokes the Administrator role at once, with Undo, which restores it', async () => {
    fake.on('DELETE /api/v1/users/{userId}/administrator-role', { status: 200, data: {} });
    fake.on('PUT /api/v1/users/{userId}/administrator-role', { status: 200, data: {} });
    renderAnnouncer();
    const events = await open(['revoke_admin']);

    await events.click(await screen.findByRole('menuitem', { name: 'Revoke Administrator role' }));

    expect(screen.queryByRole('alertdialog')).toBeNull();
    await waitFor(() =>
      expect(toasts).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Anna is no longer an Administrator.',
          data: { undo: true },
        }),
      ),
    );
    const undo = toasts.mock.calls[0]![0].actionProps as { onClick: () => void };
    undo.onClick();
    await waitFor(() =>
      expect(fake.callsTo('PUT /api/v1/users/{userId}/administrator-role')).toHaveLength(1),
    );
    await waitFor(() => expect(announced()).toBe('Administrator role of Anna restored.'));
  });

  // C10 of the situation map: a refused confirmation stays open with the error inside, focused.
  it('keeps the deactivation open with its refusal inside, to try again', async () => {
    fake.on('POST /api/v1/users/{userId}/deactivation', {
      status: 409,
      error: { type: 'about:blank', title: 'x', status: 409, code: 'user.last_administrator' },
    });
    const events = await open(['deactivate']);

    await events.click(await screen.findByRole('menuitem', { name: 'Deactivate' }));
    const dialog = await screen.findByRole('alertdialog');
    await events.click(within(dialog).getByRole('button', { name: 'Deactivate account' }));

    const error = await findFocusedFormError(dialog);
    expect(error.textContent).not.toBe('');
    expect(within(dialog).getByRole('button', { name: 'Deactivate account' })).toBeTruthy();
    expect(toasts).not.toHaveBeenCalled();
  });

  it('cancels a confirmation without a request', async () => {
    const events = await open(['deactivate']);

    await events.click(await screen.findByRole('menuitem', { name: 'Deactivate' }));
    const dialog = await screen.findByRole('alertdialog');
    await events.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(fake.calls).toHaveLength(0);
  });

  // A change made at the trigger fails there: the error under it, linked to it, said once; the
  // focus stays on the trigger, and no toast (ADR 0030).
  it('shows the refusal of the API at the trigger, e.g. the last Administrator', async () => {
    fake.on('DELETE /api/v1/users/{userId}/administrator-role', {
      status: 409,
      error: {
        type: 'about:blank',
        title: 'Conflict',
        status: 409,
        code: 'user.last_administrator',
      },
    });
    renderAnnouncer();
    const events = await open(['revoke_admin']);
    const trigger = screen.getByRole('button', { name: 'Actions for Anna' });

    await events.click(await screen.findByRole('menuitem', { name: 'Revoke Administrator role' }));

    await waitFor(() => expect(trigger.getAttribute('aria-describedby')).not.toBeNull());
    const error = document.getElementById(trigger.getAttribute('aria-describedby')!)!;
    expect(error.textContent).not.toBe('');
    await waitFor(() => expect(announced()).toBe(error.textContent));
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    expect(toasts).not.toHaveBeenCalled();
  });
});

describe('AccountList', () => {
  const page = (items: User[], nextCursor: string | null = null) => ({
    data: { items, nextCursor },
  });

  it('lists the accounts with their state and role badges', async () => {
    fake.on(
      'GET /api/v1/users',
      page([
        user({ isAdmin: true, kind: 'team' }),
        user({
          id: '0199a3f0-0000-7000-8000-000000000002',
          displayName: null,
          email: 'b@acme.com',
          state: 'deactivated',
        }),
      ]),
    );
    renderInApp(<AccountList />);

    expect((await screen.findAllByText('anna@acme.com')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Administrator').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Deactivated').length).toBeGreaterThan(0);
  });

  it('names an account alike on the phone and the desktop, with its address apart (#727)', async () => {
    fake.on(
      'GET /api/v1/users',
      page([
        user({ kind: 'team', displayName: null, githubLogin: 'anowak', email: 'anna@acme.com' }),
        user({
          id: '0199a3f0-0000-7000-8000-000000000002',
          displayName: null,
          email: null,
          state: 'anonymized',
        }),
      ]),
    );
    renderInApp(<AccountList />);

    const [cards, table] = [
      await screen.findByRole('list', { name: 'Accounts' }),
      screen.getByRole('table'),
    ];
    for (const layout of [cards, table]) {
      expect(within(layout).getByText('@anowak')).toBeDefined();
      expect(within(layout).getByText('anna@acme.com')).toBeDefined();
      expect(within(layout).getByText('Deleted user')).toBeDefined();
    }
  });

  it('asks once for the pending invitations of a page with accounts that have some (#357)', async () => {
    const withInvitations = '0199a3f0-0000-7000-8000-000000000003';
    fake.on(
      'GET /api/v1/users',
      page([
        user(),
        user({ id: '0199a3f0-0000-7000-8000-000000000002', state: 'invited', email: 'b@acme.com' }),
        user({ id: withInvitations, displayName: 'Cezary', pendingInvitationCount: 1 }),
      ]),
    );
    fake.on('GET /api/v1/invitations', { data: { items: [], nextCursor: null } });
    // The configuration of the application: the invitations the page of accounts brought along are
    // fresh, so the row does not read them again (#310).
    const client = new QueryClient({
      ...QUERY_CLIENT_CONFIG,
      defaultOptions: { queries: { ...QUERY_CLIENT_CONFIG.defaultOptions?.queries, retry: false } },
    });
    renderInApp(<AccountList />, { client });

    // The invited account without a pending invitation is offered Invite at once.
    expect((await screen.findAllByText('No working invitation link.')).length).toBeGreaterThan(0);
    // Count once every request has settled, so a later read by the row would be caught too.
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(fake.callsTo('GET /api/v1/invitations')).toHaveLength(1);
    // Keyed by every account of the page, so revoking the last invitation of one keeps the key.
    expect(fake.callsTo('GET /api/v1/invitations')[0]!.init).toMatchObject({
      params: {
        query: {
          userId: [USER_ID, '0199a3f0-0000-7000-8000-000000000002', withInvitations],
        },
      },
    });
  });

  it('marks the accounts for the focus after Show more, not the invitations inside an account (§18.5)', async () => {
    fake.on('GET /api/v1/users', page([user({ pendingInvitationCount: 1 })]));
    fake.on('GET /api/v1/invitations', {
      data: {
        items: [
          {
            id: '0199a3f0-0000-7000-8000-000000000020',
            user: { id: USER_ID, email: 'anna@acme.com', displayName: 'Anna Kowalska' },
            target: {
              type: 'project',
              project: { id: '0199a3f0-0000-7000-8000-000000000010', key: 'CP', name: 'Portal' },
              role: 'end_user',
              organization: null,
            },
            invitedBy: { id: '0199a3f0-0000-7000-8000-000000000011', displayName: 'Jan Nowak' },
            state: 'pending',
            expiresAt: '2026-11-05T09:00:00.000Z',
            createdAt: '2026-10-29T09:00:00.000Z',
            allowedActions: ['resend', 'revoke'],
          },
        ],
        nextCursor: null,
      },
    });
    renderInApp(<AccountList />);

    // The invitation is listed inside the account, in both layouts.
    expect((await screen.findAllByText(/Jan Nowak/)).length).toBeGreaterThan(0);
    expect(loadMoreItems(document.body.innerHTML)).toEqual([
      'span[row-title]',
      'th[table-row-header]',
    ]);
  });

  it('offers Clear filters when the search and the filters match nothing, which resets them all (#719 step 3c)', async () => {
    fake.on('GET /api/v1/users', page([]));
    const events = userEvent.setup();
    renderAnnouncer();
    renderInApp(
      <>
        <h2 id={ACCOUNTS_HEADING_ID}>Accounts</h2>
        <AccountList kind="team" />
      </>,
    );
    await events.type(screen.getByRole('searchbox', { name: 'Search' }), 'nobody');

    expect(
      await screen.findByRole('heading', { level: 3, name: 'No accounts match' }),
    ).toBeTruthy();
    // The search that found nothing is said through the announcer of the page (WCAG 4.1.3).
    await waitFor(() => expect(announced()).toBe('No accounts match'));
    await events.click(screen.getByRole('button', { name: 'Clear filters' }));

    expect(replace).toHaveBeenLastCalledWith('/admin/accounts');
    expect(screen.getByRole<HTMLInputElement>('searchbox', { name: 'Search' }).value).toBe('');
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2 }));
  });

  it('says the accounts are loading until a refused read settles, then shows its message (#427)', async () => {
    let refuse: (result: Awaited<ReturnType<typeof rateLimitedResult>>) => void = () => undefined;
    const callsBefore = fake.client.GET.mock.calls.length;
    fake.client.GET.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          refuse = resolve;
        }),
    );
    // The configuration of the application, so the refusal is shown without a retry.
    renderInApp(<AccountList />, { client: new QueryClient(BROWSER_QUERY_CLIENT_CONFIG) });

    // Never the empty table, which looks like "no accounts".
    expect(screen.getByText('Loading accounts…').getAttribute('role')).toBe('status');
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('list', { name: 'Accounts' })).toBeNull();

    refuse(await rateLimitedResult());
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Too many requests');
    // The notice with the wait, never only the generic message of the error code (#430).
    expect(alert.textContent).not.toContain('Too many requests. Wait a moment and try again.');
    expect(screen.queryByText('Loading accounts…')).toBeNull();
    // Read once: a refusal is not retried.
    expect(fake.client.GET.mock.calls.length - callsBefore).toBe(1);
  });

  it.each([
    ['en', 'Too many requests', 'Try again in 45 seconds.', 'Reload page', 'Try again'],
    [
      'pl',
      'Zbyt wiele żądań',
      'Spróbuj ponownie za 45 sekund.',
      'Odśwież stronę',
      'Spróbuj ponownie',
    ],
  ] as const)(
    'says in %s when to try again a refused read and offers Try again, never Reload page (#430, #719)',
    async (locale, title, wait, reload, retry) => {
      // The answer of the BFF with its `Retry-After: 45`.
      fake.client.GET.mockImplementationOnce(() => rateLimitedResult());
      renderInApp(<AccountList kind="team" />, { locale });

      const alert = await screen.findByRole('alert');
      // `h3` under the `h2` of the page, inside the `h1` of the Administrator panel.
      expect(within(alert).getByRole('heading', { level: 3 }).textContent).toBe(title);
      expect(alert.textContent).toContain(wait);
      // Reload page would drop the search typed into the filters; Try again reads the list again.
      expect(screen.queryByRole('link', { name: reload })).toBeNull();
      expect(screen.getByRole('button', { name: retry })).toBeTruthy();
      // Only the list is replaced: the filters stay usable.
      expect(screen.getByRole('searchbox')).toBeTruthy();
      expect(screen.queryByRole('table')).toBeNull();
    },
  );

  it('shows the error of a failed request', async () => {
    fake.on('GET /api/v1/users', { status: 500, error: {} });
    renderInApp(<AccountList />);

    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('loads the next page and searches by the typed text', async () => {
    fake.on('GET /api/v1/users', (init) => {
      const query = (init as { params: { query: { cursor?: string } } }).params.query;
      return query.cursor === undefined
        ? page([user()], 'next').valueOf()
        : page([
            user({
              id: '0199a3f0-0000-7000-8000-000000000003',
              displayName: 'Second',
              email: 's@acme.com',
            }),
          ]);
    });
    const events = userEvent.setup();
    renderInApp(<AccountList kind="end_user" state="active" />);

    await events.click(await screen.findByRole('button', { name: 'Show more' }));
    expect((await screen.findAllByText('s@acme.com')).length).toBeGreaterThan(0);

    await events.type(screen.getByRole('searchbox'), 'ann');
    await waitFor(() =>
      expect(
        fake
          .callsTo('GET /api/v1/users')
          .some((call) => JSON.stringify(call.init).includes('"query":"ann"')),
      ).toBe(true),
    );
  });

  it('starts Show more anew for another search, so a read of the old list ends in no status of the new one', async () => {
    const heldPage = new Promise<never>(() => undefined);
    fake.on('GET /api/v1/users', (init) => {
      const query = (init as { params: { query: { cursor?: string; query?: string } } }).params
        .query;
      if (query.cursor !== undefined) {
        return heldPage;
      }
      return page([user(query.query === undefined ? {} : { displayName: 'Anna Found' })], 'next');
    });
    const events = userEvent.setup();
    renderInApp(<AccountList kind="end_user" state="active" />);
    await events.click(await screen.findByRole('button', { name: 'Show more' }));
    await findPendingShowMore();

    await events.type(screen.getByRole('searchbox'), 'ann');

    expect((await screen.findAllByText('Anna Found')).length).toBeGreaterThan(0);
    await findShowMoreAtRest();
    expect(document.querySelector('[data-slot="load-more-status"]')?.textContent).toBe('');
  });

  it.each([
    ['kind', { kind: 'team' }],
    ['state', { state: 'deactivated' }],
  ] as const)('starts Show more anew for another %s, as for another search', async (_, filter) => {
    const heldPage = new Promise<never>(() => undefined);
    fake.on('GET /api/v1/users', (init) => {
      const query = (init as { params: { query: { cursor?: string; state?: string } } }).params
        .query;
      return query.cursor === undefined ? page([user()], 'next') : heldPage;
    });
    /** The list with a filter that changes while the list stays, as the URL changes it. */
    function Filtered() {
      const [isFiltered, setIsFiltered] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setIsFiltered(true)}>
            Filter
          </button>
          <AccountList kind="end_user" state="active" {...(isFiltered ? filter : {})} />
        </>
      );
    }
    const events = userEvent.setup();
    renderInApp(<Filtered />);
    await events.click(await screen.findByRole('button', { name: 'Show more' }));
    await findPendingShowMore();

    await events.click(screen.getByRole('button', { name: 'Filter' }));

    await screen.findByRole('button', { name: 'Show more' });
    expect(document.querySelector('[data-slot="load-more-status"]')?.textContent).toBe('');
  });

  describe('when Show more fails (#434)', () => {
    beforeEach(() => fake.on('GET /api/v1/users', laterPagesFail([user()])));
    // Back to the route table after a test that answers by its own implementation.
    afterEach(() => fake.client.GET.mockReset());

    it('keeps the loaded accounts and shows the error above Show more', async () => {
      const events = userEvent.setup();
      renderInApp(<AccountList />);

      await events.click(await screen.findByRole('button', { name: 'Show more' }));

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toBe('Something went wrong. Try again later.');
      // The rows already loaded stay, in both layouts.
      expect(within(screen.getByRole('list', { name: 'Accounts' })).getByText('anna@acme.com'));
      expect(within(screen.getByRole('table')).getByText('anna@acme.com'));
      expect(loadMoreItems(document.body.innerHTML)).toEqual([
        'span[row-title]',
        'th[table-row-header]',
      ]);
      // Next to the button, which tries the same page again.
      expect(alert.compareDocumentPosition(screen.getByRole('button', { name: 'Show more' }))).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });

    it('keeps the error while Show more reads the page again, and says a new failure again (ADR 0023)', async () => {
      let fail: (reply: unknown) => void = () => undefined;
      const events = userEvent.setup();
      renderAnnouncer();
      renderInApp(<AccountList />);
      await events.click(await screen.findByRole('button', { name: 'Show more' }));
      const alert = await screen.findByRole('alert');

      fake.client.GET.mockImplementationOnce(
        () => new Promise((resolve) => (fail = resolve)) as never,
      );
      await events.click(screen.getByRole('button', { name: 'Show more' }));
      await findPendingShowMore();
      expect(screen.getByRole('alert')).toBe(alert);
      expect(await announcedInTheEnd()).toBe('');

      fail({ error: {}, response: new Response(null, { status: 500 }) });
      await waitFor(() => expect(announced()).toBe('Something went wrong. Try again later.'));
      expect(screen.getByRole('alert')).toBe(alert);
      expect(within(screen.getByRole('table')).getByText('anna@acme.com'));
    });

    it('shows the wait of a refused later page without Reload page, which would drop the loaded pages', async () => {
      fake.client.GET.mockImplementation((path: string, init?: unknown) => {
        const cursor = (init as { params?: { query?: { cursor?: string } } }).params?.query?.cursor;
        return path === '/api/v1/users' && cursor !== undefined
          ? rateLimitedResult()
          : Promise.resolve({
              data: { items: [user()], nextCursor: 'next' },
              response: new Response(null),
            });
      });
      const events = userEvent.setup();
      renderInApp(<AccountList />, { client: new QueryClient(BROWSER_QUERY_CLIENT_CONFIG) });

      await events.click(await screen.findByRole('button', { name: 'Show more' }));

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toContain('Try again in 45 seconds.');
      expect(within(alert).queryByRole('link', { name: 'Reload page' })).toBeNull();
      expect(within(screen.getByRole('table')).getByText('anna@acme.com'));
      expect(alert.compareDocumentPosition(screen.getByRole('button', { name: 'Show more' }))).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });
  });

  it('changes the filters through the URL', async () => {
    fake.on('GET /api/v1/users', page([user()]));
    const events = userEvent.setup();
    renderInApp(<AccountList />);

    await events.click(screen.getByRole('combobox', { name: 'Kind' }));
    await events.click(await screen.findByRole('option', { name: 'Team' }));

    expect(replace).toHaveBeenCalledWith('/admin/accounts?kind=team');
  });
});

describe('AccountSettingsForm', () => {
  const me = (overrides = {}) => ({
    id: USER_ID,
    language: 'en',
    timeZone: null,
    ...overrides,
  });

  it('saves a new language and the device time zone, then switches both', async () => {
    fake.on('GET /api/v1/users/me', { data: me() });
    fake.on('PATCH /api/v1/users/me', (init) => ({ data: me((init as { body: object }).body) }));
    const events = userEvent.setup();
    const client = new QueryClient();
    const { rerender } = renderInApp(
      <>
        <AccountSettingsForm systemTimeZone="Europe/Warsaw" />
        <Announcer />
      </>,
      { client },
    );

    await events.click(screen.getByRole('combobox', { name: 'Language' }));
    await events.click(await screen.findByRole('option', { name: 'Polski' }));
    await events.click(await screen.findByRole('button', { name: /Use this device/ }));
    const save = screen.getByRole('button', { name: 'Save' });
    await events.click(save);

    await waitFor(() => expect(fake.callsTo('PATCH /api/v1/users/me')).toHaveLength(1));
    const body = (fake.callsTo('PATCH /api/v1/users/me')[0]!.init as { body: { language: string } })
      .body;
    expect(body.language).toBe('pl');
    await waitFor(() => expect(changeLanguage).toHaveBeenCalledWith('pl'));
    expect(changeTimeZone).toHaveBeenCalled();
    // "Saved" at Save, said once, with the focus left on Save (ADR 0027) – no toast.
    expect(await findSavedMessage()).toBeDefined();
    await waitFor(() => expect(announced()).toBe('Saved'));
    expect(document.activeElement).toBe(save);
    expect(toasts).not.toHaveBeenCalled();
    // The page switches to the new language: the message follows it, and is not said again.
    rerender(
      <TestIntlProvider locale="pl">
        <QueryClientProvider client={client}>
          <AccountSettingsForm systemTimeZone="Europe/Warsaw" />
          <Announcer />
        </QueryClientProvider>
      </TestIntlProvider>,
    );
    expect(querySavedMessage()?.textContent).toBe('Zapisano');
    await waitFor(() => expect(announced()).toBe('Saved'));
  });

  // Unchanged settings are saved already: Save confirms them without a request. A change takes
  // "Saved" away, and its save says "Saving…" before "Saved" again.
  it('confirms unchanged settings without a request, and a change after it is sent', async () => {
    fake.on('GET /api/v1/users/me', { data: me() });
    const events = userEvent.setup();
    renderInApp(
      <>
        <AccountSettingsForm systemTimeZone="UTC" />
        <Announcer />
      </>,
    );
    // The form waits for the account, as the page prefetches it.
    await waitFor(() => expect(fake.callsTo('GET /api/v1/users/me')).toHaveLength(1));
    const save = screen.getByRole('button', { name: 'Save' });
    await events.click(save);
    expect(await findSavedMessage()).toBeDefined();
    await waitFor(() => expect(announced()).toBe('Saved'));
    expect(fake.callsTo('PATCH /api/v1/users/me')).toHaveLength(0);

    await events.click(screen.getByRole('button', { name: /Use this device/ }));
    expect(querySavedMessage()).toBeNull();
    const answer = Promise.withResolvers<unknown>();
    fake.client.PATCH.mockImplementationOnce(() => answer.promise as never);
    await events.click(save);
    await waitFor(() => expect(save.getAttribute('aria-disabled')).toBe('true'));
    expect(querySavedMessage()).toBeNull();
    await waitFor(() => expect(announced()).toBe('Saving…'));
    answer.resolve({ data: me(), response: new Response(null, { status: 200 }) });
    expect(await findSavedMessage()).toBeDefined();
    await waitFor(() => expect(announced()).toBe('Saved'));
  });

  // What is typed while a save is sent is not saved: no "Saved" beside it.
  it('shows no "Saved" beside a value changed while the save was sent', async () => {
    fake.on('GET /api/v1/users/me', { data: me() });
    const events = userEvent.setup();
    renderInApp(<AccountSettingsForm systemTimeZone="UTC" />);
    await waitFor(() => expect(fake.callsTo('GET /api/v1/users/me')).toHaveLength(1));
    await events.click(screen.getByRole('button', { name: /Use this device/ }));
    const answer = Promise.withResolvers<unknown>();
    fake.client.PATCH.mockImplementationOnce(() => answer.promise as never);
    await events.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(fake.client.PATCH).toHaveBeenCalledOnce());

    await events.click(screen.getByRole('combobox', { name: 'Language' }));
    await events.click(await screen.findByRole('option', { name: 'Polski' }));
    answer.resolve({ data: me(), response: new Response(null, { status: 200 }) });

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('aria-disabled')).toBe(
        false,
      ),
    );
    expect(querySavedMessage()).toBeNull();
  });

  it('takes "Saved" away at the first change of a value', async () => {
    fake.on('GET /api/v1/users/me', { data: me() });
    fake.on('PATCH /api/v1/users/me', { data: me() });
    const events = userEvent.setup();
    renderInApp(<AccountSettingsForm systemTimeZone="UTC" />);
    await events.click(screen.getByRole('button', { name: 'Save' }));
    expect(await findSavedMessage()).toBeDefined();

    await events.click(screen.getByRole('combobox', { name: 'Language' }));
    await events.click(await screen.findByRole('option', { name: 'Polski' }));

    expect(querySavedMessage()).toBeNull();
  });

  it('picks a time zone from the searchable list', async () => {
    fake.on('GET /api/v1/users/me', { data: me() });
    fake.on('PATCH /api/v1/users/me', { data: me({ timeZone: 'Europe/Paris' }) });
    const events = userEvent.setup();
    renderInApp(<AccountSettingsForm systemTimeZone="UTC" />);

    await events.type(screen.getByRole('combobox', { name: 'Time zone' }), 'Europe/Paris');
    await events.click(await screen.findByRole('option', { name: 'Europe/Paris' }));
    await events.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(changeTimeZone).toHaveBeenCalledWith('Europe/Paris'));
    expect(changeLanguage).not.toHaveBeenCalled();
  });

  it('returns to the system default time zone when the time zone is cleared', async () => {
    fake.on('PATCH /api/v1/users/me', { data: me() });
    // The page prefetches the account, so the form starts with its time zone.
    const client = new QueryClient();
    client.setQueryData(['users', 'me'], me({ timeZone: 'Europe/Paris' }));
    const events = userEvent.setup();
    renderInApp(<AccountSettingsForm systemTimeZone="Europe/Warsaw" />, { client });

    const input = screen.getByRole('combobox', { name: 'Time zone' });
    expect(input).toHaveProperty('value', 'Europe/Paris');
    await events.clear(input);
    await events.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(fake.callsTo('PATCH /api/v1/users/me')).toHaveLength(1));
    const body = (fake.callsTo('PATCH /api/v1/users/me')[0]!.init as { body: object }).body;
    expect(body).toEqual({ language: 'en', timeZone: null });
    await waitFor(() => expect(changeTimeZone).toHaveBeenCalledWith(null));
  });

  it('shows a refusal of the API at the field it names', async () => {
    fake.on('GET /api/v1/users/me', { data: me() });
    fake.on('PATCH /api/v1/users/me', {
      status: 422,
      error: {
        type: 'about:blank',
        title: 'Validation',
        status: 422,
        code: 'validation.failed',
        errors: [{ field: 'timeZone', code: 'validation.invalid' }],
      },
    });
    const events = userEvent.setup();
    renderInApp(<AccountSettingsForm systemTimeZone="UTC" />);

    await events.click(screen.getByRole('button', { name: /Use this device/ }));
    await events.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(fake.callsTo('PATCH /api/v1/users/me')).toHaveLength(1));
    expect(changeLanguage).not.toHaveBeenCalled();
    expect(toasts).not.toHaveBeenCalled();
    expect(querySavedMessage()).toBeNull();
  });

  it('shows an error without a field above the button', async () => {
    fake.on('GET /api/v1/users/me', { data: me() });
    fake.on('PATCH /api/v1/users/me', { status: 500, error: {} });
    const events = userEvent.setup();
    renderInApp(<AccountSettingsForm systemTimeZone="UTC" />);

    await events.click(screen.getByRole('button', { name: /Use this device/ }));
    await events.click(screen.getByRole('button', { name: 'Save' }));

    expect(await findFocusedFormError()).toBeTruthy();
  });
});
