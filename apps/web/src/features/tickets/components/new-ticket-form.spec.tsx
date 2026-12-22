// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NetworkError } from '../../../lib/errors/network-error.js';
import { attachmentResponse } from '../../../../test/factories/attachment.factory.js';
import { createFakeApiClient } from '../../../../test/dom/fake-api-client.js';
import { expectFocusedFieldError } from '../../../../test/dom/form-error.js';
import { renderInApp } from '../../../../test/dom/render.js';
import {
  announced,
  announcedInTheEnd,
  expectBusyForm,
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
const push = vi.fn();
vi.mock('next/navigation.js', () => ({ useRouter: () => ({ push }) }));
const toastAdd = vi.hoisted(() => vi.fn());
vi.mock('@trybun/ui/components/toast', () => ({
  toast: { add: toastAdd },
}));

// The editor adapts its toolbar to the width (jsdom has no `matchMedia`): a phone.
vi.stubGlobal('matchMedia', (query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
}));

// jsdom has no `execCommand`: the editor replaces its placeholders without an undo entry.
Object.defineProperty(document, 'execCommand', { value: () => false });

const { NewTicketForm } = await import('./new-ticket-form.js');
// The lazily loaded editor is imported before the tests (#511): its first import takes ~0.7 s
// alone and longer under the whole suite, past the 1 s of `findBy*`, so a wait would measure
// the module load instead of the component.
await import('@trybun/ui/components/markdown-editor');

const fake = createFakeApiClient();
api.current = fake.client;
const PROJECT_ID = '0199a3f0-0000-7000-8000-000000000010';
const ONLY_ME = ['only_me'] as const;
const ALL_OPTIONS = ['only_me', 'my_organization', 'all_customers'] as const;

afterEach(() => {
  cleanup();
  fake.reset();
  push.mockClear();
  toastAdd.mockClear();
});

