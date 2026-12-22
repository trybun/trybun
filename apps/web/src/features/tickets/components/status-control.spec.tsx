// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Ticket, TicketStatus } from '@trybun/contracts/tickets';
import { TABLET_MEDIA_QUERY } from '@trybun/ui/hooks/use-media-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NetworkError } from '../../../lib/errors/network-error.js';
import { createFakeApiClient } from '../../../../test/dom/fake-api-client.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { problem, ticketResponse } from '../../../../test/factories/ticket.factory.js';
import { expectFocusedFieldError, findFocusedFormError } from '../../../../test/dom/form-error.js';
import {
  announced,
  announcedInTheEnd,
  expectNotPending,
  expectPending,
  renderAnnouncer,
} from '../../../../test/dom/pending.js';

/** The live region of `renderAnnouncer()`, which repeats the text it says. */
const ANNOUNCER = '[data-slot="announcer"]';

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
vi.mock('next/navigation.js', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/tickets/ERP-12',
  useSearchParams: () => new URLSearchParams(),
}));
// The fields adapt to the width (jsdom has no `matchMedia`): a tablet, with selects.
vi.stubGlobal('matchMedia', (query: string) => ({
  matches: query === TABLET_MEDIA_QUERY,
  media: query,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
}));
// jsdom has no `execCommand`: the editor replaces its placeholders without an undo entry.
Object.defineProperty(document, 'execCommand', { value: () => false });

const { TeamTicketView } = await import('./team-ticket-view.js');
// The lazily loaded editor is imported before the tests (#511): its first import takes ~0.7 s
// alone and longer under the whole suite, past the 1 s of `findBy*`, so a wait would measure
// the module load instead of the component.
await import('@trybun/ui/components/markdown-editor');

const fake = createFakeApiClient();
api.current = fake.client;

const CONFLICT = 'This item was changed by someone else – reload to see the latest version';
const ORIGINAL = ticketResponse({
  id: '0199a3f0-0000-7000-8000-000000000027',
  number: 7,
  identifier: 'ERP-7',
  title: 'Totals are rounded twice',
});

/** Answers the reads of the view with `ticket`; the identifier `ERP-7` finds the original. */
function answer(ticket: Ticket) {
  fake.on('GET /api/v1/tickets', (init) => {
    const { identifier } = (init as { params: { query: { identifier?: string } } }).params.query;
    const items = identifier === 'ERP-12' ? [ticket] : identifier === 'ERP-7' ? [ORIGINAL] : [];
    return { data: { items, nextCursor: null } };
  });
  fake.on('GET /api/v1/tickets/{ticketId}', (init) => {
    const { ticketId } = (init as { params: { path: { ticketId: string } } }).params.path;
    return { data: ticketId === ORIGINAL.id ? ORIGINAL : ticket };
  });
  fake.on('GET /api/v1/users/me', {
    data: {
      id: '0199a3f0-0000-7000-8000-000000000031',
      displayName: 'Anna',
      email: 'anna@example.com',
      kind: 'team',
      language: 'en',
      timeZone: null,
      hideTimelineEvents: true,
      allowedActions: [],
    },
  });
  fake.on('GET /api/v1/projects/{projectId}', {
    data: { ...ticket.project, state: 'active', allowedActions: ['read', 'create_ticket'] },
  });
  fake.on('GET /api/v1/tickets/{ticketId}/attachments', { data: { items: [], nextCursor: null } });
}

function renderView() {
  return renderInApp(<TeamTicketView identifier="ERP-12" attachmentMaxSizeMb={25} />);
}

/** The status requests sent so far. */
function statusCalls() {
  return fake.callsTo('PUT /api/v1/tickets/{ticketId}/status');
}

async function chooseStatus(name: string) {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('combobox', { name: 'Status' }));
  await user.click(await screen.findByRole('option', { name }));
  return user;
}

afterEach(() => {
  cleanup();
  fake.reset();
  toastAdd.mockClear();
});

