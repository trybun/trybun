// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Ticket } from '@trybun/contracts/tickets';
import { TABLET_MEDIA_QUERY } from '@trybun/ui/hooks/use-media-query';
import { clearShownUndoToast, setShownUndoToast } from '@trybun/ui/lib/undo-toast-state';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeApiClient } from '../../../../test/dom/fake-api-client.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { problem, ticketResponse } from '../../../../test/factories/ticket.factory.js';
import { findFocusedFormError } from '../../../../test/dom/form-error.js';
import type { PersonReference } from '@trybun/contracts/users';
import { personReference } from '../../../../test/factories/person.factory.js';
import { announced, expectPending, renderAnnouncer } from '../../../../test/dom/pending.js';

const api = vi.hoisted((): { current: unknown } => ({ current: undefined }));
vi.mock('../../../lib/api-client/browser-api-client.js', () => ({
  get browserApiClient() {
    return api.current;
  },
}));
const toastAdd = vi.hoisted(() => vi.fn());
// An undo toast is recorded with the same calls, with its `onUndo`: its label and the rest of its
// behaviour are tested with the real toaster (`undo-toast.spec.tsx`, the stories of the toast).
vi.mock('@trybun/ui/components/toast', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@trybun/ui/components/toast')>()),
  toast: { add: toastAdd },
  undoToast: (options: { title: string; onUndo: () => void }) => {
    toastAdd({ ...options, type: 'success' });
  },
}));
const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation.js', () => ({
  useRouter: () => ({ push }),
  usePathname: () => '/tickets/ERP-12',
  useSearchParams: () => new URLSearchParams(),
}));
// The fields adapt to the width (jsdom has no `matchMedia`): a tablet unless a test says otherwise.
const viewport = vi.hoisted(() => ({ isTablet: true }));
vi.stubGlobal('matchMedia', (query: string) => ({
  matches: query === TABLET_MEDIA_QUERY && viewport.isTablet,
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

/** Answers the reads of the view with `ticket`. */
function answer(ticket: Ticket) {
  fake.on('GET /api/v1/tickets', { data: { items: [ticket], nextCursor: null } });
  fake.on('GET /api/v1/tickets/{ticketId}', { data: ticket });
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
  fake.on('GET /api/v1/tickets/{ticketId}/timeline', { data: { items: [], nextCursor: null } });
}

function renderView() {
  return renderInApp(<TeamTicketView identifier="ERP-12" attachmentMaxSizeMb={25} />);
}

/** The arguments of the latest toast. */
function lastToast() {
  return toastAdd.mock.calls.at(-1)?.[0] as {
    title: string;
    type: string;
    onUndo?: () => void;
  };
}

afterEach(() => {
  cleanup();
  fake.reset();
  toastAdd.mockClear();
  push.mockClear();
  viewport.isTablet = true;
});

describe('type and priority', () => {
  it('saves on selection and Undo sends the inverse change with the returned version (Q10)', async () => {
    const user = userEvent.setup();
    answer(ticketResponse());
    fake.on('PATCH /api/v1/tickets/{ticketId}', (init) => {
      const { body } = init as { body: Partial<Ticket> };
      const version = fake.callsTo('PATCH /api/v1/tickets/{ticketId}').length + 3;
      return { data: ticketResponse({ ...body, version }) };
    });
    renderView();

    await user.click(await screen.findByRole('combobox', { name: 'Priority' }));
    await user.click(await screen.findByRole('option', { name: 'Critical' }));

    await waitFor(() => expect(lastToast()?.title).toBe('Priority changed to Critical'));
    expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')[0]?.init).toMatchObject({
      params: { path: { ticketId: '0199a3f0-0000-7000-8000-000000000020' } },
      headers: { 'If-Match': 'W/"3"' },
      body: { priority: 'critical' },
    });
    expect(lastToast().onUndo).toBeTypeOf('function');

    lastToast().onUndo?.();

    await waitFor(() => expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')).toHaveLength(2));
    expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')[1]?.init).toMatchObject({
      headers: { 'If-Match': 'W/"4"' },
      body: { priority: 'high' },
    });
  });

  it.each([
    [412, 'request.precondition_failed', CONFLICT],
    [403, 'request.forbidden', 'You are not allowed to do this.'],
  ])(
    'shows the message of an Undo refused with %i and reads the ticket again, without a retry',
    async (status, code, message) => {
      const user = userEvent.setup();
      answer(ticketResponse());
      fake.on('PATCH /api/v1/tickets/{ticketId}', (init) =>
        fake.callsTo('PATCH /api/v1/tickets/{ticketId}').length === 1
          ? { data: ticketResponse({ ...(init as { body: Partial<Ticket> }).body, version: 4 }) }
          : { status, error: problem(status, code) },
      );
      renderView();
      await user.click(await screen.findByRole('combobox', { name: 'Type' }));
      await user.click(await screen.findByRole('option', { name: 'Feature' }));
      await waitFor(() => expect(lastToast()?.title).toBe('Type changed to Feature'));
      const reads = fake.callsTo('GET /api/v1/tickets').length;

      lastToast().onUndo?.();

      await waitFor(() => expect(lastToast()).toEqual({ title: message, type: 'error' }));
      await waitFor(() =>
        expect(fake.callsTo('GET /api/v1/tickets').length).toBeGreaterThan(reads),
      );
      expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')).toHaveLength(2);
      expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')[1]?.init).toMatchObject({
        headers: { 'If-Match': 'W/"4"' },
        body: { type: 'bug' },
      });
    },
  );

  it('offers no Undo after setting a type that was not set, which cannot be unset', async () => {
    const user = userEvent.setup();
    answer(ticketResponse({ type: null }));
    fake.on('PATCH /api/v1/tickets/{ticketId}', { data: ticketResponse({ version: 4 }) });
    renderView();

    await user.click(await screen.findByRole('combobox', { name: 'Type' }));
    await user.click(await screen.findByRole('option', { name: 'Bug' }));

    // No Undo, so no toast: the picker keeps the focus and shows the type (#719 step 4b2a).
    await waitFor(() => expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')).toHaveLength(1));
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Type' }).textContent).toContain('Bug'),
    );
    expect(toastAdd).not.toHaveBeenCalled();
  });

  // A change without Undo still ends the Undo of an earlier change, as its toast did (ADR 0025):
  // In progress, then Done, must not leave an Undo that reopens the ticket (review of #781). The
  // query client ends it, before a change with Undo adds its own toast (ADR 0030).
  it('ends the Undo of an earlier change with every later change', async () => {
    const user = userEvent.setup();
    answer(ticketResponse({ type: null }));
    fake.on('PATCH /api/v1/tickets/{ticketId}', (init) => {
      const { body } = init as { body: Partial<Ticket> };
      const version = fake.callsTo('PATCH /api/v1/tickets/{ticketId}').length + 3;
      return { data: ticketResponse({ ...body, version }) };
    });
    renderView();
    // The undo toast of an earlier change, as the toaster records it (`undo-toast-state`).
    const closeEarlier = vi.fn(() => clearShownUndoToast('undo-of-an-earlier-change'));
    setShownUndoToast('undo-of-an-earlier-change', closeEarlier);

    await user.click(await screen.findByRole('combobox', { name: 'Type' }));
    await user.click(await screen.findByRole('option', { name: 'Bug' }));
    await waitFor(() => expect(closeEarlier).toHaveBeenCalledOnce());
    expect(toastAdd).not.toHaveBeenCalled();

    const closeOfType = vi.fn(() => clearShownUndoToast('undo-of-the-type'));
    setShownUndoToast('undo-of-the-type', closeOfType);
    await user.click(await screen.findByRole('combobox', { name: 'Priority' }));
    await user.click(await screen.findByRole('option', { name: 'Critical' }));
    await waitFor(() => expect(lastToast()?.title).toBe('Priority changed to Critical'));
    expect(closeOfType).toHaveBeenCalledOnce();
    expect(closeOfType.mock.invocationCallOrder[0]).toBeLessThan(
      toastAdd.mock.invocationCallOrder[0]!,
    );
  });

  it('opens the choices in a bottom sheet on phones (§18.6)', async () => {
    viewport.isTablet = false;
    const user = userEvent.setup();
    answer(ticketResponse());
    fake.on('PATCH /api/v1/tickets/{ticketId}', { data: ticketResponse({ priority: 'low' }) });
    renderView();

    await user.click(await screen.findByRole('button', { name: 'Priority: High' }));
    const sheet = await screen.findByRole('dialog', { name: 'Priority' });
    await user.click(within(sheet).getByRole('radio', { name: 'Low' }));

    await waitFor(() =>
      expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')[0]?.init).toMatchObject({
        body: { priority: 'low' },
      }),
    );
  });
});

