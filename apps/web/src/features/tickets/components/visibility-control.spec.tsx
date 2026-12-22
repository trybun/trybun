// @vitest-environment jsdom
// The visibility and the sharing decisions in the team's field panel (S1-11, §5.2, §5.3).
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Ticket } from '@trybun/contracts/tickets';
import { TABLET_MEDIA_QUERY } from '@trybun/ui/hooks/use-media-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeApiClient } from '../../../../test/dom/fake-api-client.js';
import { expectFocusedFieldError } from '../../../../test/dom/form-error.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { problem, ticketResponse } from '../../../../test/factories/ticket.factory.js';
import {
  announced,
  announcedInTheEnd,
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
const toastAdd = vi.hoisted(() => vi.fn());
vi.mock('@trybun/ui/components/toast', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@trybun/ui/components/toast')>()),
  toast: { add: toastAdd },
}));
vi.mock('next/navigation.js', () => ({ useRouter: () => ({ push: vi.fn() }) }));
// The fields adapt to the width (jsdom has no `matchMedia`): a tablet.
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

const PENDING = ticketResponse({
  visibility: 'my_organization',
  sharingRequest: 'pending',
  allowedActions: ['read', 'update', 'approve_sharing', 'reject_sharing'],
});

afterEach(() => {
  cleanup();
  fake.reset();
  toastAdd.mockClear();
});