describe('StatusControl', () => {
  it('saves the status on selection with If-Match, without a message or Undo (A1, ADR 0029)', async () => {
    answer(ticketResponse());
    fake.on('PUT /api/v1/tickets/{ticketId}/status', (init) => {
      const { status } = (init as { body: { status: TicketStatus } }).body;
      return { data: ticketResponse({ status, version: statusCalls().length + 3 }) };
    });
    renderView();

    await chooseStatus('In verification');

    await waitFor(() =>
      expect(statusCalls()[0]?.init).toMatchObject({
        headers: { 'If-Match': 'W/"3"' },
        body: { status: 'in_verification' },
      }),
    );
    const picker = screen.getByRole('combobox', { name: 'Status' });
    await waitFor(() => expect(picker.textContent).toContain('In verification'));
    // The picker is its own way back: no toast, no Undo, and the focus stays on it.
    expect(toastAdd).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(picker);
  });

  it('shows the saved status again with the error under the picker when the change is refused', async () => {
    const user = userEvent.setup();
    renderAnnouncer();
    answer(ticketResponse());
    fake.on('PUT /api/v1/tickets/{ticketId}/status', {
      status: 412,
      error: problem(412, 'request.precondition_failed'),
    });
    renderView();

    await chooseStatus('In verification');

    const picker = screen.getByRole('combobox', { name: 'Status' });
    await waitFor(() => expect(picker.getAttribute('aria-describedby')).not.toBeNull());
    const error = document.getElementById(picker.getAttribute('aria-describedby')!)!;
    expect(error.textContent).toBe(CONFLICT);
    expect(picker.textContent).toContain('In progress');
    expect(toastAdd).not.toHaveBeenCalled();

    // The next choice clears it.
    fake.on('PUT /api/v1/tickets/{ticketId}/status', {
      data: ticketResponse({ status: 'todo', version: 4 }),
    });
    await user.click(picker);
    await user.click(await screen.findByRole('option', { name: 'To do' }));
    await waitFor(() => expect(picker.getAttribute('aria-describedby')).toBeNull());
  });

  it('groups the nine statuses by kind', async () => {
    const user = userEvent.setup();
    answer(ticketResponse());
    renderView();

    await user.click(await screen.findByRole('combobox', { name: 'Status' }));

    const groups = within(await screen.findByRole('listbox')).getAllByRole('group');
    expect(
      groups.map((group) =>
        within(group)
          .getAllByRole('option')
          .map((option) => option.textContent),
      ),
    ).toEqual([
      ['New'],
      ['Triage', 'To do', 'In progress', 'In verification'],
      ['Waiting for requester'],
      ['Done', 'Rejected', 'Duplicate'],
    ]);
  });

  it('explains a done redirected to the confirmation of the requester', async () => {
    answer(ticketResponse({ status: 'in_verification' }));
    fake.on('PUT /api/v1/tickets/{ticketId}/status', {
      data: ticketResponse({
        status: 'waiting_for_requester',
        waitingReason: 'confirmation',
        version: 4,
      }),
    });
    renderView();
    renderAnnouncer();

    await chooseStatus('Done');

    // The picker shows another status than the one chosen: the sentence under it says why, once
    // (A3), and stays for everyone while the ticket waits – no toast.
    const sentence =
      'The requester is asked to confirm that the problem is solved. Without an answer, the ticket closes automatically 7 days after the request.';
    await waitFor(() => expect(announced()).toContain(sentence));
    expect(await screen.findByText('Waiting for confirmation')).toBeDefined();
    expect(screen.getByText(sentence, { ignore: ANNOUNCER })).toBeDefined();
    expect(toastAdd).not.toHaveBeenCalled();
  });

  it.each([
    ['with', ['read', 'change_status']],
    ['without', ['read']],
  ] as const)(
    'explains the wait for the confirmation of the requester to everyone (%s change_status), without saying it',
    async (_label, allowedActions) => {
      answer(
        ticketResponse({
          status: 'waiting_for_requester',
          waitingReason: 'confirmation',
          allowedActions: [...allowedActions],
        }),
      );
      renderView();
      renderAnnouncer();

      const sentence =
        'The requester is asked to confirm that the problem is solved. Without an answer, the ticket closes automatically 7 days after the request.';
      expect(await screen.findByText(sentence, { ignore: ANNOUNCER })).toBeDefined();
      expect((await announcedInTheEnd()) ?? '').not.toContain(sentence);
    },
  );

  it('gives a wait for information no such sentence', async () => {
    answer(ticketResponse({ status: 'waiting_for_requester', waitingReason: 'information' }));
    renderView();

    expect(await screen.findByText('Waiting for information')).toBeDefined();
    expect(screen.queryByText(/closes automatically/)).toBeNull();
  });

  it('shows a move into a terminal status on the picker, without a message', async () => {
    answer(ticketResponse({ source: 'developer' }));
    fake.on('PUT /api/v1/tickets/{ticketId}/status', {
      data: ticketResponse({ status: 'done', version: 4 }),
    });
    renderView();

    await chooseStatus('Done');

    // The picker keeps the focus and shows the new status: no message (A1).
    await waitFor(() => expect(statusCalls()).toHaveLength(1));
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Status' }).textContent).toContain('Done'),
    );
    expect(toastAdd).not.toHaveBeenCalled();
  });

  it('shows the status and the priority as their badges without the right to change them', async () => {
    // §18.2: a status is never plain text, also where it cannot be changed (an archived project).
    answer(
      ticketResponse({
        status: 'waiting_for_requester',
        waitingReason: 'information',
        priority: 'critical',
        allowedActions: ['read'],
      }),
    );
    renderView();

    const details = await screen.findByRole('region', { name: 'Details' });
    const badgeOf = (label: string) =>
      within(details).getByText(label).closest('[data-slot="badge"]');
    expect(badgeOf('Waiting for requester')).not.toBeNull();
    expect(badgeOf('Critical')).not.toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Priority' })).toBeNull();
    expect(within(details).getByText('Waiting for information')).toBeDefined();
    expect(screen.queryByRole('combobox', { name: 'Status' })).toBeNull();
  });
});

