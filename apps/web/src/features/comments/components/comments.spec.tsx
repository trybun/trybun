// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Comment, EndUserComment } from '@trybun/contracts/comments';
import type { Ticket } from '@trybun/contracts/tickets';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { createFakeApiClient } from '../../../../test/dom/fake-api-client.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { expectFocusedFieldError } from '../../../../test/dom/form-error.js';
import { rateLimitedResult } from '../../../../test/factories/rate-limited.factory.js';
import { ticketResponse } from '../../../../test/factories/ticket.factory.js';
import { attachmentResponse } from '../../../../test/factories/attachment.factory.js';
import { newTicketHref } from '../../portal/hrefs.js';
import { personReference } from '../../../../test/factories/person.factory.js';
import {
  announced,
  announcedInTheEnd,
  expectBusyForm,
  expectEditableForm,
  expectNotPending,
  expectPending,
  renderAnnouncer,
} from '../../../../test/dom/pending.js';

const api = vi.hoisted((): { current: unknown } => ({ current: undefined }));
vi.mock('../../../lib/api-client/browser-api-client.js', () => ({
  get browserApiClient() {
    return api.current;
  },
}));
vi.mock('@trybun/ui/components/toast', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@trybun/ui/components/toast')>()),
  toast: { add: vi.fn() },
}));
vi.mock('next/navigation.js', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/tickets/ERP-12',
  useSearchParams: () => new URLSearchParams(),
}));
vi.stubGlobal('matchMedia', (query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
}));
Object.defineProperty(document, 'execCommand', { value: () => false });

const { TimelineList } = await import('./timeline-list.js');
// The lazily loaded editor is imported before the tests (#511): its first import takes ~0.7 s
// alone and longer under the whole suite, past the 1 s of `findBy*`, so a wait would measure
// the module load instead of the component.
await import('@trybun/ui/components/markdown-editor');

const fake = createFakeApiClient();
api.current = fake.client;
const answerRoute = fake.client.GET.getMockImplementation()!;

/** Refuses the reads of `path` with `429` and its `Retry-After: 45` (§14.4). */
function refuse(path: string) {
  fake.client.GET.mockImplementation((route: string, init?: unknown) =>
    route === path ? rateLimitedResult() : answerRoute(route, init),
  );
}

/** Refuses the later pages of `path` – the reads with a cursor – with `429` (#434). */
function refuseLaterPages(path: string) {
  fake.client.GET.mockImplementation((route: string, init?: unknown) =>
    route === path &&
    (init as { params: { query: { cursor?: string } } }).params.query.cursor !== undefined
      ? rateLimitedResult()
      : answerRoute(route, init),
  );
}

/**
 * The notice of a refused later page (#434): the wait, without **Reload page**, which would drop
 * the pages loaded; **Show more** tries the page again.
 */
function expectLaterPageAlert(alert: HTMLElement, level: number) {
  expect(within(alert).getByRole('heading', { level }).textContent).toBe('Too many requests');
  expect(alert.textContent).toContain('Try again in 45 seconds.');
  expect(within(alert).queryByRole('link')).toBeNull();
}

/**
 * The notice of a refused first read (#433): its heading level and the wait, with **Try again**
 * below it and no **Reload page**, which would drop the page around the list (#719).
 */
function expectRetriedAlert(alert: HTMLElement, level: number) {
  expect(within(alert).getByRole('heading', { level }).textContent).toBe('Too many requests');
  expect(alert.textContent).toContain('Try again in 45 seconds.');
  // Never only the generic message of the error code.
  expect(alert.textContent).not.toContain('Too many requests. Wait a moment and try again.');
  expect(within(alert).queryByRole('link')).toBeNull();
  expect(alert.parentElement?.parentElement?.querySelector('button')?.textContent).toBe(
    'Try again',
  );
}

const COMMENT_ID = '0199a3f0-0000-7000-8000-000000000051';
const AUTHOR = personReference();
const OWN_ID = '0199a3f0-0000-7000-8000-0000000000a1';

function teamComment(overrides: Partial<Comment> = {}): Comment {
  return {
    id: COMMENT_ID,
    ticketId: ticketResponse().id,
    author: AUTHOR,
    body: 'Checked the logs',
    mentions: [],
    attachments: [],
    editedAt: null,
    version: 1,
    createdAt: '2026-11-09T10:00:00.000Z',
    allowedActions: ['read', 'update', 'delete', 'redact', 'read_revisions'],
    kind: 'internal',
    audience: null,
    audienceOrganization: null,
    ...overrides,
  };
}

/** A comment as the portal sees it: without its kind, as every comment there is public. */
function portalComment(overrides: Partial<EndUserComment> = {}): EndUserComment {
  const { id, ticketId, author, body, mentions, attachments, editedAt, version, createdAt } =
    teamComment();
  return {
    ...{ id, ticketId, author, body, mentions, attachments, editedAt, version, createdAt },
    allowedActions: ['read', 'update', 'delete', 'read_revisions'],
    ...overrides,
  };
}

/** A refusal of a comment's text by the API (§17.2). */
function refusedBody(code: 'comment.mention_not_allowed' | 'comment.too_many_mentions') {
  return {
    status: 422,
    error: {
      type: 'about:blank',
      title: 'Unprocessable Content',
      status: 422,
      code,
      errors: [{ pointer: '/body', code: 'field.invalid', detail: code }],
    },
  };
}

/** Records every message of the live region of the page, also one that the next replaced. */
function recordAnnouncements(): () => string[] {
  const region = document.querySelector('[data-slot="announcer"]')!;
  const messages: string[] = [];
  const observer = new MutationObserver((records) => {
    for (const { addedNodes } of records) {
      messages.push(...[...addedNodes].map((node) => node.textContent ?? ''));
    }
  });
  observer.observe(region, { childList: true });
  onTestFinished(() => observer.disconnect());
  return () => messages;
}

function answer(items: object[]) {
  fake.on('GET /api/v1/tickets/{ticketId}/timeline', { data: { items, nextCursor: null } });
  fake.on('GET /api/v1/attachments', { data: { items: [] } });
  fake.on('GET /api/v1/projects/{projectId}', {
    data: { id: ticketResponse().projectId, state: 'active', allowedActions: ['read'] },
  });
}

function renderTimeline(ticket: Ticket | object, isTeam = true) {
  return renderInApp(
    <TimelineList
      ticket={ticket as Ticket}
      isTeam={isTeam}
      attachmentMaxSizeMb={25}
      showMoreLabel="Show more"
      opening={<li>Opened</li>}
      renderEvent={() => null}
    />,
  );
}

afterEach(() => {
  cleanup();
  fake.reset();
  fake.client.GET.mockImplementation(answerRoute);
});

