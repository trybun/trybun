// @vitest-environment jsdom
import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { EndUserTicket } from '@trybun/contracts/tickets';
import type { ComponentProps } from 'react';
import { onlineManager } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { attachmentResponse } from '../../../../test/factories/attachment.factory.js';
import { createFakeApiClient, laterPagesFail } from '../../../../test/dom/fake-api-client.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { rateLimitedResult } from '../../../../test/factories/rate-limited.factory.js';
import { loadMoreItems } from '../../../../test/query-state.js';
import { personReference } from '../../../../test/factories/person.factory.js';
import { announced, expectPending, renderAnnouncer } from '../../../../test/dom/pending.js';

const api = vi.hoisted((): { current: unknown } => ({ current: undefined }));
vi.mock('../../../lib/api-client/browser-api-client.js', () => ({
  get browserApiClient() {
    return api.current;
  },
}));
// `replace` is a prop of the Next.js link only.
vi.mock('next/link', () => ({
  default: (props: ComponentProps<'a'> & { replace?: boolean }) => {
    const anchorProps = { ...props };
    delete anchorProps.replace;
    return <a {...anchorProps} />;
  },
}));
const refresh = vi.hoisted(() => vi.fn());
vi.mock('next/navigation.js', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh }),
  usePathname: () => '/portal',
  useSearchParams: () => new URLSearchParams(),
}));
const toastAdd = vi.hoisted(() => vi.fn());
vi.mock('@trybun/ui/components/toast', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@trybun/ui/components/toast')>()),
  toast: { add: toastAdd },
}));

const { MyTicketsList } = await import('./my-tickets-list.js');
const { PortalProjectList } = await import('../../portal/components/portal-project-list.js');
const { TicketView } = await import('./ticket-view.js');
const { ResolutionConfirmation } = await import('./resolution-confirmation.js');

/** Events as the items of a ticket's timeline (S1-12 Q11). */
function asTimeline(events: readonly object[]) {
  return events.map((event) => ({ type: 'event' as const, event }));
}

const fake = createFakeApiClient();
api.current = fake.client;
const answerRoute = fake.client.GET.getMockImplementation()!;

/**
 * Refuses the reads of `path` – only those of a later page with `laterPages` – with `429` and its
 * `Retry-After: 45` (§14.4); every other read answers its route.
 */
function refuse(path: string, { laterPages = false } = {}) {
  fake.client.GET.mockImplementation((route: string, init?: unknown) =>
    route === path &&
    (!laterPages ||
      (init as { params?: { query?: { cursor?: string } } }).params?.query?.cursor !== undefined)
      ? rateLimitedResult()
      : answerRoute(route, init),
  );
}

/** The notice of a refused read (#433): its heading level, the wait and **Reload page** or none. */
async function expectRateLimitedAlert(level: number, reloadHref: string | null) {
  const alert = await screen.findByRole('alert');
  expect(within(alert).getByRole('heading', { level }).textContent).toBe('Too many requests');
  expect(alert.textContent).toContain('Try again in 45 seconds.');
  // Never only the generic message of the error code.
  expect(alert.textContent).not.toContain('Too many requests. Wait a moment and try again.');
  const reload = within(alert).queryByRole('link', { name: 'Reload page' });
  expect(reload?.getAttribute('href') ?? null).toBe(reloadHref);
}

const IMAGE_ID = '0199a3f0-0000-7000-8000-0000000000a1';
const PROJECT = { id: '0199a3f0-0000-7000-8000-000000000010', key: 'CP', name: 'Customer portal' };

function ticket(overrides: Partial<EndUserTicket> = {}): EndUserTicket {
  return {
    id: '0199a3f0-0000-7000-8000-000000000020',
    projectId: PROJECT.id,
    project: PROJECT,
    number: 7,
    identifier: 'CP-7',
    title: 'Wrong VAT rate',
    description: 'The invoice shows **23%**.',
    requester: personReference({
      id: '0199a3f0-0000-7000-8000-000000000030',
      displayName: 'Celina Customer',
    }),
    version: 3,
    createdAt: '2026-11-02T09:00:00.000Z',
    updatedAt: '2026-11-03T09:00:00.000Z',
    allowedActions: ['read'],
    publicStatus: 'in_progress',
    waitingReason: null,
    duplicateOf: null,
    visibility: 'only_me',
    sharingRequest: 'none',
    descriptionEditedAt: null,
    publicStatusDescription: 'testing',
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
  fake.reset();
  fake.client.GET.mockImplementation(answerRoute);
  toastAdd.mockClear();
  onlineManager.setOnline(true);
});

