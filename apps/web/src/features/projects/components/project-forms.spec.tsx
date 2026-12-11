// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Project } from '@trybun/contracts/projects';
import { Announcer } from '@trybun/ui/components/announcer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeApiClient } from '../../../../test/dom/fake-api-client.js';
import { renderInApp } from '../../../../test/dom/render.js';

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
    expect(announcer()).toBe('');
    expect(save.hasAttribute('aria-disabled')).toBe(false);

    const answer = Promise.withResolvers<unknown>();
    fake.client.PATCH.mockImplementationOnce(() => answer.promise as never);
    await events.type(name, 'Portal');
    await events.click(save);
    await waitFor(() => expect(save.getAttribute('aria-disabled')).toBe('true'));
    expect(announcer()).toBe('Saving…');
    answer.resolve({
      data: { ...project, name: 'Portal', version: 4 },
      response: new Response(null, { status: 200 }),
    });
    await waitFor(() => expect(save.hasAttribute('aria-disabled')).toBe(false));
  });
});