describe('NewTicketForm', () => {
  it.each([
    ['en', 'Description', 'What happened?\nWhat did you expect?\nHow can we reproduce it?'],
    ['pl', 'Opis', 'Co się stało?\nCzego się spodziewałeś?\nJak możemy to powtórzyć?'],
  ] as const)(
    'shows the end-user template as the placeholder of the description (%s, §3.4)',
    async (locale, label, placeholder) => {
      renderInApp(
        <NewTicketForm
          projectId={PROJECT_ID}
          visibilityOptions={ONLY_ME}
          attachmentMaxSizeMb={25}
        />,
        { locale },
      );

      expect(
        (await screen.findByRole('textbox', { name: label })).getAttribute('placeholder'),
      ).toBe(placeholder);
    },
  );

  it('creates the ticket and opens it with the focus on its title, without a toast (A5)', async () => {
    const events = userEvent.setup();
    fake.on('POST /api/v1/tickets', { status: 201, data: { identifier: 'CP-7' } });
    renderInApp(
      <NewTicketForm projectId={PROJECT_ID} visibilityOptions={ONLY_ME} attachmentMaxSizeMb={25} />,
    );

    await events.type(screen.getByRole('textbox', { name: 'Title' }), 'Invoice PDF is empty');
    await events.type(await screen.findByRole('textbox', { name: 'Description' }), 'Since Monday');
    await events.click(screen.getByRole('button', { name: 'Submit' }));

    await waitFor(() => expect(push).toHaveBeenCalledWith('/portal/tickets/CP-7'));
    expect(fake.callsTo('POST /api/v1/tickets')[0]?.init).toMatchObject({
      body: {
        projectId: PROJECT_ID,
        title: 'Invoice PDF is empty',
        description: 'Since Monday',
        visibility: 'only_me',
      },
    });
    expect(toastAdd).not.toHaveBeenCalled();
    expect(JSON.parse(sessionStorage.getItem('trybun.arrival')!)).toEqual({
      kind: 'heading',
      pathname: '/portal/tickets/CP-7',
    });
  });

  it('asks for a title without sending anything', async () => {
    const events = userEvent.setup();
    renderInApp(
      <NewTicketForm projectId={PROJECT_ID} visibilityOptions={ONLY_ME} attachmentMaxSizeMb={25} />,
    );

    await events.click(screen.getByRole('button', { name: 'Submit' }));

    expect(await screen.findByText('Enter a title.')).toBeDefined();
    expect(fake.calls).toHaveLength(0);
  });

  it('sends pending with the focus until the ticket opens, never for a refused form (§18.5)', async () => {
    const events = userEvent.setup();
    const reply = fake.hold('POST /api/v1/tickets');
    renderInApp(
      <NewTicketForm projectId={PROJECT_ID} visibilityOptions={ONLY_ME} attachmentMaxSizeMb={25} />,
    );
    renderAnnouncer();
    const submit = screen.getByRole('button', { name: 'Submit' });

    await events.click(submit);
    expect(await screen.findByText('Enter a title.')).toBeDefined();
    await expectNotPending(submit);
    await events.type(screen.getByRole('textbox', { name: 'Title' }), 'Invoice PDF is empty');
    await events.click(submit);

    await expectPending(submit, 'Submit', 'Sending…');
    // A change made now would be lost with the form (§18.5).
    const title = screen.getByRole<HTMLInputElement>('textbox', { name: 'Title' });
    expectBusyForm(title);
    await events.type(title, ' lost');
    expect(title.value).toBe('Invoice PDF is empty');
    reply({ status: 201, data: { identifier: 'CP-7' } });
    await waitFor(() => expect(push).toHaveBeenCalledOnce());
    // Until the ticket page is shown, the form cannot send it again.
    expect(submit.getAttribute('aria-disabled')).toBe('true');
    expectBusyForm(title);
  });

  it('asks to check the connection when the ticket never reached Trybun (#806)', async () => {
    const events = userEvent.setup();
    fake.on('POST /api/v1/tickets', () => {
      throw new NetworkError();
    });
    renderInApp(
      <NewTicketForm projectId={PROJECT_ID} visibilityOptions={ONLY_ME} attachmentMaxSizeMb={25} />,
    );

    await events.type(screen.getByRole('textbox', { name: 'Title' }), 'A title');
    await events.click(screen.getByRole('button', { name: 'Submit' }));

    expect(
      await screen.findByText('Trybun could not be reached. Check your connection and try again.'),
    ).toBeDefined();
  });

  it('shows a field error of the API at its field', async () => {
    const events = userEvent.setup();
    fake.on('POST /api/v1/tickets', {
      status: 422,
      error: {
        type: 'about:blank',
        title: 'Unprocessable Content',
        status: 422,
        code: 'request.validation_failed',
        errors: [{ pointer: '/title', code: 'string.too_long', detail: 'Too long' }],
      },
    });
    renderInApp(
      <NewTicketForm projectId={PROJECT_ID} visibilityOptions={ONLY_ME} attachmentMaxSizeMb={25} />,
    );

    await events.type(screen.getByRole('textbox', { name: 'Title' }), 'A title');
    await events.click(screen.getByRole('button', { name: 'Submit' }));

    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Title' }).getAttribute('aria-invalid')).toBe(
        'true',
      ),
    );
    // The refused field takes focus, which reads its error (#591).
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Title' }));
    expect(push).not.toHaveBeenCalled();
  });

  it('gives a field error of the description sent from Preview the focus in the field (#790)', async () => {
    const events = userEvent.setup();
    fake.on('POST /api/v1/tickets', {
      status: 422,
      error: {
        type: 'about:blank',
        title: 'Unprocessable Content',
        status: 422,
        code: 'request.validation_failed',
        errors: [{ pointer: '/description', code: 'string.too_long', detail: 'Too long' }],
      },
    });
    renderInApp(
      <NewTicketForm projectId={PROJECT_ID} visibilityOptions={ONLY_ME} attachmentMaxSizeMb={25} />,
    );

    await events.type(screen.getByRole('textbox', { name: 'Title' }), 'A title');
    await events.type(await screen.findByRole('textbox', { name: 'Description' }), 'Long text');
    await events.click(screen.getByRole('tab', { name: 'Preview' }));
    await events.click(screen.getByRole('button', { name: 'Submit' }));

    await expectFocusedFieldError(screen.getByRole('textbox', { name: 'Description' }), 'Too long');
    expect(screen.getByRole('tab', { name: 'Write' }).getAttribute('aria-selected')).toBe('true');
  });

  it('creates one ticket on a double press (Q20)', async () => {
    const events = userEvent.setup();
    let answer: () => void = () => undefined;
    fake.client.POST.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = () =>
            resolve({
              data: { identifier: 'CP-7' },
              response: new Response(null, { status: 201 }),
            });
        }),
    );
    renderInApp(
      <NewTicketForm projectId={PROJECT_ID} visibilityOptions={ONLY_ME} attachmentMaxSizeMb={25} />,
    );

    await events.type(screen.getByRole('textbox', { name: 'Title' }), 'Invoice PDF is empty');
    const submit = screen.getByRole('button', { name: 'Submit' });
    await events.click(submit);
    await events.click(submit);

    await waitFor(() => expect(submit.getAttribute('aria-disabled')).toBe('true'));
    expect(fake.client.POST).toHaveBeenCalledOnce();
    answer();
    await waitFor(() => expect(push).toHaveBeenCalledOnce());
  });

  it('attaches the files added in the editor (S1-08 Q5)', async () => {
    const events = userEvent.setup();
    const attachmentId = '0199a3f0-0000-7000-8000-0000000000a1';
    let answerUpload: () => void = () => undefined;
    fake.client.POST.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answerUpload = () =>
            resolve({
              data: { items: [attachmentResponse({ id: attachmentId, fileName: 'log.txt' })] },
              response: new Response(null, { status: 201 }),
            });
        }),
    );
    fake.on('GET /api/v1/attachments', {
      data: { items: [attachmentResponse({ id: attachmentId })], nextCursor: null },
    });
    fake.on('POST /api/v1/tickets', { status: 201, data: { identifier: 'CP-7' } });
    renderInApp(
      <NewTicketForm projectId={PROJECT_ID} visibilityOptions={ONLY_ME} attachmentMaxSizeMb={25} />,
    );
    await events.type(screen.getByRole('textbox', { name: 'Title' }), 'Invoice PDF is empty');
    await screen.findByRole('textbox', { name: 'Description' });
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    if (input === null) {
      throw new Error('The editor has no file input');
    }

    await events.upload(input, new File(['log'], 'log.txt', { type: 'text/plain' }));

    // A file still uploading has no reference in the text yet: the form waits for it.
    const submit = screen.getByRole('button', { name: 'Submit' });
    expect(await screen.findByText('Uploading…')).toBeDefined();
    expect(submit.hasAttribute('disabled')).toBe(true);
    answerUpload();
    // A file still being checked is attached.
    expect(await screen.findByText('Checking…')).toBeDefined();
    await waitFor(() => expect(submit.hasAttribute('disabled')).toBe(false));
    await events.click(submit);

    await waitFor(() => expect(push).toHaveBeenCalledWith('/portal/tickets/CP-7'));
    expect(fake.callsTo('POST /api/v1/tickets')[0]?.init).toMatchObject({
      body: {
        title: 'Invoice PDF is empty',
        description: `[log\\.txt](/api/v1/attachments/${attachmentId}/content)`,
        attachmentIds: [attachmentId],
      },
    });
  });

  it('gives the focus to the description on Write when the last file is removed from Preview (#790)', async () => {
    const events = userEvent.setup();
    const attachmentId = '0199a3f0-0000-7000-8000-0000000000a1';
    fake.on('POST /api/v1/attachments', {
      status: 201,
      data: { items: [attachmentResponse({ id: attachmentId, fileName: 'log.txt' })] },
    });
    fake.on('GET /api/v1/attachments', {
      data: { items: [attachmentResponse({ id: attachmentId })], nextCursor: null },
    });
    fake.on('DELETE /api/v1/attachments/{attachmentId}', { status: 204 });
    renderInApp(
      <NewTicketForm projectId={PROJECT_ID} visibilityOptions={ONLY_ME} attachmentMaxSizeMb={25} />,
    );
    const description = await screen.findByRole('textbox', { name: 'Description' });
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    if (input === null) {
      throw new Error('The editor has no file input');
    }
    await events.upload(input, new File(['log'], 'log.txt', { type: 'text/plain' }));
    const remove = await screen.findByRole('button', { name: 'Delete log.txt' });

    await events.click(screen.getByRole('tab', { name: 'Preview' }));
    await events.click(remove);

    await waitFor(() => expect(document.activeElement).toBe(description));
    expect(screen.getByRole('tab', { name: 'Write' }).getAttribute('aria-selected')).toBe('true');
  });

  // S1-11: the options the API allows, Only me by default, the warning of §5.1.
  it('offers no visibility control with only_me as the only option', () => {
    renderInApp(
      <NewTicketForm projectId={PROJECT_ID} visibilityOptions={ONLY_ME} attachmentMaxSizeMb={25} />,
    );

    expect(screen.queryByRole('radiogroup')).toBeNull();
  });

  it('says no warning of All customers when the choice moves on at once', async () => {
    const events = userEvent.setup();
    renderAnnouncer();
    renderInApp(
      <NewTicketForm
        projectId={PROJECT_ID}
        visibilityOptions={ALL_OPTIONS}
        attachmentMaxSizeMb={25}
      />,
    );

    await events.click(screen.getByRole('radio', { name: 'All customers' }));
    await events.click(screen.getByRole('radio', { name: 'Only me' }));

    expect(await announcedInTheEnd()).toBe('');
  });

  it('creates a ticket for all customers after the warning', async () => {
    const events = userEvent.setup();
    fake.on('POST /api/v1/tickets', { status: 201, data: { identifier: 'CP-8' } });
    renderAnnouncer();
    renderInApp(
      <NewTicketForm
        projectId={PROJECT_ID}
        visibilityOptions={ALL_OPTIONS}
        attachmentMaxSizeMb={25}
      />,
    );

    expect(screen.getByRole('radio', { name: 'Only me' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(
      screen.queryByText('Make sure the description and attachments contain no confidential data.'),
    ).toBeNull();
    await events.type(screen.getByRole('textbox', { name: 'Title' }), 'Search is slow');
    await events.click(screen.getByRole('radio', { name: 'All customers' }));
    expect(
      screen.getByText('Make sure the description and attachments contain no confidential data.', {
        ignore: '[data-slot="announcer"]',
      }),
    ).toBeDefined();
    // The warning appears after the person's choice, away from the focus: its text is said once,
    // as the banner is no live region (§18 situation map, question 16).
    await waitFor(() =>
      expect(announced()).toBe(
        'Make sure the description and attachments contain no confidential data.',
      ),
    );
    await events.click(screen.getByRole('button', { name: 'Submit' }));

    await waitFor(() => expect(push).toHaveBeenCalledWith('/portal/tickets/CP-8'));
    expect(fake.callsTo('POST /api/v1/tickets')[0]?.init).toMatchObject({
      body: { visibility: 'all_customers' },
    });
  });

  it('shows the visibility in Polish', () => {
    renderInApp(
      <NewTicketForm
        projectId={PROJECT_ID}
        visibilityOptions={ALL_OPTIONS}
        attachmentMaxSizeMb={25}
      />,
      { locale: 'pl' },
    );

    expect(screen.getByRole('group', { name: 'Widoczność' })).toBeDefined();
    expect(screen.getByRole('radio', { name: 'Moja organizacja' })).toBeDefined();
  });
});
