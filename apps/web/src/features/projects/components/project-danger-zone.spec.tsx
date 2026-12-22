// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Project } from '@trybun/contracts/projects';
import { Announcer } from '@trybun/ui/components/announcer';
import { toast } from '@trybun/ui/components/toast';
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

/** The danger zone as the settings render it, with the place of Unarchive in the banner. */
function zone(project: Project) {
  return <ProjectDangerZone project={project} unarchiveButton={{ current: null }} />;
}

describe('ProjectDangerZone', () => {
  it('keeps the deletion pending until the page has changed, and says so (§18.5)', async () => {
    const answer = Promise.withResolvers<unknown>();
    fake.client.DELETE.mockImplementationOnce(() => answer.promise as never);
    const events = userEvent.setup();
    const { container } = renderInApp(
      <>
        {zone(PROJECT)}
        <Announcer />
      </>,
    );

    await events.click(screen.getByRole('button', { name: 'Delete project' }));
    const dialog = await screen.findByRole('alertdialog');
    await events.type(within(dialog).getByRole('textbox'), 'CP');
    const confirm = within(dialog).getByRole('button', { name: 'Delete project' });
    await events.click(confirm);

    await waitFor(() => expect(confirm.getAttribute('aria-disabled')).toBe('true'));
    expect(document.activeElement).toBe(confirm);
    expect(confirm).toHaveProperty('textContent', 'Delete project');
    await waitFor(() =>
      expect(container.querySelector('[data-slot="announcer"]')?.textContent).toBe('Deleting…'),
    );
    answer.resolve({ data: undefined, response: new Response(null, { status: 204 }) });
    await waitFor(() => expect(push).toHaveBeenCalledWith('/projects'));
    // The list says the deletion in a banner that takes the focus, not a toast (A6).
    expect(JSON.parse(sessionStorage.getItem('trybun.arrival')!)).toEqual({
      kind: 'banner',
      message: 'Project Customer portal deleted',
      pathname: '/projects',
    });
    // Until the next page is shown, the deleted project cannot be deleted again.
    expect(confirm.getAttribute('aria-disabled')).toBe('true');
    await events.click(confirm);
    expect(fake.client.DELETE).toHaveBeenCalledTimes(1);
  });

  // B2 of the situation map: archiving revokes the pending invitations for good, so it is confirmed
  // with that loss named, has no Undo, and gives the focus to Unarchive in the banner.
  it('archives after a confirmation naming what it loses', async () => {
    const reply = fake.hold('PUT /api/v1/projects/{projectId}/archive');
    const toasts = vi.spyOn(toast, 'add');
    const events = userEvent.setup();
    renderInApp(zone({ ...PROJECT, allowedActions: ['read', 'archive'] }));
    renderAnnouncer();

    await events.click(screen.getByRole('button', { name: 'Archive project' }));
    expect(fake.callsTo('PUT /api/v1/projects/{projectId}/archive')).toHaveLength(0);
    const dialog = await screen.findByRole('alertdialog', { name: 'Archive Customer portal?' });
    expect(dialog.textContent).toContain('pending invitations are revoked');
    const confirm = within(dialog).getByRole('button', { name: 'Archive project' });
    await events.click(confirm);

    await expectPending(confirm, 'Archive project', 'Archiving…');
    reply({ data: { ...PROJECT, state: 'archived' } });
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(toasts).not.toHaveBeenCalled();
    toasts.mockRestore();
  });
});
