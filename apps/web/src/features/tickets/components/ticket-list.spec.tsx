// @vitest-environment jsdom
import { QueryClient } from '@tanstack/react-query';
import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { TicketListItem } from '@trybun/contracts/tickets';
import { TABLET_MEDIA_QUERY } from '@trybun/ui/hooks/use-media-query';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeApiClient, laterPagesFail } from '../../../../test/dom/fake-api-client.js';
import { findFocusedFormError } from '../../../../test/dom/form-error.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { rateLimitedResult } from '../../../../test/factories/rate-limited.factory.js';
import {
  stateOfView,
  TICKET_LIST_HEADING_ID,
  type TicketListState,
  withFilters,
} from '../ticket-list.js';
import { loadMoreItems } from '../../../../test/query-state.js';
import { ticketListInfiniteQueryOptions } from '../queries.js';
import { personReference } from '../../../../test/factories/person.factory.js';
import {
  announced,
  announcedInTheEnd,
  expectPending,
  renderAnnouncer,
} from '../../../../test/dom/pending.js';

const api = vi.hoisted((): { current: unknown } => ({ current: undefined }));
vi.mock('../../../lib/api-client/browser-api-client.js', () => ({
  get browserApiClient() {
    return api.current;
  },
}));
const toastAdd = vi.hoisted(() => vi.fn());
vi.mock('@trybun/ui/components/toast', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@trybun/ui/components/toast')>()),
  toast: { add: toastAdd },
}));
const replace = vi.hoisted(() => vi.fn());
vi.mock('next/navigation.js', () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  usePathname: () => '/tickets',
  useSearchParams: () => new URLSearchParams('view=triage'),
}));
// A tablet: the table, selects instead of bottom sheets (jsdom has no `matchMedia`); a phone where a
// test says so.
const device = vi.hoisted(() => ({ isTablet: true }));
vi.stubGlobal('matchMedia', (query: string) => ({
  matches: query === TABLET_MEDIA_QUERY && device.isTablet,
  media: query,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
}));

const { TicketList } = await import('./ticket-list.js');

const fake = createFakeApiClient();
api.current = fake.client;
const answerRoute = fake.client.GET.getMockImplementation()!;

/**
 * Refuses the reads of the tickets – only those of a later page with `laterPages` – with `429` and
 * its `Retry-After: 45` (§14.4); the projects of the filters answer their route.
 */
function refuseTickets({ laterPages = false } = {}) {
  fake.client.GET.mockImplementation((route: string, init?: unknown) =>
    route === '/api/v1/tickets' &&
    (!laterPages ||
      (init as { params?: { query?: { cursor?: string } } }).params?.query?.cursor !== undefined)
      ? rateLimitedResult()
      : answerRoute(route, init),
  );
}

/** The notice of a refused read (#433): `h2` under the `h1` of the page, the wait, Reload page. */
async function expectRateLimitedAlert(reloadHref: string | null) {
  const alert = await screen.findByRole('alert');
  expect(within(alert).getByRole('heading', { level: 2 }).textContent).toBe('Too many requests');
  expect(alert.textContent).toContain('Try again in 45 seconds.');
  expect(alert.textContent).not.toContain('The tickets could not be loaded.');
  const reload = within(alert).queryByRole('link', { name: 'Reload page' });
  expect(reload?.getAttribute('href') ?? null).toBe(reloadHref);
}

const ME = '0199a3f0-0000-7000-8000-000000000031';
const PROJECT = { id: '0199a3f0-0000-7000-8000-000000000010', key: 'ERP', name: 'ERP system' };

function ticket(number: number, overrides: Partial<TicketListItem> = {}): TicketListItem {
  return {
    id: `0199a3f0-0000-7000-8000-0000000001${String(number).padStart(2, '0')}`,
    projectId: PROJECT.id,
    project: PROJECT,
    number,
    identifier: `ERP-${number}`,
    title: `Ticket ${number}`,
    requester: personReference({ id: ME }),
    version: 3,
    createdAt: '2026-11-02T09:00:00.000Z',
    updatedAt: '2026-11-03T10:30:00.000Z',
    allowedActions: ['read', 'update', 'update_fields', 'assign', 'change_status'],
    publicStatus: 'in_progress',
    waitingReason: null,
    duplicateOf: null,
    visibility: 'only_me',
    sharingRequest: 'none',
    descriptionEditedAt: null,
    type: 'bug',
    source: 'developer',
    priority: 'high',
    status: 'in_progress',
    organization: null,
    assignee: personReference({ id: ME }),
    closedAt: null,
    ...overrides,
  };
}

function answerList(items: TicketListItem[]) {
  fake.on('GET /api/v1/tickets', { data: { items, nextCursor: null } });
  fake.on('GET /api/v1/projects', { data: { items: [], nextCursor: null } });
}

afterEach(() => {
  cleanup();
  fake.reset();
  fake.client.GET.mockImplementation(answerRoute);
  toastAdd.mockClear();
  replace.mockClear();
  device.isTablet = true;
});