describe('a dialog closed with Escape (QA of #780)', () => {
  it('opens the reject dialog after the duplicate dialog was closed with Escape', async () => {
    answer(ticketResponse());
    renderView();

    const user = await chooseStatus('Duplicate');
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await user.click(screen.getByRole('combobox', { name: 'Status' }));
    await user.click(await screen.findByRole('option', { name: 'Rejected' }));

    expect(await screen.findByRole('dialog')).toBeDefined();
  });
});

describe('the reject dialog', () => {
  it('previews the reason as the comment it becomes in the team view', async () => {
    answer(ticketResponse());
    renderView();

    const user = await chooseStatus('Rejected');
    const dialog = await screen.findByRole('dialog', { name: 'Reject ERP-12' });
    await user.click(await within(dialog).findByRole('tab', { name: 'Preview' }));

    const empty = await within(dialog).findByText('Nothing to preview');
    expect(empty.getAttribute('data-variant')).toBe('body');
  });

  it('requires a reason, then rejects with it', async () => {
    answer(ticketResponse());
    fake.on('PUT /api/v1/tickets/{ticketId}/status', {
      data: ticketResponse({ status: 'rejected' }),
    });
    renderView();

    const user = await chooseStatus('Rejected');
    const dialog = await screen.findByRole('dialog', { name: 'Reject ERP-12' });
    expect(
      within(dialog).getByText('The reason will be published to the requester.'),
    ).toBeDefined();
    await user.click(within(dialog).getByRole('button', { name: 'Reject ticket' }));
    expect(await within(dialog).findByText('Enter the reason for the rejection')).toBeDefined();
    expect(statusCalls()).toHaveLength(0);

    await user.type(
      await within(dialog).findByRole('textbox', { name: 'Reason' }),
      'Works as designed.',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Reject ticket' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(statusCalls()[0]?.init).toMatchObject({
      body: { status: 'rejected', rejectionReason: 'Works as designed.' },
    });
    // The dialog gives the focus back to the picker, which shows the new status (#719 step 4b2a).
    expect(toastAdd).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'Status' })),
    );
  });

  it('keeps the typed reason and shows the conflict message after a 412', async () => {
    answer(ticketResponse());
    fake.on('PUT /api/v1/tickets/{ticketId}/status', {
      status: 412,
      error: problem(412, 'request.precondition_failed'),
    });
    renderView();

    const user = await chooseStatus('Rejected');
    const dialog = await screen.findByRole('dialog', { name: 'Reject ERP-12' });
    const reason = await within(dialog).findByRole('textbox', { name: 'Reason' });
    await user.type(reason, 'Works as designed.');
    await user.click(within(dialog).getByRole('button', { name: 'Reject ticket' }));

    expect(await findFocusedFormError(dialog)).toHaveProperty('textContent', CONFLICT);
    expect(within(dialog).getByRole('textbox', { name: 'Reason' })).toHaveProperty(
      'value',
      'Works as designed.',
    );
  });
});