describe('changes made while one is pending (#775)', () => {
  /** Whether the control has the `disabled` attribute or state of its primitive. */
  function isDisabled(control: HTMLElement) {
    return control.hasAttribute('disabled') || control.hasAttribute('data-disabled');
  }

  type HeldReply = { status: number; error: unknown } | undefined;

  /**
   * Holds the answers of `route` until `release()`: the oldest held request gets `reply`, or by
   * default the ticket with its body and the next version from 4 on.
   */
  function holdChanges(route = 'PATCH /api/v1/tickets/{ticketId}') {
    const waiting: ((reply: HeldReply) => void)[] = [];
    fake.on(route, (init) => {
      const version =
        fake.calls.filter(({ method }) => method === 'PATCH' || method === 'PUT').length + 3;
      const { body } = init as { body: Partial<Ticket> };
      return new Promise((resolve) => {
        waiting.push((reply) => resolve(reply ?? { data: ticketResponse({ ...body, version }) }));
      });
    });
    return {
      /** Answers the oldest held request, once one has been sent (the queue sends them in turn). */
      release: async (reply?: HeldReply) => {
        await waitFor(() => expect(waiting.length).toBeGreaterThan(0));
        waiting.shift()?.(reply);
      },
    };
  }

  /** Holds the answers of PATCH until `release()`, each with the next version from 4 on. */
  function holdPatches() {
    return holdChanges();
  }

  /** The titles of every toast so far. */
  function toastTitles() {
    return toastAdd.mock.calls.map(([options]) => (options as { title: string }).title);
  }

  /** Chooses `option` in the combobox `field`. */
  async function choose(user: ReturnType<typeof userEvent.setup>, field: string, option: string) {
    await user.click(screen.getByRole('combobox', { name: field }));
    await user.click(await screen.findByRole('option', { name: option }));
  }

  it('keeps every field enabled and the focus on the field, and shows the chosen value at once', async () => {
    const user = userEvent.setup();
    answer(ticketResponse());
    holdPatches();
    renderView();

    const priority = await screen.findByRole('combobox', { name: 'Priority' });
    await user.click(priority);
    await user.click(await screen.findByRole('option', { name: 'Critical' }));

    await waitFor(() => expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')).toHaveLength(1));
    const fields = ['Status', 'Assignee', 'Type', 'Priority'].map((name) =>
      screen.getByRole('combobox', { name }),
    );
    expect(fields.map(isDisabled)).toEqual([false, false, false, false]);
    expect(priority.textContent).toContain('Critical');
    await waitFor(() => expect(document.activeElement).toBe(priority));
  });

  it('sends a change made meanwhile after the pending one, with the version it returned', async () => {
    const user = userEvent.setup();
    answer(ticketResponse());
    const patches = holdPatches();
    renderView();

    await user.click(await screen.findByRole('combobox', { name: 'Priority' }));
    await user.click(await screen.findByRole('option', { name: 'Critical' }));
    await user.click(screen.getByRole('combobox', { name: 'Type' }));
    await user.click(await screen.findByRole('option', { name: 'Feature' }));

    // The second waits for the first.
    await waitFor(() => expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')).toHaveLength(1));
    await patches.release();

    await waitFor(() => expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')).toHaveLength(2));
    expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}').map(({ init }) => init)).toMatchObject([
      { headers: { 'If-Match': 'W/"3"' }, body: { priority: 'critical' } },
      { headers: { 'If-Match': 'W/"4"' }, body: { type: 'feature' } },
    ]);
    await patches.release();
    await waitFor(() => expect(lastToast()?.title).toBe('Type changed to Feature'));
  });

  it('drops the changes queued behind a refused one, with one message', async () => {
    const user = userEvent.setup();
    answer(ticketResponse());
    const refuse = fake.hold('PATCH /api/v1/tickets/{ticketId}');
    renderView();

    await user.click(await screen.findByRole('combobox', { name: 'Priority' }));
    await user.click(await screen.findByRole('option', { name: 'Critical' }));
    await user.click(screen.getByRole('combobox', { name: 'Type' }));
    await user.click(await screen.findByRole('option', { name: 'Feature' }));
    refuse({ status: 412, error: problem(412, 'request.precondition_failed') });

    await waitFor(() => expect(lastToast()).toEqual({ title: CONFLICT, type: 'error' }));
    expect(
      toastAdd.mock.calls.filter(([options]) => (options as { type: string }).type === 'error'),
    ).toHaveLength(1);
    expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')).toHaveLength(1);
    // The fields show what the server holds again.
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Type' }).textContent).toContain('Bug'),
    );
  });

  it('lets Save of the title and the description be pressed while a change of another field is pending', async () => {
    const user = userEvent.setup();
    answer(ticketResponse());
    holdPatches();
    renderView();

    await user.click(await screen.findByRole('button', { name: 'Edit description' }));
    await screen.findByRole('textbox', { name: 'Description' });
    await user.click(screen.getByRole('button', { name: 'Edit title' }));
    await user.click(screen.getByRole('combobox', { name: 'Priority' }));
    await user.click(await screen.findByRole('option', { name: 'Critical' }));

    await waitFor(() => expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')).toHaveLength(1));
    expect(screen.getAllByRole('button', { name: 'Save' }).map(isDisabled)).toEqual([false, false]);
  });

  it('undoes the second change of a field to the value shown when it was made', async () => {
    const user = userEvent.setup();
    answer(ticketResponse());
    const patches = holdPatches();
    renderView();
    await screen.findByRole('combobox', { name: 'Priority' });

    await choose(user, 'Priority', 'Critical');
    await choose(user, 'Priority', 'Low');
    await patches.release();
    await patches.release();
    await waitFor(() => expect(lastToast()?.title).toBe('Priority changed to Low'));

    lastToast().onUndo?.();
    await patches.release();

    await waitFor(() => expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')).toHaveLength(3));
    expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')[2]?.init).toMatchObject({
      headers: { 'If-Match': 'W/"5"' },
      body: { priority: 'critical' },
    });
  });

  it('keeps the pending value of a field while another field changes', async () => {
    const user = userEvent.setup();
    answer(ticketResponse());
    holdPatches();
    renderView();
    await screen.findByRole('combobox', { name: 'Priority' });

    await choose(user, 'Priority', 'Critical');
    await choose(user, 'Type', 'Feature');

    expect(screen.getByRole('combobox', { name: 'Priority' }).textContent).toContain('Critical');
    expect(screen.getByRole('combobox', { name: 'Type' }).textContent).toContain('Feature');
  });

  it('confirms each change of a quick series with its own toast', async () => {
    const user = userEvent.setup();
    answer(ticketResponse());
    const patches = holdPatches();
    renderView();
    await screen.findByRole('combobox', { name: 'Priority' });

    await choose(user, 'Priority', 'Critical');
    await choose(user, 'Type', 'Feature');
    await patches.release();
    await patches.release();

    await waitFor(() =>
      expect(toastTitles()).toEqual(['Priority changed to Critical', 'Type changed to Feature']),
    );
  });

  it('drops only the changes queued before a refusal in the middle; a later one is sent', async () => {
    const user = userEvent.setup();
    answer(ticketResponse());
    const patches = holdPatches();
    renderView();
    await screen.findByRole('combobox', { name: 'Priority' });

    await choose(user, 'Priority', 'Critical');
    await choose(user, 'Type', 'Feature');
    await choose(user, 'Priority', 'Low');
    await patches.release();
    await patches.release({ status: 412, error: problem(412, 'request.precondition_failed') });

    await waitFor(() => expect(lastToast()).toEqual({ title: CONFLICT, type: 'error' }));
    // A ok, B refused, C dropped: never sent.
    expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}').map(({ init }) => init)).toMatchObject([
      { headers: { 'If-Match': 'W/"3"' }, body: { priority: 'critical' } },
      { headers: { 'If-Match': 'W/"4"' }, body: { type: 'feature' } },
    ]);
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Priority' }).textContent).toContain('High'),
    );

    // A change made after the refusal is sent.
    await choose(user, 'Priority', 'Normal');
    await waitFor(() => expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')).toHaveLength(3));
    expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')[2]?.init).toMatchObject({
      body: { priority: 'normal' },
    });
  });

  it('keeps the typed title of a save dropped behind a refused change, without a second message', async () => {
    const user = userEvent.setup();
    answer(ticketResponse());
    const patches = holdPatches();
    renderView();
    await screen.findByRole('combobox', { name: 'Priority' });

    await choose(user, 'Priority', 'Critical');
    await user.click(screen.getByRole('button', { name: 'Edit title' }));
    const title = screen.getByRole('textbox', { name: 'Title' });
    await user.clear(title);
    await user.type(title, 'Totals of invoices are wrong{Enter}');
    await patches.release({ status: 412, error: problem(412, 'request.precondition_failed') });

    await waitFor(() => expect(lastToast()).toEqual({ title: CONFLICT, type: 'error' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('data-pending')).toBe(false),
    );
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Title' }).value).toBe(
      'Totals of invoices are wrong',
    );
    expect(screen.queryByRole('alert')).toBeNull();
    expect(toastAdd).toHaveBeenCalledTimes(1);
    expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')).toHaveLength(1);
  });

  it('undoes a second change of the status to the status shown when it was made', async () => {
    const user = userEvent.setup();
    answer(ticketResponse());
    const statuses = holdChanges('PUT /api/v1/tickets/{ticketId}/status');
    renderView();
    await screen.findByRole('combobox', { name: 'Status' });

    await choose(user, 'Status', 'In verification');
    await choose(user, 'Status', 'To do');
    await statuses.release();
    await statuses.release();
    await waitFor(() => expect(lastToast()?.title).toBe('Status changed to To do'));

    lastToast().onUndo?.();
    await statuses.release();

    await waitFor(() =>
      expect(fake.callsTo('PUT /api/v1/tickets/{ticketId}/status')[2]?.init).toMatchObject({
        headers: { 'If-Match': 'W/"5"' },
        body: { status: 'in_verification' },
      }),
    );
  });

  it('queues a change of the status behind a pending change of another field', async () => {
    const user = userEvent.setup();
    answer(ticketResponse());
    const patches = holdPatches();
    fake.on('PUT /api/v1/tickets/{ticketId}/status', (init) => ({
      data: ticketResponse({
        status: (init as { body: { status: Ticket['status'] } }).body.status,
        version: 5,
      }),
    }));
    renderView();
    await screen.findByRole('combobox', { name: 'Priority' });

    await choose(user, 'Priority', 'Critical');
    await choose(user, 'Status', 'In verification');
    expect(fake.callsTo('PUT /api/v1/tickets/{ticketId}/status')).toHaveLength(0);
    await patches.release();

    await waitFor(() =>
      expect(fake.callsTo('PUT /api/v1/tickets/{ticketId}/status')[0]?.init).toMatchObject({
        headers: { 'If-Match': 'W/"4"' },
      }),
    );
  });
});