describe('TicketList', () => {
  it('lists the tickets of the view in a table and asks the API with its filters and sort', async () => {
    answerList([ticket(1), ticket(2, { assignee: null, priority: 'critical' })]);
    renderInApp(
      <TicketList
        state={stateOfView('my_open_tickets')}
        currentUserId={ME}
        organizationsExist={false}
      />,
    );

    await screen.findAllByRole('link', { name: 'Ticket 1' });
    const table = screen.getByRole('table', { name: 'Tickets' });
    expect(within(table).getAllByRole('link', { name: /Ticket \d/ })).toHaveLength(2);
    expect(within(table).queryByRole('columnheader', { name: 'Organization' })).toBeNull();
    expect(
      within(table).getByRole('columnheader', { name: 'Priority' }).getAttribute('aria-sort'),
    ).toBe('descending');
    expect(fake.callsTo('GET /api/v1/tickets')[0]?.init).toMatchObject({
      params: { query: { assigneeId: ['me'], sort: 'priority', order: 'desc', limit: 50 } },
    });
  });

  it('shows the type next to the identifier on a card and below the title in the table (§8.1)', async () => {
    answerList([ticket(1), ticket(2, { type: null })]);
    renderInApp(
      <TicketList
        state={stateOfView('my_open_tickets')}
        currentUserId={ME}
        organizationsExist={false}
      />,
    );

    // The cards of phones: the separator is hidden, so the link's name is the identifier, the
    // type and the title, in this order.
    const cards = await screen.findByRole('list');
    expect(within(cards).getByRole('link', { name: 'ERP-1 Bug Ticket 1' })).toBeDefined();
    expect(within(cards).getByRole('link', { name: 'ERP-2 Not set Ticket 2' })).toBeDefined();
    expect(within(cards).getAllByText('·')[0]?.getAttribute('aria-hidden')).toBe('true');

    // The table: the title cell shows the type below the title (hidden from `xl` on by CSS,
    // checked in E2E), the ID cell only the identifier, and the type column stays.
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    const cell = (row: HTMLElement, index: number) => within(row).getAllByRole('cell')[index];
    // The identifier is the header of its row, so the title is the second cell.
    expect(within(rows[1]!).getByRole('rowheader').textContent).toBe('ERP-1');
    expect(cell(rows[1]!, 1)?.textContent).toBe('Ticket 1Bug');
    expect(cell(rows[2]!, 1)?.textContent).toBe('Ticket 2Not set');
    expect(within(rows[2]!).getAllByText('Not set')).toHaveLength(2);
  });

  it('says the tickets are loading until the read settles, never the empty state (#428)', async () => {
    fake.on('GET /api/v1/projects', { data: { items: [], nextCursor: null } });
    const answer = fake.hold('GET /api/v1/tickets');
    renderInApp(
      <TicketList
        state={stateOfView('my_open_tickets')}
        currentUserId={ME}
        organizationsExist={false}
      />,
    );

    expect((await screen.findByText('Loading tickets…')).getAttribute('role')).toBe('status');
    expect(screen.queryByText('No open tickets assigned to you')).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();

    answer({ data: { items: [ticket(1)], nextCursor: null } });
    await screen.findAllByRole('link', { name: 'Ticket 1' });
    expect(screen.queryByText('Loading tickets…')).toBeNull();
  });

  /** The list under the heading of its page, which takes the focus of its empty state. */
  function renderListPage(state: TicketListState) {
    return renderInApp(
      <>
        <h1 id={TICKET_LIST_HEADING_ID}>Tickets</h1>
        <TicketList state={state} currentUserId={ME} organizationsExist={false} />
      </>,
    );
  }

  it('offers Clear filters when own filters match nothing, with the focus on the heading after it (#719 step 3c)', async () => {
    answerList([]);
    renderListPage(withFilters(stateOfView('triage'), { priority: ['low'] }));

    expect(
      await screen.findByRole('heading', { level: 2, name: 'No tickets match the filters' }),
    ).toBeDefined();
    expect(screen.getByText('Change the filters or clear them.')).toBeDefined();
    const empty = within(
      screen.getByRole('heading', { level: 2 }).closest<HTMLElement>('[data-slot="empty"]')!,
    );
    expect(empty.queryByRole('link', { name: 'New ticket' })).toBeNull();
    // The filter bar has its own Clear filters; the empty state offers it again.
    await userEvent.setup().click(empty.getByRole('button', { name: 'Clear filters' }));
    expect(replace).toHaveBeenCalledWith('/tickets?view=custom', { scroll: false });
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  });

  it('explains an empty predefined view and offers Show all tickets (#412)', async () => {
    answerList([]);
    renderListPage(stateOfView('triage'));

    expect(
      await screen.findByRole('heading', { level: 2, name: 'No tickets to triage' }),
    ).toBeDefined();
    expect(
      screen.getByText('New tickets come here while they wait to be assessed and assigned.'),
    ).toBeDefined();
    const empty = within(
      screen.getByRole('heading', { level: 2 }).closest<HTMLElement>('[data-slot="empty"]')!,
    );
    expect(empty.queryByRole('button', { name: 'Clear filters' })).toBeNull();
    // A link to the list of every ticket; jsdom does not follow it.
    const showAll = empty.getByRole('link', { name: 'Show all tickets' });
    expect(showAll.getAttribute('href')).toBe('/tickets?view=custom');
    const stay = (event: Event) => event.preventDefault();
    document.addEventListener('click', stay, { capture: true });
    try {
      await userEvent.setup().click(showAll);
    } finally {
      document.removeEventListener('click', stay, { capture: true });
    }
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  });

  it('offers New ticket when the list has no ticket at all', async () => {
    answerList([]);
    renderListPage(stateOfView('custom'));

    expect(await screen.findByRole('heading', { level: 2, name: 'No tickets' })).toBeDefined();
    expect(screen.getByRole('link', { name: 'New ticket' }).getAttribute('href')).toBe(
      '/tickets/new',
    );
  });

  /** The list, which a button moves to another state, as a change of the address does. */
  function Switching({ from, to }: { from: TicketListState; to: TicketListState }) {
    const [state, setState] = useState(from);
    return (
      <>
        <button type="button" onClick={() => setState(to)}>
          Change the filters
        </button>
        <TicketList state={state} currentUserId={ME} organizationsExist={false} />
      </>
    );
  }

  const LOW = withFilters(stateOfView('custom'), { priority: ['low'] });
  const HIGH = withFilters(stateOfView('custom'), { priority: ['high'] });

  /** A client with the empty lists of `states`, as the server renders an address with its data. */
  function withEmptyLists(...states: TicketListState[]) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    for (const state of states) {
      client.setQueryData(ticketListInfiniteQueryOptions(fake.client as never, state).queryKey, {
        pages: [{ items: [], nextCursor: null }],
        pageParams: [null],
      });
    }
    return client;
  }

  it('says a change that leaves the list empty, also one empty list after another (WCAG 4.1.3, #748)', async () => {
    answerList([]);
    renderAnnouncer();
    renderInApp(<Switching from={LOW} to={HIGH} />, { client: withEmptyLists(LOW, HIGH) });
    await screen.findByRole('heading', { name: 'No tickets match the filters' });
    // The list as the page loads it: nothing changed.
    expect(await announcedInTheEnd()).toBe('');

    await userEvent.setup().click(screen.getByRole('button', { name: 'Change the filters' }));

    await waitFor(() => expect(announced()).toBe('No tickets match the filters'));
  });

  it('says nothing while the next list loads over the last one, only once it is empty', async () => {
    answerList([]);
    renderAnnouncer();
    const answer = fake.hold('GET /api/v1/tickets');
    renderInApp(<Switching from={LOW} to={HIGH} />, { client: withEmptyLists(LOW) });
    await screen.findByRole('heading', { name: 'No tickets match the filters' });

    await userEvent.setup().click(screen.getByRole('button', { name: 'Change the filters' }));
    // The empty list of the last filters stands in while the next one loads (`keepPreviousData`).
    expect(await announcedInTheEnd()).toBe('');

    answer({ data: { items: [], nextCursor: null } });
    await waitFor(() => expect(announced()).toBe('No tickets match the filters'));
  });

  it('says which filter of the address kept only its first 50 values (#291)', async () => {
    answerList([ticket(1)]);
    renderInApp(
      <TicketList
        state={stateOfView('custom')}
        currentUserId={ME}
        organizationsExist={false}
        filtersOverLimit={['projectId']}
      />,
    );

    expect(
      await screen.findByText(
        'Project: only the first 50 values are used – a filter takes up to 50 values.',
      ),
    ).toBeDefined();
  });

  it('sorts by a column header through the URL', async () => {
    answerList([ticket(1)]);
    renderInApp(
      <TicketList state={stateOfView('triage')} currentUserId={ME} organizationsExist={false} />,
    );

    await userEvent.setup().click(await screen.findByRole('button', { name: 'ID' }));
    expect(replace).toHaveBeenCalledWith('/tickets?view=triage&sort=identifier&order=desc', {
      scroll: false,
    });
  });

  it('limits the labels of the narrow columns, so a long translation wraps (#295, #581)', async () => {
    answerList([ticket(1, { status: 'waiting_for_requester', assignee: null })]);
    renderInApp(
      <TicketList state={stateOfView('custom')} currentUserId={ME} organizationsExist={false} />,
    );

    await screen.findAllByRole('link', { name: 'Ticket 1' });
    const table = screen.getByRole('table');
    const row = within(table).getAllByRole('row')[1]!;
    // The table limits its narrow columns at every width by their share of its width
    // (`table-label-share-*` of `@trybun/ui`): as many shares as narrow columns are visible; the
    // size of the layout is checked in E2E and in the stories of the table.
    expect(table.getAttribute('class')?.split(' ')).toEqual(
      expect.arrayContaining([
        'max-lg:table-label-share-4',
        'xl:table-label-share-5',
        '2xl:table-label-share-6',
        'table-label-reserved-60',
      ]),
    );
    // Status, priority, type, assignee, project and last update: a label as wide as its text up to
    // the limit, which wraps a longer text instead of widening the table.
    for (const text of ['Waiting for requester', 'High', 'Bug', 'Unassigned', 'ERP system']) {
      const label = within(row)
        .getAllByText(text)
        .at(-1)
        ?.closest('[data-slot="table-cell-label"]');
      expect(label, text).not.toBeNull();
    }
    expect(row.querySelector('time')?.closest('[data-slot="table-cell-label"]')).not.toBeNull();
    // The table measures the columns outside the shares: the checkbox and the identifier at their
    // width, the title at its narrowest (§18.6).
    const headers = within(table).getAllByRole('columnheader');
    expect(headers.map((header) => header.getAttribute('data-label-reserve'))).toEqual([
      'width',
      'width',
      'min-width',
      ...headers.slice(3).map(() => null),
    ]);
    // The sort buttons of the headers wrap too and keep their touch target.
    for (const name of ['ID', 'Status', 'Priority', 'Updated']) {
      const button = within(table).getByRole('button', { name });
      expect(button.getAttribute('data-slot'), name).toBe('table-sort-button');
      expect(button.getAttribute('class')?.split(' '), name).toEqual(
        expect.arrayContaining(['h-auto', 'min-h-control-sm']),
      );
    }
  });

  it('shares the width from `2xl` on among the columns that exist (#581)', async () => {
    for (const hasOrganizations of [false, true]) {
      answerList([ticket(1)]);
      const { unmount } = renderInApp(
        <TicketList
          state={stateOfView('custom')}
          currentUserId={ME}
          organizationsExist={hasOrganizations}
        />,
      );
      await screen.findAllByRole('link', { name: 'Ticket 1' });
      // Seven narrow columns with the organization, six without it.
      const classes = screen.getByRole('table').getAttribute('class')?.split(' ');
      const [present, absent] = hasOrganizations
        ? ['2xl:table-label-share-7', '2xl:table-label-share-6']
        : ['2xl:table-label-share-6', '2xl:table-label-share-7'];
      expect(classes, String(hasOrganizations)).toContain(present);
      expect(classes, String(hasOrganizations)).not.toContain(absent);
      expect(
        screen.queryAllByRole('columnheader', { name: 'Organization' }),
        String(hasOrganizations),
      ).toHaveLength(hasOrganizations ? 1 : 0);
      unmount();
    }
  });

  it('reports a conflict of a bulk change per ticket and keeps that ticket selected (§8.1)', async () => {
    const events = userEvent.setup();
    const [first, second] = [ticket(1), ticket(2)];
    answerList([first, second]);
    fake.on('POST /api/v1/tickets/bulk-changes', {
      data: {
        results: [
          { id: first.id, status: 200, ticket: { ...first, priority: 'low', version: 4 } },
          { id: second.id, status: 412, code: 'request.precondition_failed' },
        ],
      },
    });
    renderInApp(
      <TicketList
        state={stateOfView('my_open_tickets')}
        currentUserId={ME}
        organizationsExist={false}
      />,
    );

    await screen.findAllByRole('link', { name: 'Ticket 1' });
    // jsdom applies no CSS, so the cards of phones are there too: the test uses the table.
    const table = screen.getByRole('table');
    await events.click(within(table).getByRole('checkbox', { name: 'Select ERP-1' }));
    await events.click(within(table).getByRole('checkbox', { name: 'Select ERP-2' }));
    const bar = screen.getByRole('region', { name: 'Bulk actions' });
    expect(within(bar).getByText('2 selected')).toBeDefined();
    await events.click(within(bar).getByRole('combobox', { name: 'Priority' }));
    await events.click(await screen.findByRole('option', { name: 'Low' }));

    const dialog = await screen.findByRole('dialog', { name: '1 of 2 tickets updated' });
    expect(
      within(dialog).getByText('Changed by someone else – reload to see the latest version'),
    ).toBeDefined();
    expect(fake.callsTo('POST /api/v1/tickets/bulk-changes')[0]?.init).toMatchObject({
      body: {
        tickets: [
          { id: first.id, version: 3 },
          { id: second.id, version: 3 },
        ],
        change: { field: 'priority', priority: 'low' },
      },
    });
    // The dialog is modal: the table behind it is hidden from the accessibility tree.
    const checkbox = (name: string) =>
      within(table).getByRole('checkbox', { name, hidden: true }).getAttribute('aria-checked');
    await waitFor(() => expect(checkbox('Select ERP-2')).toBe('true'));
    expect(checkbox('Select ERP-1')).toBe('false');
  });

  it('keeps Reload and retry pending from the read of the list to the change (§18.5)', async () => {
    const events = userEvent.setup();
    const [first, second] = [ticket(1), ticket(2)];
    answerList([first, second]);
    fake.on('POST /api/v1/tickets/bulk-changes', {
      data: {
        results: [
          { id: first.id, status: 200, ticket: { ...first, priority: 'low', version: 4 } },
          { id: second.id, status: 412, code: 'request.precondition_failed' },
        ],
      },
    });
    renderInApp(
      <TicketList
        state={stateOfView('my_open_tickets')}
        currentUserId={ME}
        organizationsExist={false}
      />,
    );
    renderAnnouncer();
    await screen.findAllByRole('link', { name: 'Ticket 1' });
    const table = screen.getByRole('table');
    await events.click(within(table).getByRole('checkbox', { name: 'Select ERP-1' }));
    await events.click(within(table).getByRole('checkbox', { name: 'Select ERP-2' }));
    // The count is said before the next step, whose message it would join.
    await waitFor(() => expect(announced()).toBe('2 selected'));
    const bar = screen.getByRole('region', { name: 'Bulk actions' });
    await events.click(within(bar).getByRole('combobox', { name: 'Priority' }));
    await events.click(await screen.findByRole('option', { name: 'Low' }));
    const dialog = await screen.findByRole('dialog', { name: '1 of 2 tickets updated' });
    const retry = within(dialog).getByRole('button', { name: 'Reload and retry' });
    await waitFor(() => expect(retry.hasAttribute('disabled')).toBe(false));
    const read = fake.hold('GET /api/v1/tickets');
    const change = fake.hold('POST /api/v1/tickets/bulk-changes');

    await events.click(retry);

    await expectPending(retry, 'Reload and retry', 'Retrying…');
    read({
      data: { items: [{ ...first, priority: 'low', version: 4 }, second], nextCursor: null },
    });
    await waitFor(() => expect(fake.callsTo('POST /api/v1/tickets/bulk-changes')).toHaveLength(2));
    // Between the read and the change the press is still under way.
    await expectPending(retry, 'Reload and retry', 'Retrying…');
    change({
      data: {
        results: [
          { id: second.id, status: 200, ticket: { ...second, priority: 'low', version: 4 } },
        ],
      },
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('says in a toast how many tickets a fully successful bulk change updated', async () => {
    const events = userEvent.setup();
    const only = ticket(1);
    answerList([only]);
    fake.on('POST /api/v1/tickets/bulk-changes', {
      data: { results: [{ id: only.id, status: 200, ticket: { ...only, assignee: null } }] },
    });
    renderInApp(
      <TicketList
        state={stateOfView('my_open_tickets')}
        currentUserId={ME}
        organizationsExist={false}
      />,
    );

    await screen.findAllByRole('link', { name: 'Ticket 1' });
    await events.click(
      within(screen.getByRole('table')).getByRole('checkbox', { name: 'Select ERP-1' }),
    );
    await events.click(screen.getByRole('combobox', { name: 'Assignee' }));
    await events.click(await screen.findByRole('option', { name: 'Unassigned' }));

    await waitFor(() =>
      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({ title: '1 ticket updated', type: 'success' }),
      ),
    );
    expect(fake.callsTo('POST /api/v1/tickets/bulk-changes')[0]?.init).toMatchObject({
      body: { change: { field: 'assignee', assigneeId: null } },
    });
  });

  describe('the bulk bar while a change is sent and after it (§18 situation map, item 7)', () => {
    /** Renders the list of `items` and selects them in the table; gives the bar. */
    async function selectAll(events: ReturnType<typeof userEvent.setup>, items: TicketListItem[]) {
      answerList(items);
      const { client } = renderInApp(
        <TicketList
          state={stateOfView('my_open_tickets')}
          currentUserId={ME}
          organizationsExist={false}
        />,
      );
      renderAnnouncer();
      await screen.findAllByRole('link', { name: items[0]!.title });
      const table = screen.getByRole('table');
      for (const item of items) {
        await events.click(
          within(table).getByRole('checkbox', { name: `Select ${item.identifier}` }),
        );
      }
      // The count is said before the next step, whose message it would join.
      await announcedInTheEnd();
      return { table, client, bar: screen.getByRole('region', { name: 'Bulk actions' }) };
    }

    it('keeps the sending picker pending and the others focusable without taking a press', async () => {
      const events = userEvent.setup();
      const only = ticket(1);
      const { bar } = await selectAll(events, [only]);
      const reply = fake.hold('POST /api/v1/tickets/bulk-changes');

      const priority = within(bar).getByRole('combobox', { name: 'Priority' });
      await events.click(priority);
      await events.click(await screen.findByRole('option', { name: 'Low' }));

      const status = within(bar).getByRole('combobox', { name: 'Status' });
      const clear = within(bar).getByRole('button', { name: 'Clear selection' });
      for (const control of [status, clear]) {
        expect(control.getAttribute('aria-disabled')).toBe('true');
        expect(control.hasAttribute('disabled')).toBe(false);
      }
      expect(priority.getAttribute('aria-disabled')).toBe('true');
      // The other picker does not open while the change is sent.
      await events.click(status);
      expect(screen.queryByRole('option', { name: 'Done' })).toBeNull();
      await events.click(clear);
      expect(within(bar).getByText('1 selected')).toBeDefined();
      reply({
        data: { results: [{ id: only.id, status: 200, ticket: { ...only, priority: 'low' } }] },
      });
      await waitFor(() =>
        expect(screen.queryByRole('region', { name: 'Bulk actions' })).toBeNull(),
      );
    });

    it('gives the focus back to the checkbox used last when a full change takes the bar away', async () => {
      const events = userEvent.setup();
      const [first, second] = [ticket(1), ticket(2)];
      fake.on('POST /api/v1/tickets/bulk-changes', {
        data: {
          results: [
            { id: first.id, status: 200, ticket: { ...first, priority: 'low', version: 4 } },
            { id: second.id, status: 200, ticket: { ...second, priority: 'low', version: 4 } },
          ],
        },
      });
      const { table, bar } = await selectAll(events, [first, second]);

      await events.click(within(bar).getByRole('combobox', { name: 'Priority' }));
      await events.click(await screen.findByRole('option', { name: 'Low' }));

      await waitFor(() =>
        expect(screen.queryByRole('region', { name: 'Bulk actions' })).toBeNull(),
      );
      await waitFor(() =>
        expect(document.activeElement).toBe(
          within(table).getByRole('checkbox', { name: 'Select ERP-2' }),
        ),
      );
      // The recorded exception: the result of the bar that left stays until it is closed.
      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({ title: '2 tickets updated', type: 'success', timeout: 0 }),
      );
    });

    it('gives the focus back to the checkbox used last after Clear selection', async () => {
      const events = userEvent.setup();
      const { table, bar } = await selectAll(events, [ticket(1), ticket(2)]);

      await events.click(within(bar).getByRole('button', { name: 'Clear selection' }));

      await waitFor(() =>
        expect(document.activeElement).toBe(
          within(table).getByRole('checkbox', { name: 'Select ERP-2' }),
        ),
      );
    });

    it('shows a change refused as a whole at the bar, linked to its picker, without a toast', async () => {
      const events = userEvent.setup();
      fake.on('POST /api/v1/tickets/bulk-changes', {
        status: 500,
        error: { type: 'about:blank', title: 'Internal Server Error', status: 500 },
      });
      const { bar } = await selectAll(events, [ticket(1)]);
      const priority = within(bar).getByRole('combobox', { name: 'Priority' });

      await events.click(priority);
      await events.click(await screen.findByRole('option', { name: 'Low' }));

      await waitFor(() => expect(priority.getAttribute('aria-describedby')).not.toBeNull());
      const error = document.getElementById(priority.getAttribute('aria-describedby')!)!;
      expect(bar.contains(error)).toBe(true);
      await waitFor(() => expect(announced()).toContain(error.textContent));
      expect(
        within(bar).getByRole('combobox', { name: 'Status' }).getAttribute('aria-describedby'),
      ).toBeNull();
      expect(toastAdd).not.toHaveBeenCalled();
    });

    it('keeps bulk reject open and pending, with a refusal inside, then closes it on success', async () => {
      const events = userEvent.setup();
      const only = ticket(1);
      const { table, bar } = await selectAll(events, [only]);
      let isRefused = true;
      fake.on('POST /api/v1/tickets/bulk-changes', () =>
        isRefused
          ? {
              status: 500,
              error: { type: 'about:blank', title: 'Internal Server Error', status: 500 },
            }
          : {
              data: {
                results: [{ id: only.id, status: 200, ticket: { ...only, status: 'rejected' } }],
              },
            },
      );

      await events.click(within(bar).getByRole('combobox', { name: 'Status' }));
      await events.click(await screen.findByRole('option', { name: 'Rejected' }));
      const dialog = await screen.findByRole('dialog', { name: 'Reject 1 ticket' });
      await events.type(
        await within(dialog).findByRole('textbox', { name: 'Reason' }),
        'Out of scope',
      );
      await events.click(within(dialog).getByRole('button', { name: 'Reject tickets' }));

      await findFocusedFormError(dialog);
      expect(screen.getByRole('dialog', { name: 'Reject 1 ticket' })).toBe(dialog);
      expect(toastAdd).not.toHaveBeenCalled();

      isRefused = false;
      await events.click(within(dialog).getByRole('button', { name: 'Reject tickets' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      await waitFor(() =>
        expect(document.activeElement).toBe(
          within(table).getByRole('checkbox', { name: 'Select ERP-1' }),
        ),
      );
      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({ title: '1 ticket updated', timeout: 0 }),
      );
    });

    it('takes no typeahead choice on an unavailable picker while a change is sent', async () => {
      const events = userEvent.setup();
      const only = ticket(1);
      const { bar } = await selectAll(events, [only]);
      const reply = fake.hold('POST /api/v1/tickets/bulk-changes');

      await events.click(within(bar).getByRole('combobox', { name: 'Priority' }));
      await events.click(await screen.findByRole('option', { name: 'Low' }));
      within(bar).getByRole('combobox', { name: 'Status' }).focus();
      await events.keyboard('D');

      expect(fake.callsTo('POST /api/v1/tickets/bulk-changes')).toHaveLength(1);
      reply({
        data: { results: [{ id: only.id, status: 200, ticket: { ...only, priority: 'low' } }] },
      });
      await waitFor(() =>
        expect(screen.queryByRole('region', { name: 'Bulk actions' })).toBeNull(),
      );
    });

    it('keeps the sheet buttons of phones focusable without taking a press while a change is sent', async () => {
      device.isTablet = false;
      const events = userEvent.setup();
      const only = ticket(1);
      answerList([only]);
      renderInApp(
        <TicketList
          state={stateOfView('my_open_tickets')}
          currentUserId={ME}
          organizationsExist={false}
        />,
      );
      await screen.findAllByRole('link', { name: 'Ticket 1' });
      // The cards of phones: the same checkbox as in the table.
      await events.click(screen.getAllByRole('checkbox', { name: 'Select ERP-1' })[0]!);
      const bar = screen.getByRole('region', { name: 'Bulk actions' });
      const reply = fake.hold('POST /api/v1/tickets/bulk-changes');

      await events.click(within(bar).getByRole('button', { name: 'Priority: Priority' }));
      await events.click(await screen.findByRole('radio', { name: 'Low' }));

      const status = within(bar).getByRole('button', { name: 'Status: Status' });
      await waitFor(() => expect(status.getAttribute('aria-disabled')).toBe('true'));
      expect(status.hasAttribute('disabled')).toBe(false);
      await events.click(status);
      expect(screen.queryByRole('dialog', { name: 'Status' })).toBeNull();
      reply({
        data: { results: [{ id: only.id, status: 200, ticket: { ...only, priority: 'low' } }] },
      });
      await waitFor(() =>
        expect(screen.queryByRole('region', { name: 'Bulk actions' })).toBeNull(),
      );
    });

    it('keeps the reject dialog from closing while its change is sent', async () => {
      const events = userEvent.setup();
      const only = ticket(1);
      const { bar } = await selectAll(events, [only]);
      const reply = fake.hold('POST /api/v1/tickets/bulk-changes');

      await events.click(within(bar).getByRole('combobox', { name: 'Status' }));
      await events.click(await screen.findByRole('option', { name: 'Rejected' }));
      const dialog = await screen.findByRole('dialog', { name: 'Reject 1 ticket' });
      await events.type(
        await within(dialog).findByRole('textbox', { name: 'Reason' }),
        'Out of scope',
      );
      const reject = within(dialog).getByRole('button', { name: 'Reject tickets' });
      await events.click(reject);

      await expectPending(reject, 'Reject tickets', 'Rejecting…');
      expect(
        within(dialog).getByRole('button', { name: 'Cancel' }).getAttribute('aria-disabled'),
      ).toBe('true');
      await events.keyboard('{Escape}');
      expect(screen.getByRole('dialog', { name: 'Reject 1 ticket' })).toBe(dialog);
      reply({
        data: { results: [{ id: only.id, status: 200, ticket: { ...only, status: 'rejected' } }] },
      });
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });

    it('hands the focus to the result dialog, not to the bar behind it, after a partly done rejection', async () => {
      const events = userEvent.setup();
      const [first, second] = [ticket(1), ticket(2)];
      fake.on('POST /api/v1/tickets/bulk-changes', {
        data: {
          results: [
            { id: first.id, status: 200, ticket: { ...first, status: 'rejected' } },
            { id: second.id, status: 412, code: 'request.precondition_failed' },
          ],
        },
      });
      const { bar } = await selectAll(events, [first, second]);
      const status = within(bar).getByRole('combobox', { name: 'Status' });

      await events.click(status);
      await events.click(await screen.findByRole('option', { name: 'Rejected' }));
      const dialog = await screen.findByRole('dialog', { name: 'Reject 2 tickets' });
      await events.type(
        await within(dialog).findByRole('textbox', { name: 'Reason' }),
        'Out of scope',
      );
      await events.click(within(dialog).getByRole('button', { name: 'Reject tickets' }));

      const result = await screen.findByRole('dialog', { name: '1 of 2 tickets updated' });
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: 'Reject 2 tickets' })).toBeNull(),
      );
      expect(document.activeElement).not.toBe(status);
      await waitFor(() => expect(result.contains(document.activeElement)).toBe(true));
    });

    it('shows a retry refused as a whole inside the result dialog', async () => {
      const events = userEvent.setup();
      const [first, second] = [ticket(1), ticket(2)];
      let isRetry = false;
      fake.on('POST /api/v1/tickets/bulk-changes', () =>
        isRetry
          ? {
              status: 500,
              error: { type: 'about:blank', title: 'Internal Server Error', status: 500 },
            }
          : {
              data: {
                results: [
                  { id: first.id, status: 200, ticket: { ...first, priority: 'low', version: 4 } },
                  { id: second.id, status: 412, code: 'request.precondition_failed' },
                ],
              },
            },
      );
      const { bar } = await selectAll(events, [first, second]);
      await events.click(within(bar).getByRole('combobox', { name: 'Priority' }));
      await events.click(await screen.findByRole('option', { name: 'Low' }));
      const result = await screen.findByRole('dialog', { name: '1 of 2 tickets updated' });
      const retry = within(result).getByRole('button', { name: 'Reload and retry' });
      await waitFor(() => expect(retry.getAttribute('aria-disabled')).not.toBe('true'));
      isRetry = true;

      await events.click(retry);

      expect(await findFocusedFormError(result)).toBeDefined();
      expect(toastAdd).not.toHaveBeenCalled();
    });

    it('gives the focus to the heading when the checkbox used last left the list with its ticket', async () => {
      const events = userEvent.setup();
      const [first, second, third] = [ticket(1), ticket(2), ticket(3)];
      fake.on('POST /api/v1/tickets/bulk-changes', () => {
        // Done takes the changed tickets out of "My open tickets".
        answerList([third]);
        return {
          data: {
            results: [
              { id: first.id, status: 200, ticket: { ...first, status: 'done' } },
              { id: second.id, status: 200, ticket: { ...second, status: 'done' } },
            ],
          },
        };
      });
      answerList([first, second, third]);
      renderInApp(
        <>
          <h1 id={TICKET_LIST_HEADING_ID}>Tickets</h1>
          <TicketList
            state={stateOfView('my_open_tickets')}
            currentUserId={ME}
            organizationsExist={false}
          />
        </>,
      );
      await screen.findAllByRole('link', { name: 'Ticket 1' });
      const table = screen.getByRole('table');
      await events.click(within(table).getByRole('checkbox', { name: 'Select ERP-1' }));
      await events.click(within(table).getByRole('checkbox', { name: 'Select ERP-2' }));
      const bar = screen.getByRole('region', { name: 'Bulk actions' });

      await events.click(within(bar).getByRole('combobox', { name: 'Status' }));
      await events.click(await screen.findByRole('option', { name: 'Done' }));

      await waitFor(() =>
        expect(screen.queryByRole('region', { name: 'Bulk actions' })).toBeNull(),
      );
      await waitFor(() => expect(screen.queryByRole('link', { name: 'Ticket 1' })).toBeNull());
      await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Tickets' })),
      );
    });

    it('says the count of the selection when the person changes it, never when a reading drops a ticket', async () => {
      const events = userEvent.setup();
      const [first, second, third] = [ticket(1), ticket(2), ticket(3)];
      const { table, client, bar } = await selectAll(events, [first, second, third]);

      // No live region of its own: the one of the page says its text (item 47).
      expect(within(bar).getByText('3 selected').hasAttribute('aria-live')).toBe(false);
      await waitFor(() => expect(announced()).toContain('3 selected'));
      await events.click(within(table).getByRole('checkbox', { name: 'Select ERP-3' }));
      await waitFor(() => expect(announced()).toContain('2 selected'));

      // Someone else's change takes ERP-1 out of the list: its reading says nothing.
      answerList([second, third]);
      await act(() => client.refetchQueries({ queryKey: ['tickets'] }));
      await waitFor(() => expect(within(bar).getByText('1 selected')).toBeDefined());
      expect(await announcedInTheEnd()).not.toContain('1 selected');
    });

    it('says the current count for a press whose count a reading changes before it is said', async () => {
      const events = userEvent.setup();
      const [first, second, third] = [ticket(1), ticket(2), ticket(3)];
      const { table, client } = await selectAll(events, [first, second, third]);

      await events.click(within(table).getByRole('checkbox', { name: 'Select ERP-3' }));
      answerList([second, third]);
      await act(() => client.refetchQueries({ queryKey: ['tickets'] }));

      expect(await announcedInTheEnd()).toBe('1 selected');
    });

    it('says only the last count of quick presses', async () => {
      const events = userEvent.setup();
      const { table } = await selectAll(events, [ticket(1), ticket(2), ticket(3)]);

      await events.click(within(table).getByRole('checkbox', { name: 'Select ERP-3' }));
      await events.click(within(table).getByRole('checkbox', { name: 'Select ERP-2' }));

      expect(await announcedInTheEnd()).toBe('1 selected');
    });

    it(
      'marks no later reading as made by the person after a press of a checkbox disabled at the limit',
      { timeout: 30_000 },
      async () => {
        const events = userEvent.setup();
        const items = Array.from({ length: 101 }, (_, index) => ticket(index + 1));
        answerList(items);
        const { client } = renderInApp(
          <TicketList
            state={stateOfView('my_open_tickets')}
            currentUserId={ME}
            organizationsExist={false}
          />,
        );
        renderAnnouncer();
        await screen.findAllByRole('link', { name: 'Ticket 1' });
        const table = screen.getByRole('table');
        await events.click(
          within(table).getByRole('checkbox', { name: 'Select the loaded tickets' }),
        );
        await waitFor(() => expect(announced()).toContain('100 selected'));

        // The 101st ticket's checkbox takes no press at the limit.
        await events.click(within(table).getByRole('checkbox', { name: 'Select ERP-101' }));
        // Someone else's change takes ERP-1 out of the list: its reading says nothing.
        answerList(items.slice(1));
        await act(() => client.refetchQueries({ queryKey: ['tickets'] }));
        const bar = screen.getByRole('region', { name: 'Bulk actions' });
        await waitFor(() => expect(within(bar).getByText('99 selected')).toBeDefined());
        expect(await announcedInTheEnd()).not.toContain('99 selected');
      },
    );

    it('says how many tickets now wait for the confirmation of their requesters', async () => {
      const events = userEvent.setup();
      const only = ticket(1);
      fake.on('POST /api/v1/tickets/bulk-changes', {
        data: {
          results: [
            {
              id: only.id,
              status: 200,
              ticket: { ...only, status: 'waiting_for_requester', waitingReason: 'confirmation' },
            },
          ],
        },
      });
      const { bar } = await selectAll(events, [only]);

      await events.click(within(bar).getByRole('combobox', { name: 'Status' }));
      await events.click(await screen.findByRole('option', { name: 'Done' }));

      await waitFor(() =>
        expect(toastAdd).toHaveBeenCalledWith(
          expect.objectContaining({
            description:
              'In 1 ticket, the requester is asked to confirm that the problem is solved. Without an answer, the ticket closes automatically 7 days after the request.',
          }),
        ),
      );
    });
  });

  describe('the people of the bulk Assignee (#471)', () => {
    const JAN = {
      id: '0199a3f0-0000-7000-8000-000000000032',
      displayName: 'Jan',
      githubLogin: null,
    };
    const members = {
      data: {
        items: [{ user: JAN, role: 'developer', createdAt: '2026-11-01T09:00:00.000Z' }],
        nextCursor: null,
      },
    };

    /** Selects a ticket, the read of its project's people answering `reply`. */
    async function selectTicket(reply: Parameters<typeof fake.on>[1] = members) {
      const events = userEvent.setup();
      answerList([ticket(1)]);
      fake.on('GET /api/v1/projects/{projectId}/members', reply);
      renderInApp(
        <TicketList
          state={stateOfView('my_open_tickets')}
          currentUserId={ME}
          organizationsExist={false}
        />,
      );
      await screen.findAllByRole('link', { name: 'Ticket 1' });
      await events.click(
        within(screen.getByRole('table')).getByRole('checkbox', { name: 'Select ERP-1' }),
      );
      return { events, bar: screen.getByRole('region', { name: 'Bulk actions' }) };
    }

    it('says in the bar when to try again a refused read, and reads the people again', async () => {
      fake.refuse('GET /api/v1/projects/{projectId}/members');
      const { events, bar } = await selectTicket();

      const alert = await within(bar).findByRole('alert');
      // `h2` like the errors of the list; **Try again** reads the people again, so no **Reload
      // page**, which would drop the selection.
      expect(within(alert).getByRole('heading', { level: 2 }).textContent).toBe(
        'Too many requests',
      );
      expect(alert.textContent).toContain('Try again in 45 seconds.');
      expect(within(alert).queryByRole('link')).toBeNull();
      fake.answer('GET /api/v1/projects/{projectId}/members');
      await events.click(within(bar).getByRole('button', { name: 'Try again' }));
      await waitFor(() => expect(within(bar).queryByRole('alert')).toBeNull());
      // The button is gone with the error: the picker of Assignee takes the focus (#608).
      await waitFor(() =>
        expect(document.activeElement).toBe(
          within(bar).getByRole('combobox', { name: 'Assignee' }),
        ),
      );
      await events.click(within(bar).getByRole('combobox', { name: 'Assignee' }));
      expect(await screen.findByRole('option', { name: 'Jan' })).toBeDefined();
    });

    it('shows the error in the sheet of Assignee on phones, never in the fixed bar', async () => {
      device.isTablet = false;
      fake.refuse('GET /api/v1/projects/{projectId}/members');
      const { events, bar } = await selectTicket();
      await waitFor(() =>
        expect(fake.callsTo('GET /api/v1/projects/{projectId}/members').length).toBeGreaterThan(0),
      );

      // The bar keeps its height over the end of the list: below the tablet breakpoint it renders
      // no error – hidden, its pending button would still speak through the announcer.
      expect(within(bar).queryByRole('button', { name: 'Try again' })).toBeNull();
      expect(within(bar).queryByRole('alert')).toBeNull();
      await events.click(within(bar).getByRole('button', { name: /^Assignee/ }));
      const sheet = await screen.findByRole('dialog', { name: 'Assignee' });
      const alert = await within(sheet).findByRole('alert');
      expect(within(alert).getByRole('heading', { level: 3 }).textContent).toBe(
        'Too many requests',
      );
      expect(within(sheet).getByRole('button', { name: 'Try again' })).toBeDefined();
      expect(within(sheet).getByRole('radio', { name: 'Unassigned' })).toBeDefined();
    });

    it('drops the error when the selection no longer offers the people', async () => {
      const other = { id: '0199a3f0-0000-7000-8000-000000000011', key: 'QM', name: 'Quality' };
      const events = userEvent.setup();
      answerList([
        ticket(1),
        ticket(2, { projectId: other.id, project: other, identifier: 'QM-2' }),
      ]);
      fake.refuse('GET /api/v1/projects/{projectId}/members');
      renderInApp(
        <TicketList
          state={stateOfView('my_open_tickets')}
          currentUserId={ME}
          organizationsExist={false}
        />,
      );
      await screen.findAllByRole('link', { name: 'Ticket 1' });
      const table = screen.getByRole('table');
      await events.click(within(table).getByRole('checkbox', { name: 'Select ERP-1' }));
      const bar = screen.getByRole('region', { name: 'Bulk actions' });
      await within(bar).findByRole('alert');

      // A ticket of another project: the bar offers no people, so no error of their read.
      await events.click(within(table).getByRole('checkbox', { name: 'Select QM-2' }));
      expect(within(bar).queryByRole('alert')).toBeNull();
      expect(within(bar).queryByRole('button', { name: 'Try again' })).toBeNull();
    });

    it('shows the message of a failed read in the bar, and keeps Assign to me and Unassigned', async () => {
      const { events, bar } = await selectTicket({ status: 500, error: {} });

      expect((await within(bar).findByRole('alert')).textContent).toBe(
        'Something went wrong. Try again later.',
      );
      expect(within(bar).getByRole('button', { name: 'Try again' })).toBeDefined();
      await events.click(within(bar).getByRole('combobox', { name: 'Assignee' }));
      const options = await screen.findAllByRole('option');
      expect(options.map((option) => option.textContent)).toEqual(['Assign to me', 'Unassigned']);
    });
  });

  it('offers Approve and Refuse sharing in Pending sharing approvals by allowedActions (Q11)', async () => {
    answerList([
      ticket(1, {
        sharingRequest: 'pending',
        allowedActions: ['read', 'approve_sharing', 'reject_sharing'],
      }),
      ticket(2, { sharingRequest: 'pending', allowedActions: ['read'] }),
    ]);
    renderInApp(
      <TicketList
        state={stateOfView('pending_sharing_approvals')}
        currentUserId={ME}
        organizationsExist={false}
      />,
    );

    await screen.findAllByRole('link', { name: 'Ticket 1' });
    const table = screen.getByRole('table');
    // The actions sit in the title cell, never in a column behind horizontal scrolling (QA).
    const titleCell = within(table).getByRole('link', { name: 'Ticket 1' }).closest('td');
    expect(titleCell).not.toBeNull();
    expect(within(titleCell!).getByRole('button', { name: 'Approve sharing' })).toBeDefined();
    expect(within(table).getAllByRole('button', { name: 'Approve sharing' })).toHaveLength(1);
    expect(within(table).getAllByRole('button', { name: 'Refuse sharing' })).toHaveLength(1);
    // The actions shrink and wrap their labels inside the cell in every language, and grow with
    // the lines also at the compact desktop size (#296).
    for (const name of ['Approve sharing', 'Refuse sharing']) {
      const action = within(titleCell!).getByRole('button', { name });
      expect(action.className.split(' ')).toEqual(
        expect.arrayContaining([
          'shrink',
          'whitespace-normal',
          'wrap-anywhere',
          'h-auto',
          'min-h-control-sm',
        ]),
      );
      expect(action.className.split(' ')).not.toContain('shrink-0');
    }
  });

  describe('a decided sharing request (#719 step 4b2a)', () => {
    const pending = (number: number) =>
      ticket(number, {
        sharingRequest: 'pending',
        allowedActions: ['read', 'approve_sharing', 'reject_sharing'],
      });

    function renderApprovals() {
      renderInApp(
        <TicketList
          state={stateOfView('pending_sharing_approvals')}
          currentUserId={ME}
          organizationsExist={false}
        />,
      );
      renderAnnouncer();
    }

    it('says the approval and gives the focus to the next request, without a toast', async () => {
      answerList([pending(1), pending(2)]);
      fake.on('POST /api/v1/tickets/{ticketId}/sharing/approve', {
        data: { ...pending(1), visibility: 'all_customers', sharingRequest: 'none', version: 4 },
      });
      const events = userEvent.setup();
      renderApprovals();

      await screen.findAllByRole('link', { name: 'Ticket 1' });
      const table = screen.getByRole('table');
      await events.click(within(table).getAllByRole('button', { name: 'Approve sharing' })[0]!);
      const dialog = await screen.findByRole('alertdialog');
      // The approved ticket leaves the view when the list is read again.
      answerList([pending(2)]);
      await events.click(within(dialog).getByRole('button', { name: 'Share with all customers' }));

      await waitFor(() => expect(announced()).toMatch(/ERP-1/));
      await waitFor(() =>
        expect(document.activeElement).toBe(
          within(screen.getByRole('table')).getByRole('button', { name: 'Approve sharing' }),
        ),
      );
      expect(toastAdd).not.toHaveBeenCalled();
    });

    // Review of #785, §18 situation map question 26: a colleague decided first; the refusal stays in
    // the confirmation, which the list does not take away with its row until it closes.
    it('says inside that a colleague decided first, and drops the request on Close', async () => {
      answerList([pending(1), pending(2)]);
      fake.on('POST /api/v1/tickets/{ticketId}/sharing/approve', {
        status: 409,
        error: {
          type: 'about:blank',
          title: 'x',
          status: 409,
          code: 'ticket.sharing_not_pending',
        },
      });
      const events = userEvent.setup();
      renderApprovals();

      await screen.findAllByRole('link', { name: 'Ticket 1' });
      await events.click(
        within(screen.getByRole('table')).getAllByRole('button', { name: 'Approve sharing' })[0]!,
      );
      const dialog = await screen.findByRole('alertdialog');
      answerList([pending(2)]);
      await events.click(within(dialog).getByRole('button', { name: 'Share with all customers' }));

      expect((await findFocusedFormError(dialog)).textContent).toBe(
        'This sharing request has already been decided.',
      );
      expect(within(dialog).queryByRole('button', { name: 'Share with all customers' })).toBeNull();
      expect(
        screen.getAllByRole('link', { name: 'Ticket 1', hidden: true }).length,
      ).toBeGreaterThan(0);
      await events.click(within(dialog).getByRole('button', { name: 'Close' }));

      await waitFor(() =>
        expect(screen.queryAllByRole('link', { name: 'Ticket 1' })).toHaveLength(0),
      );
      await waitFor(() =>
        expect(document.activeElement).toBe(
          within(screen.getByRole('table')).getByRole('button', { name: 'Approve sharing' }),
        ),
      );
      expect(toastAdd).not.toHaveBeenCalled();
    });

    it('gives the focus back to Approve sharing after Escape', async () => {
      answerList([pending(1)]);
      const events = userEvent.setup();
      renderApprovals();

      await screen.findAllByRole('link', { name: 'Ticket 1' });
      const approve = within(screen.getByRole('table')).getByRole('button', {
        name: 'Approve sharing',
      });
      await events.click(approve);
      await screen.findByRole('alertdialog');
      await events.keyboard('{Escape}');

      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
      await waitFor(() => expect(document.activeElement).toBe(approve));
    });
  });

  it('keeps the loaded rows when Show more fails and shows the error above it (#434)', async () => {
    fake.on('GET /api/v1/tickets', laterPagesFail([ticket(1)]));
    fake.on('GET /api/v1/projects', { data: { items: [], nextCursor: null } });
    const events = userEvent.setup();
    renderInApp(
      <TicketList
        state={stateOfView('my_open_tickets')}
        currentUserId={ME}
        organizationsExist={false}
      />,
    );

    await events.click(await screen.findByRole('button', { name: 'Show more' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('The tickets could not be loaded.');
    expect(within(screen.getByRole('table')).getByRole('link', { name: 'Ticket 1' })).toBeDefined();
    expect(loadMoreItems(document.body.innerHTML)).toEqual(['a', 'a']);
    expect(alert.compareDocumentPosition(screen.getByRole('button', { name: 'Show more' }))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('shows the wait and Try again for a refused read, never Reload page (#433, #719)', async () => {
    answerList([ticket(1)]);
    refuseTickets();
    const events = userEvent.setup();
    renderInApp(
      <TicketList state={stateOfView('triage')} currentUserId={ME} organizationsExist={false} />,
    );

    await expectRateLimitedAlert(null);
    expect(screen.queryByRole('table')).toBeNull();
    // Reload page would drop the filters typed into the page; Try again reads the tickets again,
    // and the first ticket takes the focus from the button that goes (#608).
    // jsdom has no layout: the table is what a tablet shows, the cards are hidden.
    const layout = vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(function (
      this: HTMLElement,
    ) {
      return (this.closest('table') === null ? [] : [new DOMRect()]) as unknown as DOMRectList;
    });
    fake.client.GET.mockImplementation(answerRoute);
    await events.click(screen.getByRole('button', { name: 'Try again' }));
    const table = await screen.findByRole('table');
    await waitFor(() =>
      expect(document.activeElement).toBe(within(table).getByRole('link', { name: 'Ticket 1' })),
    );
    layout.mockRestore();
  });

  it('keeps the error of new filters over the tickets of the old ones while Try again reads them (#608)', async () => {
    renderAnnouncer();
    answerList([ticket(1)]);
    const events = userEvent.setup();
    /** The list whose state changes while it stays, as the view picker changes it. */
    function Views() {
      const [view, setView] = useState<'my_open_tickets' | 'triage'>('my_open_tickets');
      return (
        <>
          <button type="button" onClick={() => setView('triage')}>
            Triage
          </button>
          <TicketList state={stateOfView(view)} currentUserId={ME} organizationsExist={false} />
        </>
      );
    }
    renderInApp(<Views />);
    await screen.findAllByRole('link', { name: 'Ticket 1' });

    refuseTickets();
    await events.click(screen.getByRole('button', { name: 'Triage' }));
    const alert = await screen.findByRole('alert');
    const reply = fake.hold('GET /api/v1/tickets');
    fake.client.GET.mockImplementation(answerRoute);
    const tryAgain = screen.getByRole('button', { name: 'Try again' });
    await events.click(tryAgain);

    // `keepPreviousData` holds the tickets of the old view meanwhile: never shown under the new one.
    await expectPending(tryAgain, 'Try again', 'Trying again…');
    expect(screen.getByRole('alert')).toBe(alert);
    expect(screen.queryByRole('link', { name: 'Ticket 1' })).toBeNull();
    reply({ data: { items: [ticket(2)], nextCursor: null } });
    expect(await screen.findAllByRole('link', { name: 'Ticket 2' })).not.toHaveLength(0);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the wait above Show more for a refused later page, without Reload page (#433)', async () => {
    answerList([]);
    fake.on('GET /api/v1/tickets', { data: { items: [ticket(1)], nextCursor: 'next' } });
    refuseTickets({ laterPages: true });
    const events = userEvent.setup();
    renderInApp(
      <TicketList
        state={stateOfView('my_open_tickets')}
        currentUserId={ME}
        organizationsExist={false}
      />,
    );

    await events.click(await screen.findByRole('button', { name: 'Show more' }));

    // Show more tries the page again and keeps the loaded rows (#434).
    await expectRateLimitedAlert(null);
    expect(within(screen.getByRole('table')).getByRole('link', { name: 'Ticket 1' })).toBeDefined();
  });

  it('shows its own message for another failure of the first read (#433)', async () => {
    answerList([]);
    fake.on('GET /api/v1/tickets', { status: 500, error: {} });
    renderInApp(
      <TicketList
        state={stateOfView('my_open_tickets')}
        currentUserId={ME}
        organizationsExist={false}
      />,
    );

    expect((await screen.findByRole('alert')).textContent).toBe('The tickets could not be loaded.');
  });

  it('keeps the rows of the last filters while the next ones load (#279)', async () => {
    answerList([ticket(1)]);
    const before = withFilters(stateOfView('triage'), { priority: ['high'] });
    const after = withFilters(stateOfView('triage'), { priority: ['high', 'low'] });
    function Harness() {
      const [state, setState] = useState(before);
      return (
        <>
          <button type="button" onClick={() => setState(after)}>
            Next filters
          </button>
          <TicketList state={state} currentUserId={ME} organizationsExist={false} />
        </>
      );
    }
    renderInApp(<Harness />);
    await screen.findAllByRole('link', { name: 'Ticket 1' });

    let answer: (reply: unknown) => void = () => undefined;
    fake.client.GET.mockImplementationOnce(
      () => new Promise((resolve) => (answer = resolve)) as never,
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Next filters' }));

    // The next page is on its way (the stand-in answers later, unrecorded): the rows stay, the
    // results are marked busy.
    await waitFor(() => {
      const [path, init] = fake.client.GET.mock.lastCall ?? [];
      expect(path).toBe('/api/v1/tickets');
      expect(init).toMatchObject({ params: { query: { priority: ['high', 'low'] } } });
    });
    expect(screen.getAllByRole('link', { name: 'Ticket 1' }).length).toBeGreaterThan(0);
    expect(screen.getByRole('table').closest('[aria-busy]')?.getAttribute('aria-busy')).toBe(
      'true',
    );

    answer({
      data: { items: [ticket(2)], nextCursor: null },
      response: new Response(null, { status: 200 }),
    });
    await screen.findAllByRole('link', { name: 'Ticket 2' });
    expect(screen.queryByRole('link', { name: 'Ticket 1' })).toBeNull();
  });
});
