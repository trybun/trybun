// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Attachment } from '@trybun/contracts/attachments';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { attachmentResponse } from '../../../../test/factories/attachment.factory.js';
import { createFakeApiClient, laterPagesFail } from '../../../../test/dom/fake-api-client.js';
import { renderInApp } from '../../../../test/dom/render.js';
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
vi.mock('@trybun/ui/components/toast', () => ({ toast: { add: toastAdd } }));

const { TicketAttachments } = await import('./ticket-attachments.js');

const fake = createFakeApiClient();
api.current = fake.client;
const answerRoute = fake.client.GET.getMockImplementation()!;
const TICKET_ID = '0199a3f0-0000-7000-8000-000000000020';
const OWN_ID = '0199a3f0-0000-7000-8000-0000000000a1';

afterEach(() => {
  cleanup();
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
      alert.nextElementSibling?.contains(screen.getByRole('button', { name: 'Show more files' })),
    ).toBe(true);
  });

  it('shows the wait and Reload page in place of the list when its read is refused (#433)', async () => {
    refuseAttachments();
    renderInApp(<TicketAttachments ticketId={TICKET_ID} />);

    // `h2`, in place of the section and its heading among the sections of the ticket.
    await expectRateLimitedAlert(2, '/tickets/ERP-12');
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

  it('shows the error of a failed refetch of a ticket without attachments (#434)', async () => {
    answerAttachments([]);
    const { client } = renderInApp(<TicketAttachments ticketId={TICKET_ID} />);
    await waitFor(() =>
      expect(fake.callsTo('GET /api/v1/tickets/{ticketId}/attachments')).toHaveLength(1),
    );

    fake.on('GET /api/v1/tickets/{ticketId}/attachments', { status: 500, error: {} });
    await client.invalidateQueries({ queryKey: ['attachments'] });

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Something went wrong. Try again later.',
    );
  });

  it('shows nothing for a ticket without attachments', async () => {
    answerAttachments([]);
    const { container } = renderInApp(<TicketAttachments ticketId={TICKET_ID} />);

    await waitFor(() =>
      expect(fake.callsTo('GET /api/v1/tickets/{ticketId}/attachments')).toHaveLength(1),
    );
    expect(container.innerHTML).toBe('');
  });

  it('deletes a file after the confirmation (Q19)', async () => {
    const events = userEvent.setup();
    answerAttachments(ATTACHMENTS);
    fake.on('DELETE /api/v1/attachments/{attachmentId}', () => {
      answerAttachments(ATTACHMENTS.slice(1));
      return { status: 204 };
    });
    const { client } = renderInApp(<TicketAttachments ticketId={TICKET_ID} />);
    const invalidate = vi.spyOn(client, 'invalidateQueries');

    await events.click(await screen.findByRole('button', { name: 'Delete screenshot.png' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete screenshot.png?' });
    expect(fake.callsTo('DELETE /api/v1/attachments/{attachmentId}')).toHaveLength(0);
    await events.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() =>
      expect(toastAdd).toHaveBeenCalledWith({
        title: 'File screenshot.png deleted',
        type: 'success',
      }),
    );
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
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    // The Delete button is gone with the file: the focus stays in the list, not at the page top.
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Attachments' })),
    );
  });

  it('keeps the file when the confirmation is cancelled', async () => {
    const events = userEvent.setup();
    answerAttachments(ATTACHMENTS);
    renderInApp(<TicketAttachments ticketId={TICKET_ID} />);

    await events.click(await screen.findByRole('button', { name: 'Delete screenshot.png' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete screenshot.png?' });
    await events.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(fake.callsTo('DELETE /api/v1/attachments/{attachmentId}')).toHaveLength(0);
    expect(screen.getByRole('link', { name: 'screenshot.png (opens in a new tab)' })).toBeDefined();
  });
});