describe('the duplicate dialog', () => {
  it('resolves the original in the project, shows its title and sends its ID', async () => {
    answer(ticketResponse());
    fake.on('PUT /api/v1/tickets/{ticketId}/status', {
      data: ticketResponse({
        status: 'duplicate',
        duplicateOf: { id: ORIGINAL.id, number: 7, projectKey: 'ERP' },
      }),
    });
    renderView();

    const user = await chooseStatus('Duplicate');
    const dialog = await screen.findByRole('dialog', { name: 'Mark ERP-12 as a duplicate' });
    const confirm = within(dialog).getByRole('button', { name: 'Mark as duplicate' });
    expect(confirm).toHaveProperty('disabled', true);
    await user.type(within(dialog).getByRole('textbox', { name: 'Original ticket' }), '7');

    expect(await within(dialog).findByText('ERP-7 · Totals are rounded twice')).toBeDefined();
    expect(fake.callsTo('GET /api/v1/tickets').at(-1)?.init).toMatchObject({
      params: { query: { projectId: ORIGINAL.projectId, identifier: 'ERP-7' } },
    });
    await user.click(confirm);

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(statusCalls()[0]?.init).toMatchObject({
      body: { status: 'duplicate', duplicateOfTicketId: ORIGINAL.id },
    });
    expect(toastAdd).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'Status' })),
    );
  });

  it('says when the project has no ticket with the identifier', async () => {
    answer(ticketResponse());
    renderView();

    const user = await chooseStatus('Duplicate');
    const dialog = await screen.findByRole('dialog', { name: 'Mark ERP-12 as a duplicate' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Original ticket' }), 'erp-99');

    expect(
      await within(dialog).findByText('There is no ticket ERP-99 in this project.'),
    ).toBeDefined();
    expect(within(dialog).getByRole('button', { name: 'Mark as duplicate' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it.each([
    ['Write', false],
    ['Preview', true],
  ] as const)(
    'focuses an empty reason sent from the %s tab in its field (§18.5, #790)',
    async (_tab, isFromPreview) => {
      answer(ticketResponse());
      renderView();

      const user = await chooseStatus('Rejected');
      const dialog = within(await screen.findByRole('dialog', { name: 'Reject ERP-12' }));
      const reason = await dialog.findByRole('textbox', { name: 'Reason' });
      if (isFromPreview) {
        await user.click(dialog.getByRole('tab', { name: 'Preview' }));
      }
      await user.click(dialog.getByRole('button', { name: 'Reject ticket' }));

      await expectFocusedFieldError(reason, 'Enter the reason for the rejection');
      expect(dialog.getByRole('tab', { name: 'Write' }).getAttribute('aria-selected')).toBe('true');
      expect(statusCalls()).toHaveLength(0);
    },
  );

  it('rejects pending with the focus, never for a refused empty reason (§18.5)', async () => {
    answer(ticketResponse());
    const reply = fake.hold('PUT /api/v1/tickets/{ticketId}/status');
    renderView();
    renderAnnouncer();

    const user = await chooseStatus('Rejected');
    const dialog = await screen.findByRole('dialog', { name: 'Reject ERP-12' });
    const reject = within(dialog).getByRole('button', { name: 'Reject ticket' });
    await user.click(reject);
    expect(await within(dialog).findByText('Enter the reason for the rejection')).toBeDefined();
    await expectNotPending(reject);
    await user.type(
      await within(dialog).findByRole('textbox', { name: 'Reason' }),
      'Works as designed.',
    );
    await user.click(reject);

    await expectPending(reject, 'Reject ticket', 'Rejecting…');
    reply({ data: ticketResponse({ status: 'rejected' }) });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('asks to check the connection when the change never reached Trybun (#806)', async () => {
    answer(ticketResponse());
    fake.on('PUT /api/v1/tickets/{ticketId}/status', () => {
      throw new NetworkError();
    });
    renderView();

    const user = await chooseStatus('Duplicate');
    const dialog = await screen.findByRole('dialog', { name: 'Mark ERP-12 as a duplicate' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Original ticket' }), 'ERP-7');
    await within(dialog).findByText('ERP-7 · Totals are rounded twice');
    await user.click(within(dialog).getByRole('button', { name: 'Mark as duplicate' }));

    expect(
      await within(dialog).findByText(
        'Trybun could not be reached. Check your connection and try again.',
      ),
    ).toBeDefined();
  });

  it('marks a duplicate pending with the focus (§18.5)', async () => {
    answer(ticketResponse());
    const reply = fake.hold('PUT /api/v1/tickets/{ticketId}/status');
    renderView();
    renderAnnouncer();

    const user = await chooseStatus('Duplicate');
    const dialog = await screen.findByRole('dialog', { name: 'Mark ERP-12 as a duplicate' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Original ticket' }), 'ERP-7');
    await within(dialog).findByText('ERP-7 · Totals are rounded twice');
    const mark = within(dialog).getByRole('button', { name: 'Mark as duplicate' });
    await user.click(mark);

    await expectPending(mark, 'Mark as duplicate', 'Marking as duplicate…');
    reply({ data: ticketResponse({ status: 'duplicate' }) });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('keeps the alert and a pending Try again while it looks the original up again (#608)', async () => {
    renderAnnouncer();
    answer(ticketResponse());
    renderView();

    const user = await chooseStatus('Duplicate');
    const dialog = await screen.findByRole('dialog', { name: 'Mark ERP-12 as a duplicate' });
    fake.refuse('GET /api/v1/tickets');
    await user.type(within(dialog).getByRole('textbox', { name: 'Original ticket' }), '7');
    const alert = await within(dialog).findByRole('alert');
    const reply = fake.hold('GET /api/v1/tickets');
    fake.answer('GET /api/v1/tickets');
    const tryAgain = within(dialog).getByRole('button', { name: 'Try again' });
    await user.click(tryAgain);

    // TanStack Query clears the error as it reads again: the alert and the button stay anyway.
    await expectPending(tryAgain, 'Try again', 'Trying again…');
    expect(within(dialog).getByRole('alert')).toBe(alert);
    reply({ data: { items: [ORIGINAL], nextCursor: null } });
    expect(await within(dialog).findByText('ERP-7 · Totals are rounded twice')).toBeDefined();
    expect(within(dialog).queryByRole('alert')).toBeNull();
  });

  it('says when to try again a refused lookup of the original, and looks it up again (#471)', async () => {
    answer(ticketResponse());
    renderView();

    const user = await chooseStatus('Duplicate');
    const dialog = await screen.findByRole('dialog', { name: 'Mark ERP-12 as a duplicate' });
    // Only the lookup of the original is refused: the view read its ticket before.
    fake.refuse('GET /api/v1/tickets');
    await user.type(within(dialog).getByRole('textbox', { name: 'Original ticket' }), '7');

    const alert = await within(dialog).findByRole('alert');
    // `h3` under the `h2` title of the dialog; **Try again** looks the original up again, so no
    // **Reload page**, which would close the dialog.
    expect(within(alert).getByRole('heading', { level: 3 }).textContent).toBe('Too many requests');
    expect(alert.textContent).toContain('Try again in 45 seconds.');
    expect(within(alert).queryByRole('link')).toBeNull();
    fake.answer('GET /api/v1/tickets');
    await user.click(within(dialog).getByRole('button', { name: 'Try again' }));
    expect(await within(dialog).findByText('ERP-7 · Totals are rounded twice')).toBeDefined();
    expect(within(dialog).getByRole('button', { name: 'Mark as duplicate' })).toHaveProperty(
      'disabled',
      false,
    );
    // The button is gone with the error: the input, which the original now describes, takes the
    // focus (#608).
    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(dialog).getByRole('textbox', { name: 'Original ticket' }),
      ),
    );
  });

  it('shows the message of a failed lookup of the original (#471)', async () => {
    answer(ticketResponse());
    renderView();

    const user = await chooseStatus('Duplicate');
    const dialog = await screen.findByRole('dialog', { name: 'Mark ERP-12 as a duplicate' });
    fake.on('GET /api/v1/tickets', { status: 500, error: {} });
    await user.type(within(dialog).getByRole('textbox', { name: 'Original ticket' }), '7');

    expect((await within(dialog).findByRole('alert')).textContent).toBe(
      'Something went wrong. Try again later.',
    );
    expect(within(dialog).getByRole('button', { name: 'Try again' })).toBeDefined();
  });

  it.each([
    ['ticket.duplicate_of_self', 'A ticket cannot be a duplicate of itself.'],
    ['ticket.duplicate_other_project', 'The original ticket must be in the same project.'],
  ])('shows %s on the Original ticket field', async (code, message) => {
    answer(ticketResponse());
    fake.on('PUT /api/v1/tickets/{ticketId}/status', {
      status: 422,
      error: {
        ...problem(422, code),
        errors: [{ pointer: '/duplicateOfTicketId', code: 'field.invalid', detail: code }],
      },
    });
    renderView();

    const user = await chooseStatus('Duplicate');
    const dialog = await screen.findByRole('dialog', { name: 'Mark ERP-12 as a duplicate' });
    const field = within(dialog).getByRole('textbox', { name: 'Original ticket' });
    await user.type(field, 'ERP-7');
    await within(dialog).findByText('ERP-7 · Totals are rounded twice');
    await user.click(within(dialog).getByRole('button', { name: 'Mark as duplicate' }));

    await expectFocusedFieldError(field, message);
    await waitFor(() => expect(field.getAttribute('aria-invalid')).toBe('true'));
    // The field's error is the only one: none below the form.
    expect(dialog.querySelector('[data-slot="form-error"]')).toBeNull();
  });
});
