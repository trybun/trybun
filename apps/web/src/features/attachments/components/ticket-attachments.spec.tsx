// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { QueryClient } from '@tanstack/react-query';
import type { Attachment } from '@trybun/contracts/attachments';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { attachmentResponse } from '../../../../test/factories/attachment.factory.js';
import { personReference } from '../../../../test/factories/person.factory.js';
import { createFakeApiClient, laterPagesFail } from '../../../../test/dom/fake-api-client.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { findFocusedFormError } from '../../../../test/dom/form-error.js';
import { announced, announcedInTheEnd, renderAnnouncer } from '../../../../test/dom/pending.js';
import { rateLimitedResult } from '../../../../test/factories/rate-limited.factory.js';
import { loadMoreItems } from '../../../../test/query-state.js';

const api = vi.hoisted((): { current: unknown } => ({ current: undefined }));
vi.mock('../../../lib/api-client/browser-api-client.js', () => ({
  get browserApiClient() {
    return api.current;
  },
}));
vi.mock('next/navigation.js', () => ({
  usePathname: () => '/tickets/ERP-12',
  useSearchParams: () => new URLSearchParams(),
}));
const toastAdd = vi.hoisted(() => vi.fn());
vi.mock('@trybun/ui/components/toast', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@trybun/ui/components/toast')>()),
  toast: { add: toastAdd },
}));

const { TicketAttachments } = await import('./ticket-attachments.js');
const { ticketAttachmentsQueryOptions } = await import('../queries.js');

const fake = createFakeApiClient();
api.current = fake.client;
const answerRoute = fake.client.GET.getMockImplementation()!;
const TICKET_ID = '0199a3f0-0000-7000-8000-000000000020';
const OWN_ID = '0199a3f0-0000-7000-8000-0000000000a1';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  fake.reset();
  fake.client.GET.mockImplementation(answerRoute);
  toastAdd.mockClear();
});

/**
 * Refuses the reads of the attachments – only those of a later page with `laterPages` – with
 * `429` and its `Retry-After: 45` (§14.4).
 */