describe('title and description', () => {
  it('saves the title with Enter and cancels it with Escape, the focus back on Edit title', async () => {
    const user = userEvent.setup();
    renderAnnouncer();
    answer(ticketResponse());
    fake.on('PATCH /api/v1/tickets/{ticketId}', {
      data: ticketResponse({ title: 'Totals of invoices are wrong', version: 4 }),
    });
    renderView();

    await user.click(await screen.findByRole('button', { name: 'Edit title' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('textbox', { name: 'Title' })).toBeNull();
    expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')).toHaveLength(0);
    // The focus table: an inline editor gives the focus back to its Edit.
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit title' })),
    );

    await user.click(screen.getByRole('button', { name: 'Edit title' }));
    const title = screen.getByRole('textbox', { name: 'Title' });
    await user.clear(title);
    await user.type(title, 'Totals of invoices are wrong{Enter}');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Totals of invoices are wrong' }),
    ).toBeDefined();
    expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')[0]?.init).toMatchObject({
      headers: { 'If-Match': 'W/"3"' },
      body: { title: 'Totals of invoices are wrong' },
    });
    // Shown in the heading, away from the focus on Edit title: said once (A4).
    await waitFor(() => expect(announced()).toBe('Title saved'));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit title' }));
  });

  it('saves the description, says so and gives the focus back to Edit (A4)', async () => {
    const user = userEvent.setup();
    renderAnnouncer();
    answer(ticketResponse());
    fake.on('PATCH /api/v1/tickets/{ticketId}', {
      data: ticketResponse({ description: 'The total shows 22%.', version: 4 }),
    });
    renderView();

    await user.click(await screen.findByRole('button', { name: 'Edit description' }));
    const editor = await screen.findByRole('textbox', { name: 'Description' });
    await user.clear(editor);
    await user.type(editor, 'The total shows 22%.');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(announced()).toBe('Description saved'));
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit description' })),
    );
  });

  it('keeps the typed description and shows the conflict message after a 412 (§17.2)', async () => {
    const user = userEvent.setup();
    answer(ticketResponse());
    fake.on('PATCH /api/v1/tickets/{ticketId}', {
      status: 412,
      error: problem(412, 'request.precondition_failed'),
    });
    renderView();

    await user.click(await screen.findByRole('button', { name: 'Edit description' }));
    const editor = await screen.findByRole('textbox', { name: 'Description' });
    await user.clear(editor);
    await user.type(editor, 'The total shows 22%.');
    const reads = fake.callsTo('GET /api/v1/tickets').length;
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await findFocusedFormError()).toHaveProperty('textContent', CONFLICT);
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveProperty(
      'value',
      'The total shows 22%.',
    );
    await waitFor(() => expect(fake.callsTo('GET /api/v1/tickets').length).toBeGreaterThan(reads));
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveProperty(
      'value',
      'The total shows 22%.',
    );
  });

  it('asks before Cancel discards a typed description (Q10)', async () => {
    const user = userEvent.setup();
    answer(ticketResponse());
    renderView();

    await user.click(await screen.findByRole('button', { name: 'Edit description' }));
    const editor = await screen.findByRole('textbox', { name: 'Description' });
    await user.type(editor, ' More.');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(await screen.findByRole('button', { name: 'Keep editing' }));
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveProperty(
      'value',
      'The total shows **23%**. More.',
    );

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(await screen.findByRole('button', { name: 'Discard changes' }));

    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Description' })).toBeNull());
    expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')).toHaveLength(0);
    // Discarded, the editor gives the focus back to its Edit, not to the page.
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit description' })),
    );
  });

  it('asks when Back is pressed with a typed description (Q10)', async () => {
    const user = userEvent.setup();
    answer(ticketResponse());
    // A page before the ticket's: on the first entry of a tab, Back has nowhere to go.
    window.history.pushState(null, '', '/tickets/ERP-12');
    renderView();

    await user.click(await screen.findByRole('button', { name: 'Edit description' }));
    const editor = await screen.findByRole('textbox', { name: 'Description' });
    await user.type(editor, ' More.');
    window.history.back();
    await user.click(await screen.findByRole('button', { name: 'Keep editing' }));

    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveProperty(
      'value',
      'The total shows **23%**. More.',
    );
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(await screen.findByRole('button', { name: 'Discard changes' }));
    // The closed editor takes back its entry for Back.
    await waitFor(() => expect(window.history.state).toBeNull());
  });
});