describe('the comment field', () => {
  it('preselects the internal note for the team and names the audience of a public comment', async () => {
    const user = userEvent.setup();
    answer([]);
    renderTimeline(
      ticketResponse({
        visibility: 'my_organization',
        organization: { id: AUTHOR.id, name: 'Acme' },
        allowedActions: ['read', 'add_comment', 'add_internal_note'],
      }),
    );

    expect(await screen.findByRole('radio', { name: 'Internal note' })).toBeDefined();
    expect(screen.getByRole('radio', { name: 'Internal note' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(screen.getByRole('button', { name: 'Add internal note' })).toBeDefined();

    await user.click(screen.getByRole('radio', { name: 'Public comment' }));

    expect(await screen.findByText('Visible to organization Acme')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Comment publicly' })).toBeDefined();
  });

  it('sends the kind and the text, and starts again with an internal note', async () => {
    const user = userEvent.setup();
    answer([]);
    fake.on('POST /api/v1/tickets/{ticketId}/comments', { data: teamComment() });
    renderTimeline(
      ticketResponse({ allowedActions: ['read', 'add_comment', 'add_internal_note'] }),
    );

    await user.type(await screen.findByRole('textbox'), 'Root cause found');
    await user.click(screen.getByRole('button', { name: 'Add internal note' }));

    await waitFor(() =>
      expect(fake.callsTo('POST /api/v1/tickets/{ticketId}/comments')[0]?.init).toMatchObject({
        body: { kind: 'internal', body: 'Root cause found', attachmentIds: [] },
      }),
    );
  });

  it.each([
    ['an internal note', 'Add internal note', 'internal', 'Internal note added'],
    ['a public comment', 'Comment publicly', 'public', 'Public comment added'],
  ] as const)(
    'says %s added by its kind, and gives the focus to the emptied field (A2)',
    async (_kind, submit, kind, message) => {
      const user = userEvent.setup();
      answer([]);
      fake.on('POST /api/v1/tickets/{ticketId}/comments', { data: teamComment({ kind }) });
      renderTimeline(
        ticketResponse({ allowedActions: ['read', 'add_comment', 'add_internal_note'] }),
      );
      renderAnnouncer();

      if (kind === 'public')
        await user.click(screen.getByRole('radio', { name: 'Public comment' }));
      await user.type(await screen.findByRole('textbox'), 'Root cause found');
      // What a screen reader says when a field takes the focus: its label at that moment.
      const labelsOnFocus: (string | null | undefined)[] = [];
      const recordLabel = ({ target }: FocusEvent) => {
        if (target instanceof HTMLTextAreaElement)
          labelsOnFocus.push(target.labels[0]?.textContent);
      };
      document.addEventListener('focusin', recordLabel);
      onTestFinished(() => document.removeEventListener('focusin', recordLabel));
      await user.click(screen.getByRole('button', { name: submit }));

      await waitFor(() => expect(announced()).toBe(message));
      // The form starts again with an internal note, whose new field takes the focus already named
      // so.
      const field = screen.getByRole('textbox', { name: 'Internal note' });
      await waitFor(() => expect(document.activeElement).toBe(field));
      expect(labelsOnFocus).toEqual(['Internal note']);
      expect((field as HTMLTextAreaElement).value).toBe('');
    },
  );

  it('says a comment added in the portal without a kind, and gives the focus to the field', async () => {
    const user = userEvent.setup();
    answer([]);
    fake.on('POST /api/v1/tickets/{ticketId}/comments', { data: portalComment() });
    renderTimeline(ticketResponse({ allowedActions: ['read', 'add_comment'] }), false);
    renderAnnouncer();

    const field = await screen.findByRole('textbox', { name: 'Comment' });
    await user.type(field, 'Thanks');
    await user.click(screen.getByRole('button', { name: 'Comment' }));

    await waitFor(() => expect(announced()).toBe('Comment added'));
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Comment' })),
    );
  });

  it.each([
    ['team view', true],
    ['portal', false],
  ])('starts again without the files of the sent comment in the %s', async (_, isTeam) => {
    const user = userEvent.setup();
    const file = attachmentResponse({ fileName: 'setup.log', status: 'available' });
    answer([]);
    fake.on('POST /api/v1/attachments', { status: 201, data: { items: [file] } });
    fake.on('GET /api/v1/attachments', { data: { items: [file], nextCursor: null } });
    fake.on('POST /api/v1/tickets/{ticketId}/comments', {
      data: isTeam ? teamComment() : portalComment(),
    });
    renderTimeline(
      ticketResponse({
        allowedActions: isTeam
          ? ['read', 'add_comment', 'add_internal_note', 'add_attachment']
          : ['read', 'add_comment'],
      }),
      isTeam,
    );
    const label = isTeam ? 'Internal note' : 'Comment';
    const submit = isTeam ? 'Add internal note' : 'Comment';
    await user.type(await screen.findByRole('textbox', { name: label }), 'See the log');
    await user.upload(
      document.querySelector<HTMLInputElement>('input[type="file"]')!,
      new File(['x'], 'setup.log', { type: 'text/plain' }),
    );
    expect(await screen.findByRole('button', { name: 'Delete setup.log' })).toBeDefined();

    await user.click(screen.getByRole('button', { name: submit }));

    // The file belongs to the comment now: a Delete in the form would take it from there.
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Delete setup.log' })).toBeNull(),
    );
    const field = screen.getByRole('textbox', { name: label });
    await waitFor(() => expect(document.activeElement).toBe(field));

    // The next comment is sent without it.
    await user.type(field, 'And one more thing');
    await user.click(screen.getByRole('button', { name: submit }));
    await waitFor(() =>
      expect(
        fake.callsTo('POST /api/v1/tickets/{ticketId}/comments').map(({ init }) => init),
      ).toMatchObject([
        { body: { attachmentIds: [file.id] } },
        { body: { body: 'And one more thing', attachmentIds: [] } },
      ]),
    );
  });

  it('takes no change from the press until its new form, also while the comment is read (§18.5)', async () => {
    const user = userEvent.setup();
    const file = attachmentResponse({ fileName: 'setup.log', status: 'available' });
    answer([]);
    fake.on('POST /api/v1/attachments', { status: 201, data: { items: [file] } });
    fake.on('GET /api/v1/attachments', { data: { items: [file], nextCursor: null } });
    const reply = fake.hold('POST /api/v1/tickets/{ticketId}/comments');
    renderTimeline(
      ticketResponse({
        allowedActions: ['read', 'add_comment', 'add_internal_note', 'add_attachment'],
      }),
    );
    const field = await screen.findByRole<HTMLTextAreaElement>('textbox', {
      name: 'Internal note',
    });
    await user.type(field, 'See the log');
    await user.upload(
      document.querySelector<HTMLInputElement>('input[type="file"]')!,
      new File(['x'], 'setup.log', { type: 'text/plain' }),
    );
    const remove = await screen.findByRole('button', { name: 'Delete setup.log' });
    expectEditableForm(field);
    const sent = field.value;

    await user.click(screen.getByRole('button', { name: 'Add internal note' }));
    await waitFor(() => expectBusyForm(field));
    // The comment is saved, but the timeline that shows it is not read yet: the file is still in
    // the form and belongs to the comment.
    const timeline = fake.hold('GET /api/v1/tickets/{ticketId}/timeline');
    const reads = fake.callsTo('GET /api/v1/tickets/{ticketId}/timeline').length;
    reply({ data: teamComment() });
    await waitFor(() =>
      expect(fake.callsTo('GET /api/v1/tickets/{ticketId}/timeline').length).toBeGreaterThan(reads),
    );

    expectBusyForm(field);
    await user.click(remove);
    await user.type(field, ' and more');
    await user.click(field);
    fireEvent.paste(field, {
      clipboardData: {
        files: [new File(['y'], 'late.log', { type: 'text/plain' })],
        types: ['Files'],
        getData: () => '',
      },
    });
    await user.click(screen.getByRole('radio', { name: 'Public comment' }));
    expect(field.value).toBe(sent);
    expect(screen.getByRole('radio', { name: 'Internal note' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(fake.callsTo('DELETE /api/v1/attachments/{attachmentId}')).toHaveLength(0);
    expect(fake.callsTo('POST /api/v1/attachments')).toHaveLength(1);

    timeline({ data: { items: [], nextCursor: null } });
    await waitFor(() => expectEditableForm(screen.getByRole('textbox', { name: 'Internal note' })));
  });

  it('says the end of a check once while the sent form and its comment both show the file (item 47)', async () => {
    const user = userEvent.setup();
    const file = attachmentResponse({
      // Its own file: a state of a file is said once per page, which the tests share.
      id: '0199a3f0-0000-7000-8000-0000000000b9',
      fileName: 'setup.log',
      status: 'quarantine',
      uploadedBy: personReference({ id: OWN_ID }),
    });
    // Another person's file being checked: the timeline reads two files, the form one, so each
    // place learns the end of the check from a read of its own.
    const others = attachmentResponse({
      id: '0199a3f0-0000-7000-8000-0000000000ba',
      fileName: 'others.log',
      status: 'quarantine',
    });
    const earlier = {
      type: 'comment',
      comment: portalComment({ id: '0199a3f0-0000-7000-8000-0000000000bb', attachments: [others] }),
    };
    answer([earlier]);
    fake.on('GET /api/v1/users/me', { data: { id: OWN_ID } });
    fake.on('POST /api/v1/attachments', { status: 201, data: { items: [file] } });
    fake.on('GET /api/v1/attachments', { data: { items: [file], nextCursor: null } });
    const reply = fake.hold('POST /api/v1/tickets/{ticketId}/comments');
    renderTimeline(ticketResponse({ allowedActions: ['read', 'add_comment'] }), false);
    renderAnnouncer();
    const messages = recordAnnouncements();
    await user.type(await screen.findByRole('textbox', { name: 'Comment' }), 'See the log');
    await user.upload(
      document.querySelector<HTMLInputElement>('input[type="file"]')!,
      new File(['x'], 'setup.log', { type: 'text/plain' }),
    );
    // The comment's file and the form's.
    await waitFor(() => expect(screen.getAllByText('Checking…')).toHaveLength(2));
    await user.click(screen.getByRole('button', { name: 'Comment' }));

    // The comment is read with its file, and the check has ended: the form reads it first.
    answer([earlier, { type: 'comment', comment: portalComment({ attachments: [file] }) }]);
    const readByForm = Promise.withResolvers<object>();
    const readByTimeline = Promise.withResolvers<object>();
    fake.on('GET /api/v1/attachments', (init) => {
      const { id } = (init as { params: { query: { id: string[] } } }).params.query;
      return id.length === 1 ? readByForm.promise : readByTimeline.promise;
    });
    const available = { ...file, status: 'available' };
    reply({ data: portalComment({ attachments: [file] }) });
    await waitFor(() => expect(screen.getAllByText('Checking…')).toHaveLength(3));
    readByForm.resolve({ data: { items: [available], nextCursor: null } });
    // One message, which nothing replaces (#809).
    await waitFor(() => expect(messages()).toEqual(['setup.log: Available. Comment added']));

    readByTimeline.resolve({ data: { items: [others, available], nextCursor: null } });
    expect(await screen.findByRole('link', { name: 'setup.log' })).toBeDefined();
    await announcedInTheEnd();
    expect(messages()).toHaveLength(1);
  });

  it('keeps the files and the text of a comment that was refused', async () => {
    const user = userEvent.setup();
    const file = attachmentResponse({ fileName: 'setup.log', status: 'available' });
    answer([]);
    fake.on('POST /api/v1/attachments', { status: 201, data: { items: [file] } });
    fake.on('GET /api/v1/attachments', { data: { items: [file], nextCursor: null } });
    fake.on('POST /api/v1/tickets/{ticketId}/comments', { status: 500, error: {} });
    renderTimeline(ticketResponse({ allowedActions: ['read', 'add_comment'] }), false);
    const field = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Comment' });
    await user.type(field, 'See the log');
    await user.upload(
      document.querySelector<HTMLInputElement>('input[type="file"]')!,
      new File(['x'], 'setup.log', { type: 'text/plain' }),
    );
    await screen.findByRole('button', { name: 'Delete setup.log' });

    await user.click(screen.getByRole('button', { name: 'Comment' }));

    expect(await screen.findByText('Something went wrong. Try again later.')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Delete setup.log' })).toBeDefined();
    expect(field.value).toContain('See the log');
    // It takes changes again.
    expectEditableForm(field);
    await user.type(field, ' again');
    expect(field.value).toContain(' again');
  });

  it('gives a new editor on its Write tab after a comment sent from the Preview tab', async () => {
    const user = userEvent.setup();
    answer([]);
    fake.on('POST /api/v1/tickets/{ticketId}/comments', { data: teamComment() });
    renderTimeline(
      ticketResponse({ allowedActions: ['read', 'add_comment', 'add_internal_note'] }),
    );

    await user.type(await screen.findByRole('textbox'), 'Root cause found');
    await user.click(screen.getByRole('tab', { name: 'Preview' }));
    await user.click(screen.getByRole('button', { name: 'Add internal note' }));

    const field = await screen.findByRole('textbox', { name: 'Internal note' });
    await waitFor(() => expect(document.activeElement).toBe(field));
    expect(screen.getByRole('tab', { name: 'Write' }).getAttribute('aria-selected')).toBe('true');
  });

  it.each([
    [
      'comment.mention_not_allowed',
      'You can mention only people who can see this ticket and this internal note.',
    ],
    ['comment.too_many_mentions', 'An internal note can mention at most 50 people.'],
  ] as const)('names the kind in the refusal %s of a note (§6.1)', async (code, message) => {
    const user = userEvent.setup();
    answer([]);
    fake.on('POST /api/v1/tickets/{ticketId}/comments', refusedBody(code));
    renderTimeline(
      ticketResponse({ allowedActions: ['read', 'add_comment', 'add_internal_note'] }),
    );

    await user.type(await screen.findByRole('textbox'), 'Ask @someone');
    await user.click(screen.getByRole('button', { name: 'Add internal note' }));

    expect(await screen.findByText(message)).toBeDefined();
  });

  it('names no kind in the portal: the field, its errors, the editor and its message (§6.1)', async () => {
    const user = userEvent.setup();
    answer([{ type: 'comment', comment: portalComment() }]);
    fake.on('POST /api/v1/tickets/{ticketId}/comments', refusedBody('comment.mention_not_allowed'));
    fake.on('PATCH /api/v1/comments/{commentId}', {
      data: portalComment({ body: 'Checked again', version: 2 }),
    });
    renderTimeline(ticketResponse({ allowedActions: ['read', 'add_comment'] }), false);
    renderAnnouncer();

    await user.click(await screen.findByRole('button', { name: 'Comment' }));
    expect(await screen.findByText('Write the comment')).toBeDefined();
    await user.type(screen.getByRole('textbox', { name: 'Comment' }), 'Ask @someone');
    await user.click(screen.getByRole('button', { name: 'Comment' }));
    expect(
      await screen.findByText(
        'You can mention only people who can see this ticket and this comment.',
      ),
    ).toBeDefined();

    await user.click(screen.getByRole('button', { name: 'Actions of the comment' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    const editor = await screen.findByRole('textbox', { name: 'Edit the comment' });
    await user.type(editor, ' again');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(announced()).toBe('Comment saved'));
  });

  it('names the field and its error by the kind of the comment written (§6.1)', async () => {
    const user = userEvent.setup();
    answer([]);
    renderTimeline(
      ticketResponse({ allowedActions: ['read', 'add_comment', 'add_internal_note'] }),
    );

    await user.click(await screen.findByRole('button', { name: 'Add internal note' }));
    expect(await screen.findByText('Write the internal note')).toBeDefined();

    await user.click(screen.getByRole('radio', { name: 'Public comment' }));
    expect(screen.getByRole('textbox', { name: 'Public comment' })).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Comment publicly' }));
    expect(await screen.findByText('Write the public comment')).toBeDefined();
  });

  it('sends a note pending with the focus, never for a refused empty one (§18.5)', async () => {
    const user = userEvent.setup();
    answer([]);
    const reply = fake.hold('POST /api/v1/tickets/{ticketId}/comments');
    renderTimeline(
      ticketResponse({ allowedActions: ['read', 'add_comment', 'add_internal_note'] }),
    );
    renderAnnouncer();
    const send = await screen.findByRole('button', { name: 'Add internal note' });

    await user.click(send);
    await expectNotPending(send);

    await user.type(await screen.findByRole('textbox'), 'Root cause found');
    await user.click(send);

    await expectPending(send, 'Add internal note', 'Sending…');
    reply({ data: teamComment() });
    // The form of the next comment.
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Add internal note' }).hasAttribute('data-pending'),
      ).toBe(false),
    );
  });

  it('offers Create a new ticket in the portal on a ticket closed for comments (§4.3)', async () => {
    answer([]);
    renderTimeline({ ...ticketResponse({ allowedActions: ['read'] }) }, false);

    expect(await screen.findByText('This ticket is closed for comments.')).toBeDefined();
    // A plain link styled as a button: Base UI's Button is never rendered as a link.
    const link = screen.getByRole('link', { name: 'Create a new ticket' });
    expect(link.getAttribute('href')).toBe(newTicketHref(ticketResponse().projectId));
    expect(link.getAttribute('type')).toBeNull();
  });
});

describe('a text sent from the Preview tab', () => {
  // The error of the text takes the focus through the Write tab, which shows the field (#790).
  function expectWriteSelected() {
    expect(screen.getByRole('tab', { name: 'Write' }).getAttribute('aria-selected')).toBe('true');
  }

  it('gives an empty note its error with the focus in the field (§18.5)', async () => {
    const user = userEvent.setup();
    answer([]);
    renderTimeline(
      ticketResponse({ allowedActions: ['read', 'add_comment', 'add_internal_note'] }),
    );

    await user.click(await screen.findByRole('tab', { name: 'Preview' }));
    await user.click(screen.getByRole('button', { name: 'Add internal note' }));

    await expectFocusedFieldError(
      screen.getByRole('textbox', { name: 'Internal note' }),
      'Write the internal note',
    );
    expectWriteSelected();
  });

  it('gives a refusal of the server the focus in the field (§18.5)', async () => {
    const user = userEvent.setup();
    answer([]);
    fake.on('POST /api/v1/tickets/{ticketId}/comments', refusedBody('comment.mention_not_allowed'));
    renderTimeline(
      ticketResponse({ allowedActions: ['read', 'add_comment', 'add_internal_note'] }),
    );

    await user.type(await screen.findByRole('textbox'), 'Ask @someone');
    await user.click(screen.getByRole('tab', { name: 'Preview' }));
    await user.click(screen.getByRole('button', { name: 'Add internal note' }));

    await expectFocusedFieldError(
      screen.getByRole('textbox', { name: 'Internal note' }),
      'You can mention only people who can see this ticket and this internal note.',
    );
    expectWriteSelected();
  });

  it('gives an emptied edit its error with the focus in the field (§18.5)', async () => {
    const user = userEvent.setup();
    answer([{ type: 'comment', comment: teamComment() }]);
    renderTimeline(ticketResponse());

    await user.click(await screen.findByRole('button', { name: 'Actions of the internal note' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    const editor = await screen.findByRole('textbox', { name: 'Edit the internal note' });
    await user.clear(editor);
    await user.click(screen.getByRole('tab', { name: 'Preview' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await expectFocusedFieldError(editor, 'Write the internal note');
    expectWriteSelected();
  });
});

describe('the preview of a comment', () => {
  it.each([
    ['the team view', true, 'body'],
    ['the portal', false, 'body-reading'],
  ] as const)('has the size of the comment in %s', async (_view, isTeam, variant) => {
    const user = userEvent.setup();
    answer([]);
    renderTimeline(ticketResponse({ allowedActions: ['read', 'add_comment'] }), isTeam);

    await user.click(await screen.findByRole('tab', { name: 'Preview' }));

    const empty = await screen.findByText('Nothing to preview');
    expect(empty.getAttribute('data-variant')).toBe(variant);
  });

  it('is compact in the redaction of a comment, which only the team opens', async () => {
    const user = userEvent.setup();
    answer([{ type: 'comment', comment: teamComment() }]);
    fake.on('GET /api/v1/comments/{commentId}/revisions', {
      data: { items: [], nextCursor: null },
    });
    renderTimeline(ticketResponse());

    await user.click(await screen.findByRole('button', { name: 'Actions of the internal note' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Redact' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Redact the internal note' }));
    await user.click(await dialog.findByRole('tab', { name: 'Preview' }));

    const preview = (await dialog.findByText('Checked the logs', { selector: 'p' })).closest(
      '[data-slot="markdown"]',
    );
    expect(preview?.getAttribute('data-size')).toBe('compact');
  });

  it('redacts pending with the focus (§18.5)', async () => {
    const user = userEvent.setup();
    answer([{ type: 'comment', comment: teamComment() }]);
    fake.on('GET /api/v1/comments/{commentId}/revisions', {
      data: { items: [], nextCursor: null },
    });
    const reply = fake.hold('POST /api/v1/comments/{commentId}/redaction');
    renderTimeline(ticketResponse());
    renderAnnouncer();

    await user.click(await screen.findByRole('button', { name: 'Actions of the internal note' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Redact' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Redact the internal note' }));
    const redact = dialog.getByRole('button', { name: 'Redact internal note' });
    await waitFor(() => expect(redact.hasAttribute('disabled')).toBe(false));
    await user.click(redact);

    await expectPending(redact, 'Redact internal note', 'Redacting…');
    reply({ data: teamComment() });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

describe('a comment', () => {
  it('labels an internal note and opens the history from "edited" (§6.1)', async () => {
    const user = userEvent.setup();
    answer([{ type: 'comment', comment: teamComment({ editedAt: '2026-11-09T11:00:00.000Z' }) }]);
    fake.on('GET /api/v1/comments/{commentId}/revisions', {
      data: {
        items: [
          {
            id: COMMENT_ID,
            body: 'First words',
            mentions: [],
            author: AUTHOR,
            writtenAt: '2026-11-09T10:00:00.000Z',
          },
        ],
        nextCursor: null,
      },
    });
    renderTimeline(ticketResponse());

    const item = within((await screen.findByText('Checked the logs')).closest('li')!);
    expect(item.getByText('Internal note')).toBeDefined();
    await user.click(item.getByRole('button', { name: 'edited – show the edit history' }));

    expect(await screen.findByRole('dialog', { name: 'Edit history' })).toBeDefined();
    // The earlier versions have the size of the comment in the team view.
    const version = await screen.findByText('First words');
    expect(version.closest('[data-slot="markdown"]')?.getAttribute('data-size')).toBe('compact');
  });

  it('shows the text as UI text in the team view and as reading text in the portal', async () => {
    answer([{ type: 'comment', comment: teamComment() }]);
    const team = renderTimeline(ticketResponse());

    const inTeam = (await screen.findByText('Checked the logs')).closest('[data-slot="markdown"]');
    expect(inTeam?.getAttribute('data-size')).toBe('compact');
    team.unmount();

    answer([{ type: 'comment', comment: teamComment() }]);
    renderTimeline(ticketResponse(), false);

    const inPortal = (await screen.findByText('Checked the logs')).closest(
      '[data-slot="markdown"]',
    );
    expect(inPortal?.getAttribute('data-size')).toBe('reading');
  });

  it('shows "edited" as text to someone who may not read the history (Q3)', async () => {
    const comment: EndUserComment = {
      ...teamComment({ editedAt: '2026-11-09T11:00:00.000Z', allowedActions: ['read'] }),
    };
    answer([{ type: 'comment', comment }]);
    renderTimeline(ticketResponse(), false);

    expect(await screen.findByText('edited')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'edited – show the edit history' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Actions of the/ })).toBeNull();
  });

  it('deletes a comment after the confirmation, with the version the person has seen', async () => {
    const user = userEvent.setup();
    answer([{ type: 'comment', comment: teamComment({ version: 3 }) }]);
    fake.on('DELETE /api/v1/comments/{commentId}', { status: 204 });
    renderTimeline(ticketResponse());

    await user.click(await screen.findByRole('button', { name: 'Actions of the internal note' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    const dialog = within(
      await screen.findByRole('alertdialog', { name: 'Delete this internal note?' }),
    );
    await user.click(dialog.getByRole('button', { name: 'Delete internal note' }));

    await waitFor(() =>
      expect(fake.callsTo('DELETE /api/v1/comments/{commentId}')[0]?.init).toMatchObject({
        params: { path: { commentId: COMMENT_ID } },
        headers: { 'If-Match': 'W/"3"' },
      }),
    );
  });

  it('says a deleted comment and keeps the focus in the timeline, on the next comment (A2, #775)', async () => {
    const user = userEvent.setup();
    renderAnnouncer();
    const next = teamComment({ id: '0199a3f0-0000-7000-8000-000000000052', body: 'Fixed' });
    answer([
      { type: 'comment', comment: teamComment() },
      { type: 'comment', comment: next },
    ]);
    const reply = fake.hold('DELETE /api/v1/comments/{commentId}');
    renderTimeline(ticketResponse());

    const [actions] = await screen.findAllByRole('button', {
      name: 'Actions of the internal note',
    });
    await user.click(actions!);
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    const dialog = within(
      await screen.findByRole('alertdialog', { name: 'Delete this internal note?' }),
    );
    await user.click(dialog.getByRole('button', { name: 'Delete internal note' }));
    await waitFor(() => expect(announced()).toBe('Deleting…'));
    answer([{ type: 'comment', comment: next }]);
    reply({ status: 204 });

    await waitFor(() => expect(announced()).toBe('Internal note deleted'));
    await waitFor(() => expect(screen.queryByText('Checked the logs')).toBeNull());
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Actions of the internal note' }),
      ),
    );
  });

  it('saves an edited comment, says so and gives the focus back to its menu (A4)', async () => {
    const user = userEvent.setup();
    renderAnnouncer();
    answer([{ type: 'comment', comment: teamComment() }]);
    fake.on('PATCH /api/v1/comments/{commentId}', {
      data: teamComment({ body: 'Checked the logs again', version: 2 }),
    });
    renderTimeline(ticketResponse());

    await user.click(await screen.findByRole('button', { name: 'Actions of the internal note' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    const editor = await screen.findByRole('textbox', { name: 'Edit the internal note' });
    await user.type(editor, ' again');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(announced()).toBe('Internal note saved'));
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Actions of the internal note' }),
    );
  });

  it('takes no change of an edited comment while it is saved, and gives it back refused (§18.5)', async () => {
    const user = userEvent.setup();
    answer([{ type: 'comment', comment: teamComment() }]);
    const reply = fake.hold('PATCH /api/v1/comments/{commentId}');
    renderTimeline(ticketResponse());
    await user.click(await screen.findByRole('button', { name: 'Actions of the internal note' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    const editor = await screen.findByRole<HTMLTextAreaElement>('textbox', {
      name: 'Edit the internal note',
    });
    await user.type(editor, ' again');
    const sent = editor.value;

    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expectBusyForm(editor));
    await user.type(editor, ' lost');
    // Cancel would close an editor whose change is on its way.
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(editor.value).toBe(sent);

    reply({ status: 500, error: {} });
    expect(await screen.findByText('Something went wrong. Try again later.')).toBeDefined();
    expectEditableForm(editor);
    expect(editor.value).toBe(sent);
  });

  it('refuses an emptied comment with the error that names its kind (§6.1)', async () => {
    const user = userEvent.setup();
    answer([
      { type: 'comment', comment: teamComment({ kind: 'public', audience: 'all_customers' }) },
    ]);
    renderTimeline(ticketResponse());

    await user.click(await screen.findByRole('button', { name: 'Actions of the public comment' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    await user.clear(await screen.findByRole('textbox', { name: 'Edit the public comment' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Write the public comment')).toBeDefined();
    expect(fake.callsTo('PATCH /api/v1/comments/{commentId}')).toHaveLength(0);
  });

  it('closes an unchanged comment on Save without a request or a message', async () => {
    const user = userEvent.setup();
    renderAnnouncer();
    answer([{ type: 'comment', comment: teamComment() }]);
    renderTimeline(ticketResponse());

    await user.click(await screen.findByRole('button', { name: 'Actions of the internal note' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    await screen.findByRole('textbox', { name: 'Edit the internal note' });
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Actions of the internal note' }),
      ),
    );
    expect(fake.callsTo('PATCH /api/v1/comments/{commentId}')).toHaveLength(0);
    expect(await announcedInTheEnd()).not.toBe('Internal note saved');
  });

  it('gives the focus back to the menu of a comment when its editor is cancelled', async () => {
    const user = userEvent.setup();
    answer([{ type: 'comment', comment: teamComment() }]);
    renderTimeline(ticketResponse());

    await user.click(await screen.findByRole('button', { name: 'Actions of the internal note' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    await screen.findByRole('textbox', { name: 'Edit the internal note' });
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Actions of the internal note' }),
      ),
    );
  });

  it('shows a hidden mentioned person as Customer (§5.4)', async () => {
    answer([
      {
        type: 'comment',
        comment: teamComment({
          kind: 'public',
          audience: 'all_customers',
          body: 'Thanks @{customer}',
          mentions: [personReference({ id: 'customer', displayName: null })],
        }),
      },
    ]);
    renderTimeline(ticketResponse());

    expect(await screen.findByText('@Customer')).toBeDefined();
  });

  it('shows a mentioned person without a name by their login, with one @ (#727)', async () => {
    const anna = personReference({ displayName: null, githubLogin: 'anowak' });
    answer([
      {
        type: 'comment',
        comment: teamComment({ body: `Ask @{${anna.id}}`, mentions: [anna] }),
      },
    ]);
    renderTimeline(ticketResponse());

    expect(await screen.findByText('@anowak')).toBeDefined();
    expect(screen.queryByText('@@anowak')).toBeNull();
  });

  it('redacts only after every earlier version is listed (Q9)', async () => {
    const user = userEvent.setup();
    const revision = (n: number) => ({
      id: `0199a3f0-0000-7000-8000-0000000006${n.toString().padStart(2, '0')}`,
      body: `Version ${n}`,
      mentions: [],
      author: AUTHOR,
      writtenAt: '2026-11-09T10:00:00.000Z',
    });
    answer([{ type: 'comment', comment: teamComment() }]);
    fake.on('GET /api/v1/comments/{commentId}/revisions', (init) =>
      (init as { params: { query: { cursor?: string } } }).params.query.cursor === undefined
        ? { data: { items: [revision(1)], nextCursor: 'next' } }
        : { data: { items: [revision(2)], nextCursor: null } },
    );
    fake.on('POST /api/v1/comments/{commentId}/redaction', { data: teamComment() });
    renderTimeline(ticketResponse());

    await user.click(await screen.findByRole('button', { name: 'Actions of the internal note' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Redact' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Redact the internal note' }));
    await dialog.findByText(/Version 1|Anna/);
    expect(
      dialog.getByRole('button', { name: 'Redact internal note' }).hasAttribute('disabled'),
    ).toBe(true);
    // What **Show more** moves the focus to: the checkbox of a version, in the dialog only.
    const [version] = dialog.getAllByRole('checkbox');
    expect(version?.getAttribute('data-load-more-item')).toBe(revision(1).id);

    await user.click(dialog.getByRole('button', { name: 'Show more' }));
    await waitFor(() =>
      expect(
        dialog.getByRole('button', { name: 'Redact internal note' }).hasAttribute('disabled'),
      ).toBe(false),
    );
    await user.click(dialog.getByRole('button', { name: 'Redact internal note' }));

    await waitFor(() =>
      expect(fake.callsTo('POST /api/v1/comments/{commentId}/redaction')[0]?.init).toMatchObject({
        body: { purgeRevisionIds: [revision(1).id, revision(2).id] },
      }),
    );
  });
});

describe('the files of the comments while they are checked (§18.5, Q7)', () => {
  const LOG_ID = '0199a3f0-0000-7000-8000-0000000000b1';
  const IMAGE_ID = '0199a3f0-0000-7000-8000-0000000000b2';
  const SECOND_COMMENT_ID = '0199a3f0-0000-7000-8000-000000000052';
  const log = attachmentResponse({ id: LOG_ID, fileName: 'setup.log', commentId: COMMENT_ID });
  const image = attachmentResponse({
    id: IMAGE_ID,
    fileName: 'screenshot.png',
    contentType: 'image/png',
    isImage: true,
    commentId: SECOND_COMMENT_ID,
  });
  const requestedIds = () =>
    fake
      .callsTo('GET /api/v1/attachments')
      .map(({ init }) => (init as { params: { query: { id: string[] } } }).params.query.id);
  const answerFiles = (items: object[]) =>
    fake.on('GET /api/v1/attachments', { data: { items, nextCursor: null } });

  it.each([
    ['team view', true],
    ['portal', false],
  ])('follow their checks in the %s with one request, until none is left', async (_, isTeam) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    onTestFinished(() => void vi.useRealTimers());
    const comment = isTeam ? teamComment : portalComment;
    // The first file is only attached; the second is an image its comment also shows in the text.
    answer([
      { type: 'comment', comment: comment({ attachments: [log] }) },
      {
        type: 'comment',
        comment: comment({
          id: SECOND_COMMENT_ID,
          body: `![The error](/api/v1/attachments/${IMAGE_ID}/content)`,
          attachments: [image],
        }),
      },
    ]);
    answerFiles([log, image]);
    renderTimeline(ticketResponse(), isTeam);

    expect(await screen.findAllByText('Checking…')).toHaveLength(2);
    await waitFor(() => expect(requestedIds()).toHaveLength(1));
    expect(requestedIds()[0]?.toSorted()).toEqual([LOG_ID, IMAGE_ID]);
    expect(screen.queryByRole('img', { name: 'The error' })).toBeNull();

    answerFiles([
      { ...log, status: 'infected' },
      { ...image, status: 'available' },
    ]);
    await vi.advanceTimersByTimeAsync(3_000);

    await waitFor(() => expect(screen.queryByText('Checking…')).toBeNull());
    expect(screen.getByText('File removed: malware detected')).toBeDefined();
    // The released image is shown in the text of its comment too.
    expect(screen.getByRole('img', { name: 'The error' })).toBeDefined();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(requestedIds()).toHaveLength(2);
    // The timeline itself, page by page, is never polled.
    expect(fake.callsTo('GET /api/v1/tickets/{ticketId}/timeline')).toHaveLength(1);
  });

  it('follow their check after a failed first read, which nothing on the page shows', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    onTestFinished(() => void vi.useRealTimers());
    answer([{ type: 'comment', comment: teamComment({ attachments: [log] }) }]);
    fake.refuse('GET /api/v1/attachments');
    renderTimeline(ticketResponse());
    await waitFor(() => expect(requestedIds()).toHaveLength(1));

    fake.answer('GET /api/v1/attachments');
    answerFiles([{ ...log, status: 'available' }]);
    await vi.advanceTimersByTimeAsync(30_000);

    await waitFor(() => expect(screen.queryByText('Checking…')).toBeNull());
    expect(requestedIds()).toHaveLength(2);
  });

  it('never go back to Checking… when the read of a further file fails', async () => {
    answer([{ type: 'comment', comment: teamComment({ attachments: [log] }) }]);
    answerFiles([{ ...log, status: 'available' }]);
    const { client } = renderTimeline(ticketResponse());
    await waitFor(() => expect(screen.queryByText('Checking…')).toBeNull());

    // Another comment with a file being checked joins; the read of both files is refused.
    answer([
      { type: 'comment', comment: teamComment({ attachments: [log] }) },
      { type: 'comment', comment: teamComment({ id: SECOND_COMMENT_ID, attachments: [image] }) },
    ]);
    fake.refuse('GET /api/v1/attachments');
    await client.refetchQueries({ queryKey: ['comments'] });
    await screen.findByText('screenshot.png');
    await waitFor(() => expect(requestedIds()).toHaveLength(2));
    await waitFor(() => expect(client.isFetching()).toBe(0));

    // Only the new file is being checked.
    expect(screen.getAllByText('Checking…')).toHaveLength(1);
  });

  it('keep the end of a check the timeline holds over an older answer by their IDs', async () => {
    // The text links the file, so it is asked for by its ID too, and that answer is behind.
    answer([
      {
        type: 'comment',
        comment: teamComment({
          body: `[setup.log](/api/v1/attachments/${LOG_ID}/content)`,
          attachments: [{ ...log, status: 'available' }],
        }),
      },
    ]);
    answerFiles([log]);
    const { client } = renderTimeline(ticketResponse());
    await waitFor(() => expect(requestedIds()).toHaveLength(1));
    await waitFor(() => expect(client.isFetching()).toBe(0));

    expect(screen.queryByText('Checking…')).toBeNull();
  });

  it("show the ticket's own image a comment references in its text (§13.3)", async () => {
    answer([
      {
        type: 'comment',
        comment: teamComment({ body: `![The error](/api/v1/attachments/${IMAGE_ID}/content)` }),
      },
    ]);
    answerFiles([
      { ...image, status: 'available', commentId: null, ticketId: ticketResponse().id },
    ]);
    renderTimeline(ticketResponse());

    expect(await screen.findByRole('img', { name: 'The error' })).toBeDefined();
    expect(requestedIds()).toEqual([[IMAGE_ID]]);
  });

  it('are not read by their IDs once the timeline holds the ends of their checks', async () => {
    answer([
      { type: 'comment', comment: teamComment({ attachments: [{ ...log, status: 'available' }] }) },
    ]);
    renderTimeline(ticketResponse());

    await screen.findByText('setup.log');
    expect(requestedIds()).toHaveLength(0);
  });
});

describe('when a read is refused with 429 (#433)', () => {
  it('shows the wait and Try again in place of the timeline, never Reload page (#719)', async () => {
    answer([]);
    refuse('/api/v1/tickets/{ticketId}/timeline');
    renderTimeline(ticketResponse());

    // `h3` under the `h2` of the history of the ticket.
    expectRetriedAlert(await screen.findByRole('alert'), 3);
  });

  it('shows the wait and Try again in the edit history, never Reload page, which would close it', async () => {
    const user = userEvent.setup();
    answer([{ type: 'comment', comment: teamComment({ editedAt: '2026-11-09T11:00:00.000Z' }) }]);
    refuse('/api/v1/comments/{commentId}/revisions');
    renderTimeline(ticketResponse());

    const item = within((await screen.findByText('Checked the logs')).closest('li')!);
    await user.click(item.getByRole('button', { name: 'edited – show the edit history' }));

    // `h3` under the `h2` title of the dialog.
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit history' }));
    expectRetriedAlert(await dialog.findByRole('alert'), 3);
  });

  it('shows the wait and Try again in the versions of the redaction, never Reload page', async () => {
    const user = userEvent.setup();
    answer([{ type: 'comment', comment: teamComment() }]);
    refuse('/api/v1/comments/{commentId}/revisions');
    renderTimeline(ticketResponse());

    await user.click(await screen.findByRole('button', { name: 'Actions of the internal note' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Redact' }));

    const dialog = within(await screen.findByRole('dialog', { name: 'Redact the internal note' }));
    expectRetriedAlert(await dialog.findByRole('alert'), 3);
    expect(
      dialog.getByRole('button', { name: 'Redact internal note' }).hasAttribute('disabled'),
    ).toBe(true);
  });

  describe('of a later page', () => {
    const revision = (n: number) => ({
      id: `0199a3f0-0000-7000-8000-0000000006${n.toString().padStart(2, '0')}`,
      body: `Version ${n}`,
      mentions: [],
      author: AUTHOR,
      writtenAt: '2026-11-09T10:00:00.000Z',
    });
    const answerRevisions = () =>
      fake.on('GET /api/v1/comments/{commentId}/revisions', {
        data: { items: [revision(1)], nextCursor: 'next' },
      });

    it('keeps the timeline and shows the wait without Reload page', async () => {
      const user = userEvent.setup();
      answer([]);
      fake.on('GET /api/v1/tickets/{ticketId}/timeline', {
        data: { items: [{ type: 'comment', comment: teamComment() }], nextCursor: 'next' },
      });
      refuseLaterPages('/api/v1/tickets/{ticketId}/timeline');
      renderTimeline(ticketResponse());

      await user.click(await screen.findByRole('button', { name: 'Show more' }));

      expectLaterPageAlert(await screen.findByRole('alert'), 3);
      expect(screen.getByText('Checked the logs')).toBeDefined();
    });

    it('keeps the edit history and shows the wait without Reload page', async () => {
      const user = userEvent.setup();
      answer([{ type: 'comment', comment: teamComment({ editedAt: '2026-11-09T11:00:00.000Z' }) }]);
      answerRevisions();
      refuseLaterPages('/api/v1/comments/{commentId}/revisions');
      renderTimeline(ticketResponse());

      const item = within((await screen.findByText('Checked the logs')).closest('li')!);
      await user.click(item.getByRole('button', { name: 'edited – show the edit history' }));
      const dialog = within(await screen.findByRole('dialog', { name: 'Edit history' }));
      await dialog.findByText('Version 1');
      await user.click(dialog.getByRole('button', { name: 'Show more' }));

      expectLaterPageAlert(await dialog.findByRole('alert'), 3);
      expect(dialog.getByText('Version 1')).toBeDefined();
    });

    it('keeps the versions of the redaction and shows the wait without Reload page', async () => {
      const user = userEvent.setup();
      answer([{ type: 'comment', comment: teamComment() }]);
      answerRevisions();
      refuseLaterPages('/api/v1/comments/{commentId}/revisions');
      renderTimeline(ticketResponse());

      await user.click(await screen.findByRole('button', { name: 'Actions of the internal note' }));
      await user.click(await screen.findByRole('menuitem', { name: 'Redact' }));
      const dialog = within(
        await screen.findByRole('dialog', { name: 'Redact the internal note' }),
      );
      // Each version is listed by its author and time.
      await dialog.findByText(/Anna/);
      await user.click(dialog.getByRole('button', { name: 'Show more' }));

      expectLaterPageAlert(await dialog.findByRole('alert'), 3);
      expect(dialog.getByText(/Anna/)).toBeDefined();
    });
  });
});

describe('the states of the lists (#620, #719 step 3b)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** jsdom has no layout: every marked item counts as shown. */
  function everyItemShown() {
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([
      new DOMRect(),
    ] as unknown as DOMRectList);
  }

  it('says the timeline is loading below the opening item, with the comment field usable', async () => {
    answer([]);
    fake.client.GET.mockImplementation((route: string, init?: unknown) =>
      route === '/api/v1/tickets/{ticketId}/timeline'
        ? new Promise<never>(() => {})
        : answerRoute(route, init),
    );
    renderTimeline(
      ticketResponse({ allowedActions: ['read', 'add_comment', 'add_internal_note'] }),
    );

    // The comment field has a status of its own.
    const status = screen.getByText('Loading comments and changes…');
    expect(status.getAttribute('role')).toBe('status');
    const opening = screen.getByText('Opened');
    expect(opening.compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await userEvent.type(await screen.findByRole('textbox'), 'While it loads');
    expect(screen.getByRole('button', { name: 'Add internal note' })).toBeDefined();
  });

  it('moves the focus to the first item of the timeline when Try again succeeds', async () => {
    everyItemShown();
    const user = userEvent.setup();
    answer([]);
    fake.on('GET /api/v1/tickets/{ticketId}/timeline', { status: 500, error: {} });
    renderTimeline(ticketResponse());

    const retry = await screen.findByRole('button', { name: 'Try again' });
    answer([{ type: 'comment', comment: teamComment() }]);
    await user.click(retry);

    await waitFor(() => expect(document.activeElement?.textContent).toBe(AUTHOR.displayName));
    expect(screen.getByText('Opened')).toBeDefined();
  });

  it('keeps the timeline of a failed read again and says it may be out of date', async () => {
    answer([{ type: 'comment', comment: teamComment() }]);
    const { client } = renderTimeline(ticketResponse());
    await screen.findByText('Checked the logs');

    fake.on('GET /api/v1/tickets/{ticketId}/timeline', { status: 500, error: {} });
    await client.invalidateQueries({ queryKey: ['comments', 'timeline'] });

    expect(
      await screen.findByText('The list could not be refreshed. It may be out of date.'),
    ).toBeDefined();
    expect(screen.getByText('Checked the logs')).toBeDefined();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says the edit history is loading in the dialog, then moves the focus to the first version after Try again', async () => {
    everyItemShown();
    const user = userEvent.setup();
    answer([{ type: 'comment', comment: teamComment({ editedAt: '2026-11-09T11:00:00.000Z' }) }]);
    fake.on('GET /api/v1/comments/{commentId}/revisions', { status: 500, error: {} });
    renderTimeline(ticketResponse());

    const item = within((await screen.findByText('Checked the logs')).closest('li')!);
    await user.click(item.getByRole('button', { name: 'edited – show the edit history' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit history' }));
    const retry = await dialog.findByRole('button', { name: 'Try again' });
    fake.on('GET /api/v1/comments/{commentId}/revisions', {
      data: {
        items: [
          {
            id: '0199a3f0-0000-7000-8000-000000000601',
            body: 'Version 1',
            mentions: [],
            author: AUTHOR,
            writtenAt: '2026-11-09T10:00:00.000Z',
          },
        ],
        nextCursor: null,
      },
    });
    await user.click(retry);

    await waitFor(() =>
      expect(document.activeElement?.getAttribute('data-load-more-item')).toBe(
        '0199a3f0-0000-7000-8000-000000000601',
      ),
    );
    expect(dialog.getByText('Version 1')).toBeDefined();
  });

  it('moves the focus to the checkbox of the first version when Try again of the redaction succeeds', async () => {
    everyItemShown();
    const user = userEvent.setup();
    answer([{ type: 'comment', comment: teamComment() }]);
    fake.on('GET /api/v1/comments/{commentId}/revisions', { status: 500, error: {} });
    renderTimeline(ticketResponse());

    await user.click(await screen.findByRole('button', { name: 'Actions of the internal note' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Redact' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Redact the internal note' }));
    const retry = await dialog.findByRole('button', { name: 'Try again' });
    fake.on('GET /api/v1/comments/{commentId}/revisions', {
      data: {
        items: [
          {
            id: '0199a3f0-0000-7000-8000-000000000601',
            body: 'Version 1',
            mentions: [],
            author: AUTHOR,
            writtenAt: '2026-11-09T10:00:00.000Z',
          },
        ],
        nextCursor: null,
      },
    });
    await user.click(retry);

    await waitFor(() => expect(document.activeElement).toBe(dialog.getByRole('checkbox')));
    expect(
      dialog.getByRole('button', { name: 'Redact internal note' }).hasAttribute('disabled'),
    ).toBe(false);
  });

  it('moves the focus to the empty text when Try again of the redaction finds no earlier version (#747)', async () => {
    const user = userEvent.setup();
    answer([{ type: 'comment', comment: teamComment() }]);
    fake.on('GET /api/v1/comments/{commentId}/revisions', { status: 500, error: {} });
    renderTimeline(ticketResponse());

    await user.click(await screen.findByRole('button', { name: 'Actions of the internal note' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Redact' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Redact the internal note' }));
    const retry = await dialog.findByRole('button', { name: 'Try again' });
    fake.on('GET /api/v1/comments/{commentId}/revisions', {
      data: { items: [], nextCursor: null },
    });
    await user.click(retry);

    await waitFor(() =>
      expect(document.activeElement).toBe(dialog.getByText('There are no earlier versions.')),
    );
  });
});