describe('VisibilityControl', () => {
  it('shares a pending request after the confirmation that reminds to check the content', async () => {
    const user = userEvent.setup();
    answer(PENDING);
    fake.on('POST /api/v1/tickets/{ticketId}/sharing/approve', {
      data: { ...PENDING, visibility: 'all_customers', sharingRequest: 'none', version: 4 },
    });
    renderView();
    renderAnnouncer();

    expect(await screen.findByText('Sharing requested')).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Share with all customers' }));
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Share ERP-12 with all customers?',
    });
    expect(
      within(dialog).getByText(
        'Check that the description and attachments contain no data identifying the customer.',
      ),
    ).toBeDefined();
    await user.click(within(dialog).getByRole('button', { name: 'Share with all customers' }));

    // No toast (#719 step 4b2a): the outcome is said, and the picker that shows it takes the focus
    // from the actions that leave with the request.
    await waitFor(() => expect(announced()).toBe('Shared with all customers'));
    // Without set_visibility there is no picker: the field's value takes the focus.
    await waitFor(() => expect(document.activeElement?.textContent).toBe('All customers'));
    expect(toastAdd).not.toHaveBeenCalled();
    expect(fake.callsTo('POST /api/v1/tickets/{ticketId}/sharing/approve')[0]?.init).toMatchObject({
      headers: { 'If-Match': 'W/"3"' },
    });
  });

  it('shares pending with the focus (§18.5)', async () => {
    const user = userEvent.setup();
    answer(PENDING);
    const reply = fake.hold('POST /api/v1/tickets/{ticketId}/sharing/approve');
    renderView();
    renderAnnouncer();

    await user.click(await screen.findByRole('button', { name: 'Share with all customers' }));
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Share ERP-12 with all customers?',
    });
    const share = within(dialog).getByRole('button', { name: 'Share with all customers' });
    await user.click(share);

    await expectPending(share, 'Share with all customers', 'Sharing…');
    reply({
      data: { ...PENDING, visibility: 'all_customers', sharingRequest: 'none', version: 4 },
    });
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  it.each([
    ['Write', false],
    ['Preview', true],
  ] as const)(
    'focuses an empty reason sent from the %s tab in its field (§18.5, #790)',
    async (_tab, isFromPreview) => {
      const user = userEvent.setup();
      answer(PENDING);
      renderView();

      await user.click(await screen.findByRole('button', { name: 'Refuse' }));
      const dialog = within(await screen.findByRole('dialog', { name: 'Refuse to share ERP-12?' }));
      const reason = await dialog.findByRole('textbox', { name: 'Reason' });
      if (isFromPreview) {
        await user.click(dialog.getByRole('tab', { name: 'Preview' }));
      }
      await user.click(dialog.getByRole('button', { name: 'Refuse sharing' }));

      await expectFocusedFieldError(reason, 'Enter a reason.');
      expect(dialog.getByRole('tab', { name: 'Write' }).getAttribute('aria-selected')).toBe('true');
      expect(fake.callsTo('POST /api/v1/tickets/{ticketId}/sharing/reject')).toHaveLength(0);
    },
  );

  it('refuses pending with the focus, never for a refused empty reason (§18.5)', async () => {
    const user = userEvent.setup();
    answer(PENDING);
    const reply = fake.hold('POST /api/v1/tickets/{ticketId}/sharing/reject');
    renderView();
    renderAnnouncer();

    await user.click(await screen.findByRole('button', { name: 'Refuse' }));
    const dialog = await screen.findByRole('dialog', { name: 'Refuse to share ERP-12?' });
    const refuse = within(dialog).getByRole('button', { name: 'Refuse sharing' });
    await user.click(refuse);
    expect(await within(dialog).findByText('Enter a reason.')).toBeDefined();
    await expectNotPending(refuse);
    await user.type(
      await within(dialog).findByRole('textbox', { name: 'Reason' }),
      'Names a customer.',
    );
    await user.click(refuse);

    await expectPending(refuse, 'Refuse sharing', 'Refusing…');
    reply({ data: { ...PENDING, sharingRequest: 'rejected', version: 4 } });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('previews the reason of a refusal as the comment it becomes in the team view', async () => {
    const user = userEvent.setup();
    answer(PENDING);
    renderView();

    await user.click(await screen.findByRole('button', { name: 'Refuse' }));
    const dialog = await screen.findByRole('dialog', { name: 'Refuse to share ERP-12?' });
    await user.click(await within(dialog).findByRole('tab', { name: 'Preview' }));

    const empty = await within(dialog).findByText('Nothing to preview');
    expect(empty.getAttribute('data-variant')).toBe('body');
  });

  it('refuses a request only with a reason', async () => {
    const user = userEvent.setup();
    answer(PENDING);
    fake.on('POST /api/v1/tickets/{ticketId}/sharing/reject', {
      data: {
        ...PENDING,
        sharingRequest: 'rejected',
        version: 4,
      },
    });
    renderView();
    renderAnnouncer();

    await user.click(await screen.findByRole('button', { name: 'Refuse' }));
    const dialog = await screen.findByRole('dialog', { name: 'Refuse to share ERP-12?' });
    await user.click(within(dialog).getByRole('button', { name: 'Refuse sharing' }));
    expect(await within(dialog).findByText('Enter a reason.')).toBeDefined();
    await user.type(
      await within(dialog).findByRole('textbox', { name: 'Reason' }),
      'Names a customer.',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Refuse sharing' }));

    await waitFor(() => expect(announced()).toBe('Sharing refused'));
    await waitFor(() => expect(document.activeElement?.textContent).toBe('My organization'));
    expect(toastAdd).not.toHaveBeenCalled();
    expect(fake.callsTo('POST /api/v1/tickets/{ticketId}/sharing/reject')[0]?.init).toMatchObject({
      body: { reason: 'Names a customer.' },
    });
  });

  it.each(['Cancel', 'Escape'])(
    'gives the focus back to Share after %s, and says nothing (#719 step 4b2a)',
    async (way) => {
      const user = userEvent.setup();
      answer(PENDING);
      renderView();
      renderAnnouncer();

      const share = await screen.findByRole('button', { name: 'Share with all customers' });
      await user.click(share);
      const dialog = await screen.findByRole('alertdialog', {
        name: 'Share ERP-12 with all customers?',
      });
      if (way === 'Cancel') {
        await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      } else {
        await user.keyboard('{Escape}');
      }

      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
      await waitFor(() => expect(document.activeElement).toBe(share));
      expect(await announcedInTheEnd()).toBe('');
    },
  );

  it('shows a colleague’s earlier decision in the dialog', async () => {
    const user = userEvent.setup();
    answer(PENDING);
    fake.on('POST /api/v1/tickets/{ticketId}/sharing/approve', {
      status: 409,
      error: problem(409, 'ticket.sharing_not_pending'),
    });
    renderView();

    await user.click(await screen.findByRole('button', { name: 'Share with all customers' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Share with all customers' }));

    expect(
      await within(dialog).findByText('This sharing request has already been decided.'),
    ).toBeDefined();
  });

  it('narrows a shared ticket on selection, and asks before sharing one', async () => {
    const user = userEvent.setup();
    const shared = ticketResponse({
      visibility: 'my_organization',
      allowedActions: ['read', 'set_visibility_only_me', 'set_visibility_all_customers'],
    });
    answer(shared);
    fake.on('PUT /api/v1/tickets/{ticketId}/visibility', {
      data: { ...shared, visibility: 'only_me', version: 4 },
    });
    renderView();

    await user.click(await screen.findByRole('combobox', { name: 'Visibility' }));
    await user.click(await screen.findByRole('option', { name: 'All customers' }));
    expect(
      await screen.findByRole('alertdialog', { name: 'Share ERP-12 with all customers?' }),
    ).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(fake.callsTo('PUT /api/v1/tickets/{ticketId}/visibility')).toHaveLength(0);

    await user.click(screen.getByRole('combobox', { name: 'Visibility' }));
    await user.click(await screen.findByRole('option', { name: 'Only me' }));

    await waitFor(() =>
      expect(fake.callsTo('PUT /api/v1/tickets/{ticketId}/visibility')[0]?.init).toMatchObject({
        body: { visibility: 'only_me' },
      }),
    );
    // The picker keeps the focus and shows the new value: no toast (#719 step 4b2a).
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Visibility' }).textContent).toContain('Only me'),
    );
    expect(toastAdd).not.toHaveBeenCalled();
  });

  it('shows the saved visibility again with the error under the picker when the change is refused (A1)', async () => {
    const user = userEvent.setup();
    renderAnnouncer();
    const shared = ticketResponse({
      visibility: 'my_organization',
      allowedActions: ['read', 'set_visibility_only_me', 'set_visibility_all_customers'],
    });
    answer(shared);
    fake.on('PUT /api/v1/tickets/{ticketId}/visibility', {
      status: 412,
      error: problem(412, 'request.precondition_failed'),
    });
    renderView();

    await user.click(await screen.findByRole('combobox', { name: 'Visibility' }));
    await user.click(await screen.findByRole('option', { name: 'Only me' }));

    const picker = screen.getByRole('combobox', { name: 'Visibility' });
    await waitFor(() => expect(picker.getAttribute('aria-describedby')).not.toBeNull());
    const error = document.getElementById(picker.getAttribute('aria-describedby')!)!;
    expect(error.closest('[data-slot="control-error"]')).not.toBeNull();
    await waitFor(() => expect(picker.textContent).toContain('My organization'));
    expect(toastAdd).not.toHaveBeenCalled();
  });

  it('shows the refusal and points to its reason in the timeline (S1-12)', async () => {
    answer(ticketResponse({ visibility: 'my_organization', sharingRequest: 'rejected' }));
    renderView();

    expect(await screen.findByText('Sharing refused')).toBeDefined();
    expect(screen.getByText('The reason is in the timeline.')).toBeDefined();
  });

  it('leaves the visibility out for a ticket of the team (Q6)', async () => {
    answer(ticketResponse({ source: 'developer' }));
    renderView();

    expect(await screen.findByText('Details')).toBeDefined();
    expect(screen.queryByText('Visibility')).toBeNull();
  });
});