describe('MyTicketsList', () => {
  it('says the tickets are loading until the read settles, never the empty state (#428)', async () => {
    const answer = fake.hold('GET /api/v1/tickets');
    renderInApp(<MyTicketsList />);

    expect((await screen.findByRole('status')).textContent).toBe('Loading your tickets…');
    expect(screen.queryByText("You haven't created any tickets yet.")).toBeNull();

    answer({ data: { items: [ticket()], nextCursor: null } });
    expect(await screen.findByText('Wrong VAT rate')).toBeDefined();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('says the read waits for the connection while the browser is offline (#428)', async () => {
    fake.on('GET /api/v1/tickets', { data: { items: [ticket()], nextCursor: null } });
    onlineManager.setOnline(false);
    renderInApp(<MyTicketsList />);

    // TanStack Query pauses the read until the connection returns.
    expect((await screen.findByRole('status')).textContent).toBe(
      "You're offline – loading resumes when the connection returns.",
    );
    expect(fake.callsTo('GET /api/v1/tickets')).toHaveLength(0);

    onlineManager.setOnline(true);
    expect(await screen.findByText('Wrong VAT rate')).toBeDefined();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('lists the tickets awaiting a reply first, under their own heading, with their projects', async () => {
    fake.on('GET /api/v1/tickets', {
      data: {
        items: [
          ticket({
            id: '0199a3f0-0000-7000-8000-000000000021',
            identifier: 'CP-8',
            title: 'Confirm me',
            publicStatus: 'awaiting_reply',
            publicStatusDescription: 'confirmation_needed',
          }),
          ticket(),
        ],
        nextCursor: null,
      },
    });
    renderInApp(<MyTicketsList />);

    const awaiting = await screen.findByRole('region', { name: 'Awaiting your reply' });
    expect(within(awaiting).getByText('Confirm me')).toBeDefined();
    // The heading and the badge, which carries an icon besides its colour (§13.4).
    expect(within(awaiting).getAllByText('Awaiting your reply')).toHaveLength(2);
    const others = screen.getByRole('region', { name: 'Other tickets' });
    expect(within(others).getByText('Wrong VAT rate')).toBeDefined();
    expect(within(others).getByText(/Customer portal/)).toBeDefined();
    expect(fake.callsTo('GET /api/v1/tickets')[0]?.init).toMatchObject({
      params: { query: { involvement: 'mine' } },
    });
  });

  it('shows the empty state of the whole page with its action (#719 step 3c)', async () => {
    fake.on('GET /api/v1/tickets', { data: { items: [], nextCursor: null } });
    renderInApp(<MyTicketsList emptyAction={<button type="button">Create ticket</button>} />);

    expect(await screen.findByRole('heading', { level: 2, name: 'No tickets' })).toBeDefined();
    expect(
      screen.getByText(
        'The tickets you create appear here, with their state and the team’s replies.',
      ),
    ).toBeDefined();
    expect(screen.getByRole('button', { name: 'Create ticket' })).toBeDefined();
  });

  it('says when the person has no tickets, in the small section of the project home', async () => {
    fake.on('GET /api/v1/tickets', { data: { items: [], nextCursor: null } });
    renderInApp(<MyTicketsList projectId={PROJECT.id} limit={10} />);

    expect(await screen.findByText("You haven't created any tickets yet.")).toBeDefined();
    expect(fake.callsTo('GET /api/v1/tickets')[0]?.init).toMatchObject({
      params: { query: { involvement: 'mine', projectId: PROJECT.id, limit: 10 } },
    });
  });

  it('offers Try again with the first tickets when their read again fails, though it offers no Show more (#620)', async () => {
    fake.on('GET /api/v1/tickets', { data: { items: [ticket()], nextCursor: 'next' } });
    const { client } = renderInApp(<MyTicketsList projectId={PROJECT.id} limit={10} />);
    await screen.findByText('Wrong VAT rate');

    fake.on('GET /api/v1/tickets', { status: 500, error: {} });
    await client.invalidateQueries({ queryKey: ['tickets'] });

    expect(
      await screen.findByText('The list could not be refreshed. It may be out of date.'),
    ).toBeDefined();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Wrong VAT rate')).toBeDefined();
  });

  it.each([
    [undefined, 2],
    [3, 3],
  ] as const)(
    'shows the wait and Try again for a refused read at heading level %s, never Reload page (#433, #719)',
    async (headingLevel, level) => {
      refuse('/api/v1/tickets');
      renderInApp(<MyTicketsList {...(headingLevel === undefined ? {} : { headingLevel })} />);

      // At the level of the headings of its groups, in their place.
      await expectRateLimitedAlert(level, null);
      expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    },
  );
});

describe('PortalProjectList', () => {
  it('says the projects are loading until the read settles, never an empty grid (#428)', async () => {
    const answer = fake.hold('GET /api/v1/projects');
    renderInApp(<PortalProjectList />);

    expect((await screen.findByRole('status')).textContent).toBe('Loading your projects…');
    expect(screen.queryByRole('list')).toBeNull();

    answer({
      data: {
        items: [{ ...PROJECT, state: 'active', allowedActions: ['read'] }],
        nextCursor: null,
      },
    });
    expect(await screen.findByRole('link', { name: 'Customer portal' })).toBeDefined();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows the empty state when the browser reads no projects, after a failed prefetch (#428)', async () => {
    fake.on('GET /api/v1/projects', { data: { items: [], nextCursor: null } });
    renderInApp(<PortalProjectList />);

    // The heading continues the outline below the `h1` of the page.
    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: "You don't have access to any project yet",
      }),
    ).toBeDefined();
    expect(screen.getByText('Ask the person who invited you to add you to one.')).toBeDefined();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('offers My tickets in the empty state the browser shows, as the page of the server does (#719 step 3c)', async () => {
    fake.on('GET /api/v1/projects', { data: { items: [], nextCursor: null } });
    fake.on('GET /api/v1/tickets', { data: { items: [ticket()], nextCursor: null } });
    renderInApp(<PortalProjectList />);

    expect(
      (await screen.findByRole('link', { name: 'Go to my tickets' })).getAttribute('href'),
    ).toBe('/portal/tickets');
  });
});

describe('when Show more fails (#434)', () => {
  it('keeps the loaded tickets of My tickets and shows the error above Show more', async () => {
    fake.on('GET /api/v1/tickets', laterPagesFail([ticket()]));
    const events = userEvent.setup();
    renderInApp(<MyTicketsList />);

    await events.click(await screen.findByRole('button', { name: 'Show more tickets' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Something went wrong. Try again later.');
    expect(screen.getByText('Wrong VAT rate')).toBeDefined();
    expect(loadMoreItems(document.body.innerHTML)).toEqual(['a[list-row]']);
    expect(
      alert.compareDocumentPosition(screen.getByRole('button', { name: 'Show more tickets' })),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('keeps the loaded projects of the portal and shows the error above Show more', async () => {
    fake.on(
      'GET /api/v1/projects',
      laterPagesFail([{ ...PROJECT, state: 'active', allowedActions: ['read'] }]),
    );
    const events = userEvent.setup();
    renderInApp(<PortalProjectList />);

    await events.click(await screen.findByRole('button', { name: 'Show more projects' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Something went wrong. Try again later.');
    expect(screen.getByRole('link', { name: 'Customer portal' })).toBeDefined();
    expect(loadMoreItems(document.body.innerHTML)).toEqual(['a[list-row]']);
    expect(
      alert.compareDocumentPosition(screen.getByRole('button', { name: 'Show more projects' })),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});

describe('when a read is refused with 429 (#433)', () => {
  it('shows the wait above Show more of My tickets, without Reload page', async () => {
    fake.on('GET /api/v1/tickets', { data: { items: [ticket()], nextCursor: 'next' } });
    refuse('/api/v1/tickets', { laterPages: true });
    const events = userEvent.setup();
    renderInApp(<MyTicketsList />);

    await events.click(await screen.findByRole('button', { name: 'Show more tickets' }));

    // Show more tries the page again and keeps the loaded tickets (#434).
    await expectRateLimitedAlert(2, null);
    expect(screen.getByText('Wrong VAT rate')).toBeDefined();
  });

  it('shows the wait and Try again in place of the projects of the portal, never Reload page (#719)', async () => {
    refuse('/api/v1/projects');
    renderInApp(<PortalProjectList />);

    // `h2` under the `h1` of the portal.
    await expectRateLimitedAlert(2, null);
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('shows the wait above Show more of the projects, without Reload page', async () => {
    fake.on('GET /api/v1/projects', {
      data: { items: [{ ...PROJECT, state: 'active', allowedActions: ['read'] }], nextCursor: 'n' },
    });
    refuse('/api/v1/projects', { laterPages: true });
    const events = userEvent.setup();
    renderInApp(<PortalProjectList />);

    await events.click(await screen.findByRole('button', { name: 'Show more projects' }));

    await expectRateLimitedAlert(2, null);
    expect(screen.getByRole('link', { name: 'Customer portal' })).toBeDefined();
  });

  it('shows the wait and Reload page in place of a ticket', async () => {
    refuse('/api/v1/tickets');
    renderInApp(<TicketView attachmentMaxSizeMb={25} identifier="CP-7" />);

    // `h1`, as it stands in for the whole view and its title.
    await expectRateLimitedAlert(1, '/portal');
  });
});

describe('TicketView', () => {
  function answerTicket(value: EndUserTicket) {
    fake.on('GET /api/v1/tickets', { data: { items: [value], nextCursor: null } });
    fake.on('GET /api/v1/tickets/{ticketId}', { data: value });
    fake.on('GET /api/v1/projects/{projectId}', {
      data: { ...PROJECT, state: 'active', allowedActions: ['read', 'create_ticket'] },
    });
    fake.on('GET /api/v1/tickets/{ticketId}/timeline', {
      data: {
        items: asTimeline([
          {
            id: '0199a3f0-0000-7000-8000-000000000040',
            type: 'status_changed',
            data: { from: 'received', to: 'in_progress' },
            actor: { id: '0199a3f0-0000-7000-8000-000000000041', displayName: 'Dorota Developer' },
            automaticSource: null,
            createdAt: '2026-11-02T12:00:00.000Z',
          },
        ]),
        nextCursor: null,
      },
    });
    fake.on('GET /api/v1/tickets/{ticketId}/attachments', {
      data: { items: [], nextCursor: null },
    });
  }

  it('keeps a shown ticket when a later read of it is refused (#433)', async () => {
    answerTicket(ticket());
    const { client } = renderInApp(<TicketView attachmentMaxSizeMb={25} identifier="CP-7" />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Wrong VAT rate' })).toBeDefined();
    refuse('/api/v1/tickets');

    // The ticket is read again, e.g. after a refused comment (`onSettled` of its mutations).
    await act(() => client.refetchQueries({ queryKey: ['tickets'] }));

    expect(client.getQueryState(['tickets', 'detail', 'CP-7'])?.status).toBe('error');

    expect(screen.getByRole('heading', { level: 1, name: 'Wrong VAT rate' })).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'Too many requests' })).toBeNull();
  });

  it('refreshes the page when a shown ticket is gone, so it shows the not-found page (§18.5)', async () => {
    answerTicket(ticket());
    const { client } = renderInApp(<TicketView attachmentMaxSizeMb={25} identifier="CP-7" />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Wrong VAT rate' })).toBeDefined();
    refresh.mockClear();
    // The organization lost the access meanwhile (§7.3).
    fake.on('GET /api/v1/tickets', { data: { items: [], nextCursor: null } });

    await act(() => client.refetchQueries({ queryKey: ['tickets'] }));

    expect(refresh).toHaveBeenCalled();
    expect(screen.queryByRole('heading', { name: 'Wrong VAT rate' })).toBeNull();
  });

  it('shows the attachments, the images of the description and the file events (S1-08)', async () => {
    const value = ticket({
      description: `Look:\n\n![screenshot.png](/api/v1/attachments/${IMAGE_ID}/content)`,
    });
    answerTicket(value);
    const image = attachmentResponse({
      id: IMAGE_ID,
      fileName: 'screenshot.png',
      contentType: 'image/png',
      isImage: true,
      status: 'available',
      ticketId: value.id,
      allowedActions: ['read', 'delete'],
    });
    fake.on('GET /api/v1/tickets/{ticketId}/attachments', {
      data: { items: [image], nextCursor: null },
    });
    fake.on('GET /api/v1/attachments', { data: { items: [image], nextCursor: null } });
    const anna = { id: '0199a3f0-0000-7000-8000-000000000042', displayName: 'Anna' };
    fake.on('GET /api/v1/tickets/{ticketId}/timeline', {
      data: {
        items: asTimeline([
          {
            id: '0199a3f0-0000-7000-8000-000000000043',
            type: 'attachment_added',
            data: { from: null, to: { id: IMAGE_ID, displayName: 'screenshot.png' } },
            actor: anna,
            automaticSource: null,
            createdAt: '2026-11-02T12:00:00.000Z',
          },
          {
            id: '0199a3f0-0000-7000-8000-000000000044',
            type: 'attachment_deleted',
            data: { from: { id: IMAGE_ID, displayName: 'log.txt' }, to: null },
            actor: anna,
            automaticSource: null,
            createdAt: '2026-11-02T13:00:00.000Z',
          },
        ]),
        nextCursor: null,
      },
    });
    renderInApp(<TicketView attachmentMaxSizeMb={25} identifier="CP-7" />);

    const attachments = await screen.findByRole('region', { name: 'Attachments' });
    expect(
      within(attachments).getByRole('link', { name: 'screenshot.png (opens in a new tab)' }),
    ).toBeDefined();
    expect(
      within(attachments).getByRole('button', { name: 'Delete screenshot.png' }),
    ).toBeDefined();
    // The description shows the available image of the ticket inline (§13.3).
    const description = screen.getByRole('region', { name: 'Description' });
    expect(
      (await within(description).findByRole('img', { name: 'screenshot.png' })).getAttribute('src'),
    ).toBe(`/api/v1/attachments/${IMAGE_ID}/content`);
    expect(fake.callsTo('GET /api/v1/attachments')[0]?.init).toMatchObject({
      params: { query: { id: [IMAGE_ID] } },
    });
    expect(await screen.findByText('Anna added the file screenshot.png')).toBeDefined();
    expect(screen.getByText('Anna deleted the file log.txt')).toBeDefined();
  });

  it('shows the public status with its description and the public timeline (§4.2, §4.5)', async () => {
    answerTicket(ticket());
    renderInApp(<TicketView attachmentMaxSizeMb={25} identifier="CP-7" />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Wrong VAT rate' })).toBeDefined();
    expect(screen.getByText('We are testing the solution')).toBeDefined();
    expect(screen.getByText('Celina Customer created the ticket')).toBeDefined();
    // The status of the event is its badge (§18.2).
    const change = await waitFor(() => {
      const found = [...document.querySelectorAll('[data-load-more-item]')].find(
        (mark) => mark.textContent === 'Status changed to In progress',
      );
      expect(found).toBeDefined();
      return found;
    });
    expect(change?.querySelector('[data-slot="badge"]')?.textContent).toBe('In progress');
    expect(screen.getByText(/Dorota Developer/)).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'Is your problem solved?' })).toBeNull();
  });

  // S1-11: the visibility, the state of a sharing request and its withdrawal (§5.2, §5.3).
  it('says that a choice of All customers only asks the team (#719 step 4b2a)', async () => {
    const events = userEvent.setup();
    const own = ticket({
      visibility: 'my_organization',
      sharingRequest: 'none',
      allowedActions: ['read', 'update', 'set_visibility_only_me', 'set_visibility_all_customers'],
    });
    answerTicket(own);
    fake.on('PUT /api/v1/tickets/{ticketId}/visibility', {
      data: { ...own, sharingRequest: 'pending', version: 4 },
    });
    renderInApp(<TicketView attachmentMaxSizeMb={25} identifier="CP-7" />);
    renderAnnouncer();

    await events.click(await screen.findByRole('radio', { name: 'All customers' }));

    // The warning of the choice and the outcome, in one message (§18 situation map, question 16).
    await waitFor(() =>
      expect(announced()).toBe(
        'Make sure the description and attachments contain no confidential data. Waiting for the team to share this ticket with all customers.',
      ),
    );
    expect(toastAdd).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'success' }));
  });

  // The error is linked to the group of the choice, as GOV.UK links it to its fieldset: Base UI puts
  // `aria-describedby` on the `radiogroup` (§18 situation map, A1).
  it('shows the saved visibility again with the error under the choice when it is refused', async () => {
    const events = userEvent.setup();
    const own = ticket({
      visibility: 'my_organization',
      sharingRequest: 'none',
      allowedActions: ['read', 'update', 'set_visibility_only_me', 'set_visibility_all_customers'],
    });
    answerTicket(own);
    fake.on('PUT /api/v1/tickets/{ticketId}/visibility', {
      status: 412,
      error: {
        type: 'about:blank',
        title: 'Precondition failed',
        status: 412,
        code: 'request.precondition_failed',
      },
    });
    renderInApp(<TicketView attachmentMaxSizeMb={25} identifier="CP-7" />);
    renderAnnouncer();

    await events.click(await screen.findByRole('radio', { name: 'Only me' }));

    const group = screen.getByRole('radiogroup');
    await waitFor(() => expect(group.getAttribute('aria-describedby')).not.toBeNull());
    const error = document.getElementById(group.getAttribute('aria-describedby')!)!;
    expect(error.closest('[data-slot="control-error"]')).not.toBeNull();
    await waitFor(() => expect(announced()).toBe(error.textContent));
    await waitFor(() =>
      expect(
        screen.getByRole('radio', { name: 'My organization' }).getAttribute('aria-checked'),
      ).toBe('true'),
    );
    expect(toastAdd).not.toHaveBeenCalled();
  });

  it('shows a pending request as All customers and withdraws it', async () => {
    const events = userEvent.setup();
    const pending = ticket({
      visibility: 'my_organization',
      sharingRequest: 'pending',
      allowedActions: [
        'read',
        'update',
        'set_visibility_only_me',
        'set_visibility_my_organization',
      ],
    });
    answerTicket(pending);
    fake.on('PUT /api/v1/tickets/{ticketId}/visibility', {
      data: { ...pending, sharingRequest: 'none', version: 4 },
    });
    renderInApp(<TicketView attachmentMaxSizeMb={25} identifier="CP-7" />);

    expect(await screen.findByText('Visible to: My organization')).toBeDefined();
    expect(
      screen.getByText('Waiting for the team to share this ticket with all customers.'),
    ).toBeDefined();
    expect(screen.getByRole('radio', { name: 'All customers' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    await events.click(screen.getByRole('radio', { name: 'Only me' }));

    await waitFor(() =>
      expect(fake.callsTo('PUT /api/v1/tickets/{ticketId}/visibility')[0]?.init).toMatchObject({
        body: { visibility: 'only_me' },
        headers: { 'If-Match': 'W/"3"' },
      }),
    );
    // The choice keeps the focus, and the waiting text leaves: no toast (#719 step 4b2a).
    await waitFor(() =>
      expect(
        screen.queryByText('Waiting for the team to share this ticket with all customers.'),
      ).toBeNull(),
    );
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Only me' }));
    expect(toastAdd).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'success' }));
  });

  it('shows a refusal without a control, and that the organization still sees the ticket', async () => {
    answerTicket(
      ticket({
        visibility: 'my_organization',
        sharingRequest: 'rejected',
        allowedActions: ['read'],
      }),
    );
    renderInApp(<TicketView attachmentMaxSizeMb={25} identifier="CP-7" />);

    expect(
      await screen.findByText(
        'The team did not share this ticket with all customers. Your organization can still see it.',
      ),
    ).toBeDefined();
    expect(screen.queryByRole('radiogroup')).toBeNull();
  });

  it('shows Shared with everyone and a hidden customer as Customer (§5.2, §5.4)', async () => {
    answerTicket(
      ticket({ visibility: 'all_customers', requester: null, allowedActions: ['read'] }),
    );
    fake.on('GET /api/v1/tickets/{ticketId}/timeline', {
      data: {
        items: asTimeline([
          {
            id: '0199a3f0-0000-7000-8000-000000000042',
            type: 'attachment_added',
            data: { from: null, to: { id: IMAGE_ID, displayName: 'log.txt' } },
            actor: null,
            automaticSource: null,
            createdAt: '2026-11-02T12:00:00.000Z',
          },
          {
            id: '0199a3f0-0000-7000-8000-000000000043',
            type: 'sharing_approved',
            data: null,
            actor: { id: '0199a3f0-0000-7000-8000-000000000041', displayName: 'Dorota Developer' },
            automaticSource: null,
            createdAt: '2026-11-02T13:00:00.000Z',
          },
        ]),
        nextCursor: null,
      },
    });
    renderInApp(<TicketView attachmentMaxSizeMb={25} identifier="CP-7" />);

    expect(await screen.findByText('Shared with everyone')).toBeDefined();
    expect(screen.getByText(/^Customer added the file log\.txt/)).toBeDefined();
    expect(screen.getByText('Customer created the ticket')).toBeDefined();
  });

  const waitingTicket = () =>
    ticket({
      publicStatus: 'awaiting_reply',
      waitingReason: 'confirmation',
      publicStatusDescription: 'confirmation_needed',
      allowedActions: ['read', 'confirm_resolution'],
    });

  it.each([
    ['solved', 'Yes, solved', 'Thank you. The ticket is resolved.'],
    ['not_solved', 'No, still a problem', 'Thank you. The team continues working on the ticket.'],
  ] as const)(
    'thanks for the answer %s in place of the question, with the focus, although the ticket read again no longer asks (§4.3, §18 A7)',
    async (_answer, button, message) => {
      const events = userEvent.setup();
      answerTicket(waitingTicket());
      fake.on('POST /api/v1/tickets/{ticketId}/resolution-confirmation', () => {
        // The ticket read again after the answer no longer offers it.
        answerTicket(ticket({ publicStatus: 'resolved', publicStatusDescription: 'resolved' }));
        return { data: ticket() };
      });
      renderInApp(<TicketView attachmentMaxSizeMb={25} identifier="CP-7" />);

      await events.click(await screen.findByRole('button', { name: button }));

      const thanks = await screen.findByText(message);
      await waitFor(() => expect(document.activeElement).toBe(thanks));
      await waitFor(() =>
        expect(fake.callsTo('GET /api/v1/tickets/{ticketId}').length).toBeGreaterThan(1),
      );
      // The thanks stays after the reading, with the focus; the question has gone, and no toast
      // says it again.
      expect(document.activeElement).toBe(screen.getByText(message));
      expect(screen.queryByRole('heading', { name: 'Is your problem solved?' })).toBeNull();
      expect(screen.queryByRole('button', { name: button })).toBeNull();
      expect(toastAdd).not.toHaveBeenCalled();
    },
  );

  it('shows a late answer in place of the question, with the focus (§4.3, §18 A7)', async () => {
    const events = userEvent.setup();
    answerTicket(waitingTicket());
    fake.on('POST /api/v1/tickets/{ticketId}/resolution-confirmation', () => {
      // The team answered first: the ticket read again no longer asks.
      answerTicket(ticket({ publicStatus: 'resolved', publicStatusDescription: 'resolved' }));
      return {
        status: 409,
        error: {
          type: 'about:blank',
          title: 'Conflict',
          status: 409,
          code: 'ticket.resolution_confirmation_not_pending',
        },
      };
    });
    renderInApp(<TicketView attachmentMaxSizeMb={25} identifier="CP-7" />);

    await events.click(await screen.findByRole('button', { name: 'Yes, solved' }));

    const notice = await screen.findByText('This ticket no longer waits for your confirmation.');
    await waitFor(() => expect(document.activeElement).toBe(notice));
    expect(toastAdd).not.toHaveBeenCalled();
    expect(
      fake.callsTo('POST /api/v1/tickets/{ticketId}/resolution-confirmation')[0]?.init,
    ).toMatchObject({ body: { answer: 'solved' } });
  });

  it('shows another failure under the answers, which stay with the focus (§18 A7)', async () => {
    const events = userEvent.setup();
    answerTicket(waitingTicket());
    fake.on('POST /api/v1/tickets/{ticketId}/resolution-confirmation', {
      status: 500,
      error: { type: 'about:blank', title: 'Internal Server Error', status: 500 },
    });
    renderInApp(<TicketView attachmentMaxSizeMb={25} identifier="CP-7" />);
    renderAnnouncer();

    const solved = await screen.findByRole('button', { name: 'Yes, solved' });
    await events.click(solved);

    await waitFor(() => expect(solved.getAttribute('aria-describedby')).not.toBeNull());
    const error = document.getElementById(solved.getAttribute('aria-describedby')!)!;
    expect(error.closest('[data-slot="control-error"]')).not.toBeNull();
    expect(error.textContent).not.toBe('');
    await waitFor(() => expect(announced()).toContain(error.textContent));
    const other = screen.getByRole('button', { name: 'No, still a problem' });
    expect(other.getAttribute('aria-describedby')).toBe(solved.getAttribute('aria-describedby'));
    expect(document.activeElement).toBe(solved);
    expect(toastAdd).not.toHaveBeenCalled();
  });

  it('shows a refusal other than a late answer under the answers (409 project.archived)', async () => {
    const events = userEvent.setup();
    answerTicket(waitingTicket());
    fake.on('POST /api/v1/tickets/{ticketId}/resolution-confirmation', {
      status: 409,
      error: { type: 'about:blank', title: 'Conflict', status: 409, code: 'project.archived' },
    });
    renderInApp(<TicketView attachmentMaxSizeMb={25} identifier="CP-7" />);

    const solved = await screen.findByRole('button', { name: 'Yes, solved' });
    await events.click(solved);

    await waitFor(() => expect(solved.getAttribute('aria-describedby')).not.toBeNull());
    expect(screen.queryByText('This ticket no longer waits for your confirmation.')).toBeNull();
    expect(document.activeElement).toBe(solved);
  });

  it('says that the ticket no longer waits, with the focus, when it is read so after a failed answer', async () => {
    const events = userEvent.setup();
    answerTicket(waitingTicket());
    fake.on('POST /api/v1/tickets/{ticketId}/resolution-confirmation', () => {
      // The answer was stored, but its response failed: the ticket read again no longer asks.
      answerTicket(ticket({ publicStatus: 'resolved', publicStatusDescription: 'resolved' }));
      return {
        status: 502,
        error: { type: 'about:blank', title: 'Bad Gateway', status: 502 },
      };
    });
    renderInApp(<TicketView attachmentMaxSizeMb={25} identifier="CP-7" />);

    await events.click(await screen.findByRole('button', { name: 'Yes, solved' }));

    const notice = await screen.findByText('This ticket no longer waits for your confirmation.');
    await waitFor(() => expect(document.activeElement).toBe(notice));
  });

  it('keeps the question while an answer is sent, although a reading meanwhile no longer offers it', async () => {
    const events = userEvent.setup();
    answerTicket(waitingTicket());
    const reply = fake.hold('POST /api/v1/tickets/{ticketId}/resolution-confirmation');
    const { client } = renderInApp(<TicketView attachmentMaxSizeMb={25} identifier="CP-7" />);

    const solved = await screen.findByRole('button', { name: 'Yes, solved' });
    await events.click(solved);
    answerTicket(ticket({ publicStatus: 'resolved', publicStatusDescription: 'resolved' }));
    await act(() => client.refetchQueries({ queryKey: ['tickets'] }));

    expect(solved.isConnected).toBe(true);
    expect(document.activeElement).toBe(solved);
    reply({ data: {} });
    const thanks = await screen.findByText('Thank you. The ticket is resolved.');
    await waitFor(() => expect(document.activeElement).toBe(thanks));
  });

  it('keeps the pressed answer pending with the focus, the other one taking no press but focusable (§18.5)', async () => {
    const events = userEvent.setup();
    answerTicket(waitingTicket());
    const reply = fake.hold('POST /api/v1/tickets/{ticketId}/resolution-confirmation');
    renderInApp(<TicketView attachmentMaxSizeMb={25} identifier="CP-7" />);
    renderAnnouncer();

    const solved = await screen.findByRole('button', { name: 'Yes, solved' });
    await events.click(solved);

    await expectPending(solved, 'Yes, solved', 'Sending…');
    const other = screen.getByRole('button', { name: 'No, still a problem' });
    expect(other.hasAttribute('disabled')).toBe(false);
    expect(other.getAttribute('aria-disabled')).toBe('true');
    expect(other.hasAttribute('data-pending')).toBe(false);
    await events.click(other);
    expect(fake.callsTo('POST /api/v1/tickets/{ticketId}/resolution-confirmation')).toHaveLength(1);
    reply({ data: {} });
    expect(await screen.findByText('Thank you. The ticket is resolved.')).toBeDefined();
  });
});

describe('ResolutionConfirmation', () => {
  it('changes nothing until the answer is pressed (§4.3)', async () => {
    const events = userEvent.setup();
    const waiting = ticket({
      publicStatus: 'awaiting_reply',
      allowedActions: ['read', 'confirm_resolution'],
    });
    fake.on('GET /api/v1/tickets', { data: { items: [waiting], nextCursor: null } });
    fake.on('GET /api/v1/tickets/{ticketId}', { data: waiting });
    fake.on('POST /api/v1/tickets/{ticketId}/resolution-confirmation', () => {
      // After the answer the ticket no longer waits for it.
      fake.on('GET /api/v1/tickets', { data: { items: [ticket()], nextCursor: null } });
      fake.on('GET /api/v1/tickets/{ticketId}', { data: ticket() });
      return { data: ticket() };
    });
    renderInApp(<ResolutionConfirmation identifier="CP-7" answer="not_solved" />);

    const button = await screen.findByRole('button', { name: 'No, still a problem' });
    expect(screen.getByRole('link', { name: /Yes, solved/ }).getAttribute('href')).toBe(
      '/portal/tickets/CP-7/resolution-confirmation?answer=solved',
    );
    expect(fake.callsTo('POST /api/v1/tickets/{ticketId}/resolution-confirmation')).toHaveLength(0);

    await events.click(button);

    const thanks = await screen.findByText('Thank you. The team continues working on the ticket.');
    // The outcome of the press takes the focus (§18 A7), and has no live region of its own.
    await waitFor(() => expect(document.activeElement).toBe(thanks));
    expect(thanks.closest('[role="status"]')).toBeNull();
    // The ticket read again no longer waits; the page still names the answer just given.
    expect(screen.queryByText('This ticket no longer waits for your confirmation.')).toBeNull();
    expect(fake.callsTo('POST /api/v1/tickets/{ticketId}/resolution-confirmation')).toHaveLength(1);
  });

  it('says when the ticket no longer waits for the answer', async () => {
    fake.on('GET /api/v1/tickets', { data: { items: [ticket()], nextCursor: null } });
    fake.on('GET /api/v1/tickets/{ticketId}', { data: ticket() });
    renderInApp(<ResolutionConfirmation identifier="CP-7" answer="solved" />);

    const notice = await screen.findByText('This ticket no longer waits for your confirmation.');
    expect(screen.queryByRole('button')).toBeNull();
    // Nothing was pressed: the focus stays where the page put it.
    expect(document.activeElement).not.toBe(notice);
    expect(notice.closest('[role="status"]')).toBeNull();
  });

  it('shows a late answer with the focus once pressed (§18 A7)', async () => {
    const events = userEvent.setup();
    const waiting = ticket({
      publicStatus: 'awaiting_reply',
      allowedActions: ['read', 'confirm_resolution'],
    });
    fake.on('GET /api/v1/tickets', { data: { items: [waiting], nextCursor: null } });
    fake.on('GET /api/v1/tickets/{ticketId}', { data: waiting });
    fake.on('POST /api/v1/tickets/{ticketId}/resolution-confirmation', {
      status: 409,
      error: {
        type: 'about:blank',
        title: 'Conflict',
        status: 409,
        code: 'ticket.resolution_confirmation_not_pending',
      },
    });
    renderInApp(<ResolutionConfirmation identifier="CP-7" answer="solved" />);

    await events.click(await screen.findByRole('button', { name: 'Yes, solved' }));

    const notice = await screen.findByText('This ticket no longer waits for your confirmation.');
    await waitFor(() => expect(document.activeElement).toBe(notice));
  });

  it('says that the ticket no longer waits, with the focus, when it is read so after a failed press', async () => {
    const events = userEvent.setup();
    const waiting = ticket({
      publicStatus: 'awaiting_reply',
      allowedActions: ['read', 'confirm_resolution'],
    });
    fake.on('GET /api/v1/tickets', { data: { items: [waiting], nextCursor: null } });
    fake.on('GET /api/v1/tickets/{ticketId}', { data: waiting });
    fake.on('POST /api/v1/tickets/{ticketId}/resolution-confirmation', () => {
      fake.on('GET /api/v1/tickets', { data: { items: [ticket()], nextCursor: null } });
      fake.on('GET /api/v1/tickets/{ticketId}', { data: ticket() });
      return { status: 502, error: { type: 'about:blank', title: 'Bad Gateway', status: 502 } };
    });
    renderInApp(<ResolutionConfirmation identifier="CP-7" answer="solved" />);

    await events.click(await screen.findByRole('button', { name: 'Yes, solved' }));

    const notice = await screen.findByText('This ticket no longer waits for your confirmation.');
    await waitFor(() => expect(document.activeElement).toBe(notice));
  });

  it('shows another failure under the answer, which stays for another press (§18 A7)', async () => {
    const events = userEvent.setup();
    const waiting = ticket({
      publicStatus: 'awaiting_reply',
      allowedActions: ['read', 'confirm_resolution'],
    });
    fake.on('GET /api/v1/tickets', { data: { items: [waiting], nextCursor: null } });
    fake.on('GET /api/v1/tickets/{ticketId}', { data: waiting });
    fake.on('POST /api/v1/tickets/{ticketId}/resolution-confirmation', {
      status: 500,
      error: { type: 'about:blank', title: 'Internal Server Error', status: 500 },
    });
    renderInApp(<ResolutionConfirmation identifier="CP-7" answer="solved" />);
    renderAnnouncer();

    const button = await screen.findByRole('button', { name: 'Yes, solved' });
    await events.click(button);

    await waitFor(() => expect(button.getAttribute('aria-describedby')).not.toBeNull());
    const error = document.getElementById(button.getAttribute('aria-describedby')!)!;
    expect(error.closest('[data-slot="control-error"]')).not.toBeNull();
    await waitFor(() => expect(announced()).toContain(error.textContent));
    expect(document.activeElement).toBe(button);
    expect(screen.queryByRole('link', { name: 'Open ticket' })).toBeNull();
  });
});