function refuseAttachments({ laterPages = false } = {}) {
  fake.client.GET.mockImplementation((route: string, init?: unknown) =>
    route === '/api/v1/tickets/{ticketId}/attachments' &&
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

/** A client with the attachments of the ticket as the server prefetched them. */
function prefetched(items: Attachment[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(ticketAttachmentsQueryOptions(fake.client as never, TICKET_ID).queryKey, {
    pages: [{ items, nextCursor: null }],
    pageParams: [null],
  });
  return client;
}

function answerAttachments(items: Attachment[]) {
  fake.on('GET /api/v1/tickets/{ticketId}/attachments', { data: { items, nextCursor: null } });
}

const ATTACHMENTS = [
  attachmentResponse({
    id: OWN_ID,
    fileName: 'screenshot.png',
    contentType: 'image/png',
    isImage: true,
    status: 'available',
    ticketId: TICKET_ID,
  }),
  attachmentResponse({
    id: '0199a3f0-0000-7000-8000-0000000000a2',
    fileName: 'export.csv',
    contentType: 'text/csv',
    status: 'quarantine',
    ticketId: TICKET_ID,
    allowedActions: ['read'],
  }),
  attachmentResponse({
    id: '0199a3f0-0000-7000-8000-0000000000a3',
    fileName: 'invoice.pdf',
    contentType: 'application/pdf',
    status: 'infected',
    ticketId: TICKET_ID,
    allowedActions: ['read'],
  }),
];

describe('TicketAttachments', () => {
  it('lists the files with their states and offers Delete only when allowed (§18.5)', async () => {
    answerAttachments(ATTACHMENTS);
    renderInApp(<TicketAttachments ticketId={TICKET_ID} />);

    const section = await screen.findByRole('region', { name: 'Attachments' });
    // An image opens in a new tab, so the application tab stays (§13.3).
    const image = within(section).getByRole('link', {
      name: 'screenshot.png (opens in a new tab)',
    });
    expect(image.getAttribute('href')).toBe(`/api/v1/attachments/${OWN_ID}/content`);
    expect(image.getAttribute('target')).toBe('_blank');
    expect(image.getAttribute('rel')).toBe('noopener noreferrer');
    expect(within(section).getByText('Checking…')).toBeDefined();
    expect(within(section).getByText('File removed: malware detected')).toBeDefined();
    expect(within(section).queryByRole('link', { name: 'invoice.pdf' })).toBeNull();
    expect(within(section).getAllByRole('button', { name: /^Delete/ })).toHaveLength(1);
    expect(within(section).getByRole('button', { name: 'Delete screenshot.png' })).toBeDefined();
    expect(fake.callsTo('GET /api/v1/tickets/{ticketId}/attachments')[0]?.init).toMatchObject({
      params: { path: { ticketId: TICKET_ID } },
    });
  });

  it("says the end of the check of the person's own file, never of another person's file (item 47)", async () => {
    const me = '0199a3f0-0000-7000-8000-0000000000f1';
    fake.on('GET /api/v1/users/me', { data: { id: me } });
    const own = attachmentResponse({
      id: '0199a3f0-0000-7000-8000-0000000000b1',
      fileName: 'own.log',
      ticketId: TICKET_ID,
      uploadedBy: personReference({ id: me }),
    });
    const others = attachmentResponse({
      id: '0199a3f0-0000-7000-8000-0000000000b2',
      fileName: 'others.log',
      ticketId: TICKET_ID,
    });
    answerAttachments([own, others]);
    const { client } = renderInApp(<TicketAttachments ticketId={TICKET_ID} />);
    renderAnnouncer();
    await screen.findByText('own.log');
    await waitFor(() => expect(fake.callsTo('GET /api/v1/users/me')).toHaveLength(1));

    // The list is read again after both checks ended.
    answerAttachments([
      { ...own, status: 'available' },
      { ...others, status: 'available' },
    ]);
    await client.refetchQueries({ queryKey: ['attachments'] });

    await waitFor(() => expect(announced()).toContain('own.log: Available'));
    expect(await announcedInTheEnd()).not.toContain('others.log');
  });

  it('keeps the loaded files when Show more fails and shows the error above it (#434)', async () => {
    fake.on('GET /api/v1/tickets/{ticketId}/attachments', laterPagesFail([ATTACHMENTS[0]]));
    const events = userEvent.setup();
    renderInApp(<TicketAttachments ticketId={TICKET_ID} />);

    await events.click(await screen.findByRole('button', { name: 'Show more files' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Something went wrong. Try again later.');
    const section = screen.getByRole('region', { name: 'Attachments' });
    expect(within(section).getByText('screenshot.png')).toBeDefined();
    expect(loadMoreItems(document.body.innerHTML)).toEqual(['a']);
    expect(
      alert.compareDocumentPosition(screen.getByRole('button', { name: 'Show more files' })),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('shows the wait and Try again under the heading when its read is refused, never Reload page (#433, #719)', async () => {
    refuseAttachments();
    renderInApp(<TicketAttachments ticketId={TICKET_ID} />);

    // `h3` under the `h2` of the section, which the browser's read shows (#719 step 3b).
    await expectRateLimitedAlert(3, null);
    const section = screen.getByRole('region', { name: 'Attachments' });
    expect(within(section).getByRole('button', { name: 'Try again' })).toBeDefined();
  });

  it('shows the wait above Show more when a later page is refused, without Reload page (#433)', async () => {
    fake.on('GET /api/v1/tickets/{ticketId}/attachments', {
      data: { items: [ATTACHMENTS[0]], nextCursor: 'next' },
    });
    refuseAttachments({ laterPages: true });
    const events = userEvent.setup();
    renderInApp(<TicketAttachments ticketId={TICKET_ID} />);

    await events.click(await screen.findByRole('button', { name: 'Show more files' }));

    // `h3` under the `h2` of the section; Show more tries the page again (#434).
    await expectRateLimitedAlert(3, null);
    expect(screen.getByText('screenshot.png')).toBeDefined();
  });

  it('shows nothing for a ticket without attachments that the server read', async () => {
    answerAttachments([]);
    const client = prefetched([]);
    const { container } = renderInApp(<TicketAttachments ticketId={TICKET_ID} />, { client });

    await waitFor(() =>
      expect(fake.callsTo('GET /api/v1/tickets/{ticketId}/attachments')).toHaveLength(1),
    );
    expect(container.innerHTML).toBe('');
  });

  it('says the files are loading under the heading while the browser reads them (#620)', () => {
    fake.client.GET.mockImplementation(() => new Promise<never>(() => {}));
    renderInApp(<TicketAttachments ticketId={TICKET_ID} />);

    const section = screen.getByRole('region', { name: 'Attachments' });
    expect(within(section).getByRole('status').textContent).toBe('Loading attachments…');
  });

  it('keeps the section with its empty text when the browser has read no file (#719 step 3b)', async () => {
    answerAttachments([]);
    renderInApp(<TicketAttachments ticketId={TICKET_ID} />);

    const section = screen.getByRole('region', { name: 'Attachments' });
    expect(await within(section).findByText('There are no attachments.')).toBeDefined();
  });

  it('moves the focus to the first file when Try again succeeds', async () => {
    // jsdom has no layout: every marked file counts as shown.
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([
      new DOMRect(),
    ] as unknown as DOMRectList);
    fake.on('GET /api/v1/tickets/{ticketId}/attachments', { status: 500, error: {} });
    const events = userEvent.setup();
    renderInApp(<TicketAttachments ticketId={TICKET_ID} />);

    const retry = await screen.findByRole('button', { name: 'Try again' });
    answerAttachments(ATTACHMENTS);
    await events.click(retry);

    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('link', { name: 'screenshot.png (opens in a new tab)' }),
      ),
    );
  });

  it('moves the focus to the empty text when Try again finds no file', async () => {
    fake.on('GET /api/v1/tickets/{ticketId}/attachments', { status: 500, error: {} });
    const events = userEvent.setup();
    renderInApp(<TicketAttachments ticketId={TICKET_ID} />);

    const retry = await screen.findByRole('button', { name: 'Try again' });
    answerAttachments([]);
    await events.click(retry);

    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByText('There are no attachments.')),
    );
  });

  it('keeps the files of a failed read again, says they may be out of date and offers Try again (#719 step 3b)', async () => {
    answerAttachments([ATTACHMENTS[0]!]);
    const client = prefetched([ATTACHMENTS[0]!]);
    renderInApp(<TicketAttachments ticketId={TICKET_ID} />, { client });

    fake.on('GET /api/v1/tickets/{ticketId}/attachments', { status: 500, error: {} });
    await client.invalidateQueries({ queryKey: ['attachments'] });

    const section = screen.getByRole('region', { name: 'Attachments' });
    expect(
      await within(section).findByText('The list could not be refreshed. It may be out of date.'),
    ).toBeDefined();
    expect(within(section).getByRole('button', { name: 'Try again' })).toBeDefined();
    expect(within(section).getByText('screenshot.png')).toBeDefined();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the section of a ticket without attachments when their read again fails', async () => {
    answerAttachments([]);
    const client = prefetched([]);
    const { container } = renderInApp(<TicketAttachments ticketId={TICKET_ID} />, { client });
    await waitFor(() =>
      expect(fake.callsTo('GET /api/v1/tickets/{ticketId}/attachments')).toHaveLength(1),
    );
    expect(container.innerHTML).toBe('');

    fake.on('GET /api/v1/tickets/{ticketId}/attachments', { status: 500, error: {} });
    await client.invalidateQueries({ queryKey: ['attachments'] });

    const section = await screen.findByRole('region', { name: 'Attachments' });
    expect(
      within(section).getByText('The list could not be refreshed. It may be out of date.'),
    ).toBeDefined();
    expect(within(section).getByText('There are no attachments.')).toBeDefined();
  });

  // C10 of the situation map: a refused deletion stays in its confirmation, which says why.
  it('keeps a refused deletion in its confirmation, with the refusal inside', async () => {
    const events = userEvent.setup();
    answerAttachments(ATTACHMENTS);
    fake.on('DELETE /api/v1/attachments/{attachmentId}', {
      status: 500,
      error: { type: 'about:blank', title: 'x', status: 500, code: 'server.internal_error' },
    });
    renderAnnouncer();
    renderInApp(<TicketAttachments ticketId={TICKET_ID} />);

    await events.click(await screen.findByRole('button', { name: 'Delete screenshot.png' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete screenshot.png?' });
    await events.click(within(dialog).getByRole('button', { name: 'Delete attachment' }));

    expect((await findFocusedFormError(dialog)).textContent).toBe(
      'Something went wrong. Try again later.',
    );
    expect(toastAdd).not.toHaveBeenCalled();
  });

  it('deletes a file after the confirmation (Q19)', async () => {
    const events = userEvent.setup();
    answerAttachments(ATTACHMENTS);
    fake.on('DELETE /api/v1/attachments/{attachmentId}', () => {
      answerAttachments(ATTACHMENTS.slice(1));
      return { status: 204 };
    });
    renderAnnouncer();
    const { client } = renderInApp(<TicketAttachments ticketId={TICKET_ID} />);
    const invalidate = vi.spyOn(client, 'invalidateQueries');

    await events.click(await screen.findByRole('button', { name: 'Delete screenshot.png' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete screenshot.png?' });
    expect(fake.callsTo('DELETE /api/v1/attachments/{attachmentId}')).toHaveLength(0);
    await events.click(within(dialog).getByRole('button', { name: 'Delete attachment' }));

    // The file leaves the list, so the deletion is said, not a toast (§18.5).
    await waitFor(() => expect(announced()).toBe('File screenshot.png deleted'));
    expect(toastAdd).not.toHaveBeenCalled();
    expect(fake.callsTo('DELETE /api/v1/attachments/{attachmentId}')[0]?.init).toMatchObject({
      params: { path: { attachmentId: OWN_ID } },
    });
    // The timeline of the ticket records the deletion.
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['comments'] });
    await waitFor(() =>
      expect(
        screen.queryByRole('link', { name: 'screenshot.png (opens in a new tab)' }),
      ).toBeNull(),
    );
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    // The Delete button is gone with the file: the focus stays at its place in the list, on the
    // next file – still being checked, so without a link (`keepFocusInList`) – not at the page top.
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByText('export.csv').closest('[data-slot="attachment-item"]'),
      ),
    );
  });

  it('keeps the section of the server with its empty text and the focus on its heading when the last file is deleted (#747)', async () => {
    const events = userEvent.setup();
    answerAttachments([ATTACHMENTS[0]!]);
    fake.on('DELETE /api/v1/attachments/{attachmentId}', () => {
      answerAttachments([]);
      return { status: 204 };
    });
    const client = prefetched([ATTACHMENTS[0]!]);
    renderInApp(<TicketAttachments ticketId={TICKET_ID} />, { client });

    await events.click(await screen.findByRole('button', { name: 'Delete screenshot.png' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete screenshot.png?' });
    await events.click(within(dialog).getByRole('button', { name: 'Delete attachment' }));

    expect(await screen.findByText('There are no attachments.')).toBeDefined();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Attachments' })),
    );
  });

  it('keeps the file when the confirmation is cancelled', async () => {
    const events = userEvent.setup();
    answerAttachments(ATTACHMENTS);
    renderInApp(<TicketAttachments ticketId={TICKET_ID} />);

    await events.click(await screen.findByRole('button', { name: 'Delete screenshot.png' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete screenshot.png?' });
    await events.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(fake.callsTo('DELETE /api/v1/attachments/{attachmentId}')).toHaveLength(0);
    expect(screen.getByRole('link', { name: 'screenshot.png (opens in a new tab)' })).toBeDefined();
  });
});
