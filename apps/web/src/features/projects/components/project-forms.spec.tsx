// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Project } from '@trybun/contracts/projects';
import { Announcer } from '@trybun/ui/components/announcer';
import { toast } from '@trybun/ui/components/toast';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeApiClient } from '../../../../test/dom/fake-api-client.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { findFocusedFormError } from '../../../../test/dom/form-error.js';
import { announcedInTheEnd, announced, renderAnnouncer } from '../../../../test/dom/pending.js';
import { findSavedMessage, querySavedMessage } from '../../../../test/dom/saved-message.js';

const api = vi.hoisted((): { current: unknown } => ({ current: undefined }));

vi.mock('../../../lib/api-client/browser-api-client.js', () => ({
  get browserApiClient() {
    return api.current;
  },
}));

const { ProjectGeneralForm } = await import('./project-general-form.js');

const fake = createFakeApiClient();
api.current = fake.client;

const project: Project = {
  id: '0199a3f0-0000-7000-8000-000000000010',
  name: 'Customer portal',
  key: 'CP',
  state: 'active',
  confirmResolution: false,
  version: 3,
  createdAt: '2026-10-27T09:00:00.000Z',
  updatedAt: '2026-10-27T09:00:00.000Z',
  role: null,
  hasTickets: false,
  allowedActions: ['read', 'update', 'update_settings'],
};

afterEach(() => {
  cleanup();
  fake.reset();
});

describe('ProjectGeneralForm', () => {
  // A required field names itself when it is empty (§18.5), instead of calling it too short.
  it.each([
    ['en', 'Name', 'Enter the name of the project'],
    ['pl', 'Nazwa', 'Podaj nazwę projektu'],
  ] as const)('asks for the name of the project (%s)', async (locale, label, message) => {
    const events = userEvent.setup();
    renderInApp(<ProjectGeneralForm project={project} />, { locale });

    await events.clear(screen.getByRole('textbox', { name: label }));
    await events.type(screen.getByRole('textbox', { name: label }), '{Enter}');

    expect(await screen.findByText(message)).toBeDefined();
    expect(fake.calls).toHaveLength(0);
  });

  // Pending is the time the request is sent, not the validation that React Hook Form runs inside
  // `isSubmitting`: a refused form says nothing is being saved (§18.5, review of #741).
  it('says "Saving…" only while the change is sent', async () => {
    const events = userEvent.setup();
    const { container } = renderInApp(
      <>
        <Announcer />
        <ProjectGeneralForm project={project} />
      </>,
    );
    const announcer = () => container.querySelector('[data-slot="announcer"]')?.textContent;
    const name = screen.getByRole('textbox', { name: 'Name' });
    const save = screen.getByRole('button', { name: 'Save changes' });

    await events.clear(name);
    await events.click(save);
    expect(await screen.findByText('Enter the name of the project')).toBeDefined();
    expect(await announcedInTheEnd()).toBe('');
    expect(save.hasAttribute('aria-disabled')).toBe(false);

    const answer = Promise.withResolvers<unknown>();
    fake.client.PATCH.mockImplementationOnce(() => answer.promise as never);
    await events.type(name, 'Portal');
    await events.click(save);
    await waitFor(() => expect(save.getAttribute('aria-disabled')).toBe('true'));
    await waitFor(() => expect(announcer()).toBe('Saving…'));
    answer.resolve({
      data: { ...project, name: 'Portal', version: 4 },
      response: new Response(null, { status: 200 }),
    });
    await waitFor(() => expect(save.hasAttribute('aria-disabled')).toBe(false));
  });

  // The saved values are not shown anywhere else on the page: "Saved" at Save, said once, with
  // the focus left on Save, until the first change of a value (ADR 0027).
  it('confirms a save with "Saved" at Save until a value changes', async () => {
    const toasts = vi.spyOn(toast, 'add');
    fake.on('PATCH /api/v1/projects/{projectId}', { data: { ...project, name: 'Portal' } });
    const events = userEvent.setup();
    renderAnnouncer();
    renderInApp(<ProjectGeneralForm project={project} />);
    const name = screen.getByRole('textbox', { name: 'Name' });
    const save = screen.getByRole('button', { name: 'Save changes' });

    await events.clear(name);
    await events.type(name, 'Portal');
    await events.click(save);

    const message = await findSavedMessage();
    expect(message.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(message.hasAttribute('role')).toBe(false);
    expect(message.hasAttribute('aria-live')).toBe(false);
    await waitFor(() => expect(announced()).toBe('Saved'));
    expect(document.activeElement).toBe(save);
    expect(toasts).not.toHaveBeenCalled();

    await events.click(screen.getByRole('switch'));
    expect(querySavedMessage()).toBeNull();
    // A value changed back does not bring back a message about a save.
    await events.click(screen.getByRole('switch'));
    expect(querySavedMessage()).toBeNull();
    toasts.mockRestore();
  });

  // The values are saved already: Save confirms them without a request.
  it('confirms Save without changes, without a request', async () => {
    const events = userEvent.setup();
    renderAnnouncer();
    renderInApp(<ProjectGeneralForm project={project} />);

    await events.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await findSavedMessage()).toBeDefined();
    await waitFor(() => expect(announced()).toBe('Saved'));
    expect(fake.calls).toHaveLength(0);
    // Saved again, it is said again.
    await events.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(announced()).toBe('Saved\u00A0'));
    expect(fake.calls).toHaveLength(0);
  });

  it('shows no "Saved" after a refusal', async () => {
    fake.on('PATCH /api/v1/projects/{projectId}', { status: 500, error: {} });
    const events = userEvent.setup();
    renderInApp(<ProjectGeneralForm project={project} />);

    await events.type(screen.getByRole('textbox', { name: 'Name' }), ' 2');
    await events.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(fake.calls).toHaveLength(1));
    await findFocusedFormError();
    expect(querySavedMessage()).toBeNull();
  });
});