describe('read-only fields', () => {
  it('renders a control without its action as text, e.g. in an archived project (S1-04)', async () => {
    answer(ticketResponse({ allowedActions: ['read'] }));
    renderView();

    const details = await screen.findByRole('region', { name: 'Details' });
    expect(within(details).getByText('Bug')).toBeDefined();
    expect(within(details).getByText('High')).toBeDefined();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit title' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit description' })).toBeNull();
  });
});

describe('assignee', () => {
  const ANNA = personReference();
  const JAN = personReference({ id: '0199a3f0-0000-7000-8000-000000000032', displayName: 'Jan' });

  /** The assignable members of the project: the API decides who they are (Q9). */
  function members(...people: PersonReference[]) {
    fake.on('GET /api/v1/projects/{projectId}/members', {
      data: {
        items: people.map(({ id, displayName, githubLogin }) => ({
          user: { id, displayName, githubLogin },
          role: 'developer',
          createdAt: '2026-11-01T09:00:00.000Z',
        })),
        nextCursor: null,
      },
    });
  }

  it('undoes a second assignment to the person shown when it was made (#775)', async () => {
    const user = userEvent.setup();
    answer(ticketResponse({ assignee: null }));
    members(ANNA, JAN);
    const waiting: (() => void)[] = [];
    fake.on('PATCH /api/v1/tickets/{ticketId}', (init) => {
      const { assigneeId } = (init as { body: { assigneeId: string | null } }).body;
      const version = fake.callsTo('PATCH /api/v1/tickets/{ticketId}').length + 3;
      return new Promise((resolve) => {
        waiting.push(() =>
          resolve({
            data: ticketResponse({ assignee: assigneeId === JAN.id ? JAN : null, version }),
          }),
        );
      });
    });
    const release = async () => {
      await waitFor(() => expect(waiting.length).toBeGreaterThan(0));
      waiting.shift()?.();
    };
    renderView();

    await user.click(await screen.findByRole('combobox', { name: 'Assignee' }));
    await user.click(await screen.findByRole('option', { name: 'Jan' }));
    await user.click(screen.getByRole('combobox', { name: 'Assignee' }));
    await user.click(await screen.findByRole('option', { name: 'Unassigned' }));
    await release();
    await release();
    await waitFor(() => expect(lastToast()?.title).toBe('Assignee removed'));

    lastToast().onUndo?.();
    await release();

    await waitFor(() =>
      expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')[2]?.init).toMatchObject({
        headers: { 'If-Match': 'W/"5"' },
        body: { assigneeId: JAN.id },
      }),
    );
  });

  it('offers Assign to me first and Unassigned last, and Undo assigns the previous person', async () => {
    const user = userEvent.setup();
    answer(ticketResponse({ assignee: null }));
    members(ANNA, JAN);
    fake.on('PATCH /api/v1/tickets/{ticketId}', (init) => {
      const { assigneeId } = (init as { body: { assigneeId: string | null } }).body;
      return { data: ticketResponse({ assignee: assigneeId === JAN.id ? JAN : null, version: 4 }) };
    });
    renderView();

    await user.click(await screen.findByRole('combobox', { name: 'Assignee' }));
    const list = await screen.findByRole('listbox', { name: 'People' });
    await waitFor(() =>
      expect(
        within(list)
          .getAllByRole('option')
          .map((option) => option.textContent),
      ).toEqual(['Assign to me', 'Jan', 'Unassigned']),
    );
    expect(fake.callsTo('GET /api/v1/projects/{projectId}/members')[0]?.init).toMatchObject({
      params: { query: { assignable: 'true' } },
    });
    await user.click(within(list).getByRole('option', { name: 'Jan' }));

    await waitFor(() => expect(lastToast()?.title).toBe('Assigned to Jan'));
    expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')[0]?.init).toMatchObject({
      body: { assigneeId: JAN.id },
    });
    lastToast().onUndo?.();
    await waitFor(() =>
      expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')[1]?.init).toMatchObject({
        headers: { 'If-Match': 'W/"4"' },
        body: { assigneeId: null },
      }),
    );
  });

  it('confirms a choice of the bottom sheet on phones with Undo (§18.6)', async () => {
    viewport.isTablet = false;
    const user = userEvent.setup();
    answer(ticketResponse({ assignee: null }));
    members(ANNA, JAN);
    fake.on('PATCH /api/v1/tickets/{ticketId}', { data: ticketResponse({ assignee: JAN }) });
    renderView();

    await user.click(await screen.findByRole('button', { name: 'Assignee: Unassigned' }));
    const sheet = await screen.findByRole('dialog', { name: 'Assignee' });
    await user.click(await within(sheet).findByRole('radio', { name: 'Jan' }));

    await waitFor(() => expect(lastToast()?.title).toBe('Assigned to Jan'));
    expect(lastToast().onUndo).toBeTypeOf('function');
  });

  it('says when to try again a refused read of the people, and reads them again (#471)', async () => {
    const user = userEvent.setup();
    answer(ticketResponse({ assignee: ANNA }));
    members(ANNA, JAN);
    fake.refuse('GET /api/v1/projects/{projectId}/members');
    renderView();

    await user.click(await screen.findByRole('combobox', { name: 'Assignee' }));
    const alert = await screen.findByRole('alert');
    // `h3` under the `h2` of the field panel; **Try again** reads the people again, so no **Reload
    // page**, which would close the picker.
    expect(within(alert).getByRole('heading', { level: 3 }).textContent).toBe('Too many requests');
    expect(alert.textContent).toContain('Try again in 45 seconds.');
    expect(within(alert).queryByRole('link')).toBeNull();
    expect(screen.queryByText('No one found.')).toBeNull();
    // The list says the people are missing; **Unassigned** needs no read and stays.
    expect(screen.getByText('The people could not be loaded.')).toBeDefined();
    expect(
      within(screen.getByRole('listbox', { name: 'People' }))
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Unassigned']);
    fake.answer('GET /api/v1/projects/{projectId}/members');
    // Tab closes the list, which is no stop of Tab (WAI-ARIA APG), and reaches **Try again** next.
    await user.tab();
    expect(document.activeElement?.textContent).toBe('Try again');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    // The button is gone with the error: the input of the picker takes the focus (#608).
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'Assignee' })),
    );
    await user.click(screen.getByRole('combobox', { name: 'Assignee' }));
    expect(await screen.findByRole('option', { name: 'Jan' })).toBeDefined();
  });

  it('keeps the error of a failed typed search after the list closes, and Try again reads it again (#471)', async () => {
    const user = userEvent.setup();
    answer(ticketResponse({ assignee: ANNA }));
    members(ANNA, JAN);
    renderView();

    const input = await screen.findByRole('combobox', { name: 'Assignee' });
    await user.click(input);
    await screen.findByRole('option', { name: 'Jan' });
    fake.refuse('GET /api/v1/projects/{projectId}/members');
    await user.type(input, 'ja');
    expect(await screen.findByText('The people could not be loaded.')).toBeDefined();

    // Tab closes the list; the error of the search stays, and **Try again** is the next stop.
    await user.tab();
    expect(document.activeElement?.textContent).toBe('Try again');
    expect((await screen.findByRole('alert')).textContent).toContain('Try again in 45 seconds.');
    fake.answer('GET /api/v1/projects/{projectId}/members');
    const reads = fake.callsTo('GET /api/v1/projects/{projectId}/members').length;
    await user.keyboard('{Enter}');

    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    const again = fake.callsTo('GET /api/v1/projects/{projectId}/members');
    expect(again).toHaveLength(reads + 1);
    expect(again.at(-1)?.init).toMatchObject({ params: { query: { query: 'ja' } } });
  });

  it('never sends the search of the last opening again when the list opens (#471)', async () => {
    const user = userEvent.setup();
    answer(ticketResponse({ assignee: ANNA }));
    members(ANNA, JAN);
    renderView();

    const input = await screen.findByRole('combobox', { name: 'Assignee' });
    await user.click(input);
    await screen.findByRole('option', { name: 'Jan' });
    fake.refuse('GET /api/v1/projects/{projectId}/members');
    await user.type(input, 'ja');
    await screen.findByText('The people could not be loaded.');
    await user.tab();
    fake.answer('GET /api/v1/projects/{projectId}/members');
    const reads = fake.callsTo('GET /api/v1/projects/{projectId}/members').length;

    await user.click(input);
    await screen.findByRole('option', { name: 'Jan' });
    // Only the search of this opening, which starts empty, is read – never the refused `ja`.
    const queries = fake
      .callsTo('GET /api/v1/projects/{projectId}/members')
      .slice(reads)
      .map((call) => (call.init as { params: { query: { query?: string } } }).params.query.query);
    expect(queries).not.toContain('ja');
  });

  it('shows the message of a failed read of the people in the bottom sheet, never "No one found." (#471)', async () => {
    viewport.isTablet = false;
    const user = userEvent.setup();
    answer(ticketResponse({ assignee: ANNA }));
    fake.on('GET /api/v1/projects/{projectId}/members', { status: 500, error: {} });
    renderView();

    await user.click(await screen.findByRole('button', { name: 'Assignee: Anna' }));
    const sheet = await screen.findByRole('dialog', { name: 'Assignee' });

    expect((await within(sheet).findByRole('alert')).textContent).toBe(
      'Something went wrong. Try again later.',
    );
    expect(within(sheet).queryByText('No one found.')).toBeNull();
    expect(within(sheet).getByRole('radio', { name: 'Unassigned' })).toBeDefined();
    expect(within(sheet).getByRole('button', { name: 'Try again' })).toBeDefined();
  });

  it('offers no Assign to me to a person who cannot be assigned in the project', async () => {
    const user = userEvent.setup();
    answer(ticketResponse({ assignee: null }));
    members(JAN);
    renderView();

    await user.click(await screen.findByRole('combobox', { name: 'Assignee' }));
    const list = await screen.findByRole('listbox', { name: 'People' });

    await waitFor(() =>
      expect(
        within(list)
          .getAllByRole('option')
          .map((option) => option.textContent),
      ).toEqual(['Jan', 'Unassigned']),
    );
  });

  it('searches the people on the server as the person types (Q9)', async () => {
    const user = userEvent.setup();
    answer(ticketResponse({ assignee: null }));
    members(JAN);
    renderView();

    const input = await screen.findByRole('combobox', { name: 'Assignee' });
    // The longest search the server accepts (`LIST_SEARCH_QUERY_MAX_LENGTH`).
    expect(input.getAttribute('maxlength')).toBe('100');
    await user.clear(input);
    await user.type(input, 'ja');

    await waitFor(() =>
      expect(fake.callsTo('GET /api/v1/projects/{projectId}/members').at(-1)?.init).toMatchObject({
        params: { query: { assignable: 'true', query: 'ja' } },
      }),
    );
  });

  it('shows the message of an Undo refused with 422 and reads the ticket again, without a retry', async () => {
    const user = userEvent.setup();
    answer(ticketResponse({ assignee: JAN }));
    members(ANNA, JAN);
    fake.on('PATCH /api/v1/tickets/{ticketId}', () =>
      fake.callsTo('PATCH /api/v1/tickets/{ticketId}').length === 1
        ? { data: ticketResponse({ assignee: null, version: 4 }) }
        : { status: 422, error: problem(422, 'ticket.assignee_not_eligible') },
    );
    renderView();
    await user.click(await screen.findByRole('combobox', { name: 'Assignee' }));
    await user.click(await screen.findByRole('option', { name: 'Unassigned' }));
    await waitFor(() => expect(lastToast()?.title).toBe('Assignee removed'));
    const reads = fake.callsTo('GET /api/v1/tickets').length;

    lastToast().onUndo?.();

    await waitFor(() =>
      expect(lastToast()).toEqual({
        title: 'Only active team members of the project can be assigned.',
        type: 'error',
      }),
    );
    await waitFor(() => expect(fake.callsTo('GET /api/v1/tickets').length).toBeGreaterThan(reads));
    expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')).toHaveLength(2);
  });

  it('gives a Developer only Assign to me, whose take-over has no Undo (Q10)', async () => {
    const user = userEvent.setup();
    answer(ticketResponse({ assignee: JAN, allowedActions: ['read', 'update', 'assign_self'] }));
    fake.on('PATCH /api/v1/tickets/{ticketId}', {
      data: ticketResponse({ assignee: ANNA, allowedActions: ['read', 'update', 'assign_self'] }),
    });
    renderView();

    renderAnnouncer();
    await user.click(await screen.findByRole('button', { name: 'Assign to me' }));

    // No Undo and no toast: the take-over is said, as its focused button only changes its label
    // (#719 step 4b2a, §18.5).
    await waitFor(() => expect(announced()).toBe('Assigned to you'));
    expect(toastAdd).not.toHaveBeenCalled();
    expect(screen.queryByRole('combobox', { name: 'Assignee' })).toBeNull();
    expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')[0]?.init).toMatchObject({
      body: { assigneeId: ANNA.id },
    });
    expect(await screen.findByRole('button', { name: 'Unassign me' })).toBeDefined();
  });

  it('assigns to me pending with the focus (§18.5)', async () => {
    const user = userEvent.setup();
    answer(ticketResponse({ assignee: null, allowedActions: ['read', 'update', 'assign_self'] }));
    const reply = fake.hold('PATCH /api/v1/tickets/{ticketId}');
    renderView();
    renderAnnouncer();

    const assign = await screen.findByRole('button', { name: 'Assign to me' });
    await user.click(assign);

    await expectPending(assign, 'Assign to me', 'Assigning…');
    // The change ends only with the reads after it; the answer is in the cache before.
    const assigned = ticketResponse({
      assignee: ANNA,
      allowedActions: ['read', 'update', 'assign_self'],
    });
    const reads = fake.callsTo('GET /api/v1/tickets/{ticketId}/timeline').length;
    const readsAfter = fake.hold('GET /api/v1/tickets/{ticketId}/timeline');
    reply({ data: assigned });
    await waitFor(() =>
      expect(fake.callsTo('GET /api/v1/tickets/{ticketId}/timeline').length).toBeGreaterThan(reads),
    );
    await expectPending(assign, 'Assign to me', 'Assigning…');
    readsAfter({ data: { items: [], nextCursor: null } });
    expect(await screen.findByRole('button', { name: 'Unassign me' })).toBeDefined();
  });

  it('lets a Developer unassign themselves with Undo', async () => {
    const user = userEvent.setup();
    answer(ticketResponse({ assignee: ANNA, allowedActions: ['read', 'assign_self'] }));
    fake.on('PATCH /api/v1/tickets/{ticketId}', {
      data: ticketResponse({ assignee: null, version: 4, allowedActions: ['read', 'assign_self'] }),
    });
    renderView();

    await user.click(await screen.findByRole('button', { name: 'Unassign me' }));

    await waitFor(() => expect(lastToast()?.onUndo).toBeTypeOf('function'));
    expect(fake.callsTo('PATCH /api/v1/tickets/{ticketId}')[0]?.init).toMatchObject({
      body: { assigneeId: null },
    });
  });

  it('shows the assignee as text without assign and assign_self', async () => {
    answer(ticketResponse({ allowedActions: ['read', 'update'] }));
    renderView();

    const details = await screen.findByRole('region', { name: 'Details' });
    expect(within(details).getByText('Anna')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Assign to me' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Assignee' })).toBeNull();
  });
});
