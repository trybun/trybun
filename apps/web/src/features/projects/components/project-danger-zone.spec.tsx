// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Project } from '@trybun/contracts/projects';
import { Announcer } from '@trybun/ui/components/announcer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeApiClient } from '../../../../test/dom/fake-api-client.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { expectPending, renderAnnouncer } from '../../../../test/dom/pending.js';

const api = vi.hoisted((): { current: unknown } => ({ current: undefined }));
const push = vi.hoisted(() => vi.fn());
vi.mock('../../../lib/api-client/browser-api-client.js', () => ({
  get browserApiClient() {
    return api.current;
  },
}));
vi.mock('next/navigation.js', () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }),
}));

const { ProjectDangerZone } = await import('./project-danger-zone.js');

const fake = createFakeApiClient();
api.current = fake.client;

afterEach(() => {
  cleanup();
  fake.reset();
  push.mockReset();
});

const PROJECT: Project = {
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
  allowedActions: ['read', 'delete'],
};

describe('ProjectDangerZone', () => {
  it('keeps the deletion pending until the page has changed, and says so (§18.5)', async () => {
    const answer = Promise.withResolvers<unknown>();
    fake.client.DELETE.mockImplementationOnce(() => answer.promise as never);
    const events = userEvent.setup();
    const { container } = renderInApp(
      <>
        <ProjectDangerZone project={PROJECT} />
        <Announcer />
      </>,
    );

    await events.click(screen.getByRole('button', { name: 'Delete project' }));
    const dialog = await screen.findByRole('dialog');
    await events.type(within(dialog).getByRole('textbox'), 'CP');
    const confirm = within(dialog).getByRole('button', { name: 'Delete project' });
    await events.click(confirm);

    await waitFor(() => expect(confirm.getAttribute('aria-disabled')).toBe('true'));
    expect(document.activeElement).toBe(confirm);
    expect(confirm).toHaveProperty('textContent', 'Delete project');
    expect(container.querySelector('[data-slot="announcer"]')?.textContent).toBe('Deleting…');
    answer.resolve({ data: undefined, response: new Response(null, { status: 204 }) });
    await waitFor(() => expect(push).toHaveBeenCalledTimes(1));
    // Until the next page is shown, the deleted project cannot be deleted again.
    expect(confirm.getAttribute('aria-disabled')).toBe('true');
    await events.click(confirm);
    expect(fake.client.DELETE).toHaveBeenCalledTimes(1);
  });

  it.each([
    {
      route: 'PUT /api/v1/projects/{projectId}/archive',
      project: { ...PROJECT, allowedActions: ['read', 'archive'] },
      label: 'Archive project',
      message: 'Archiving…',
    },
    {
      route: 'DELETE /api/v1/projects/{projectId}/archive',
      project: { ...PROJECT, state: 'archived', allowedActions: ['read', 'unarchive'] },
      label: 'Unarchive project',
      message: 'Unarchiving…',
    },
  ] satisfies { route: string; project: Project; label: string; message: string }[])(
    'sends $label pending with the focus (§18.5)',
    async ({ route, project, label, message }) => {
      const reply = fake.hold(route);
      const events = userEvent.setup();
      renderInApp(<ProjectDangerZone project={project} />);
      renderAnnouncer();
      const button = screen.getByRole('button', { name: label });

      await events.click(button);

      await expectPending(button, label, message);
      reply({ data: PROJECT });
      await waitFor(() => expect(button.hasAttribute('data-pending')).toBe(false));
    },
  );
});
