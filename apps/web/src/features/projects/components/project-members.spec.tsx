// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Project, ProjectMember } from '@trybun/contracts/projects';
import { toast } from '@trybun/ui/components/toast';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeApiClient } from '../../../../test/dom/fake-api-client.js';
import { announced, renderAnnouncer } from '../../../../test/dom/pending.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { findFocusedFormError } from '../../../../test/dom/form-error.js';

const api = vi.hoisted((): { current: unknown } => ({ current: undefined }));
vi.mock('../../../lib/api-client/browser-api-client.js', () => ({
  get browserApiClient() {
    return api.current;
  },
}));

const { ProjectMembers } = await import('./project-members.js');

const fake = createFakeApiClient();
api.current = fake.client;

afterEach(() => {
  cleanup();
  fake.reset();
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
  role: 'project_manager',
  hasTickets: false,
  allowedActions: ['read', 'read_members', 'manage_members'],
};

const member = (id: string, displayName: string, role: ProjectMember['role']): ProjectMember => ({
  user: { id, displayName, githubLogin: null },
  role,
  createdAt: '2026-10-27T09:00:00.000Z',
});

describe('ProjectMembers', () => {
  // The row leaves the list, so the removal is said, not a toast; the focus comes from `RowList`
  // (§18.5, #779).
  it('says a member removed after the confirmation', async () => {
    fake.on('GET /api/v1/projects/{projectId}/members', {
      data: {
        items: [
          member('0199a3f0-0000-7000-8000-000000000011', 'Anna Nowak', 'project_manager'),
          member('0199a3f0-0000-7000-8000-000000000012', 'Dev Eloper', 'developer'),
        ],
        nextCursor: null,
      },
    });
    fake.on('GET /api/v1/invitations', { data: { items: [], nextCursor: null } });
    fake.on('DELETE /api/v1/projects/{projectId}/members/{userId}', { status: 204 });
    const toasts = vi.spyOn(toast, 'add');
    const events = userEvent.setup();
    renderAnnouncer();
    renderInApp(<ProjectMembers project={PROJECT} />);

    await events.click(await screen.findByRole('button', { name: 'Remove Dev Eloper' }));
    const dialog = await screen.findByRole('alertdialog');
    // What the removal loses (B2, §7.4).
    expect(dialog.textContent).toContain('Open tickets assigned to them are unassigned.');
    await events.click(within(dialog).getByRole('button', { name: 'Remove member' }));

    await waitFor(() => expect(announced()).toBe('Dev Eloper removed from the project'));
    expect(
      fake.callsTo('DELETE /api/v1/projects/{projectId}/members/{userId}')[0]?.init,
    ).toMatchObject({ params: { path: { userId: '0199a3f0-0000-7000-8000-000000000012' } } });
    expect(toasts).not.toHaveBeenCalled();
    toasts.mockRestore();
  });

  // C10 of the situation map: a refused removal stays in its confirmation, which says why.
  it('keeps a refused removal in its confirmation, with the refusal inside', async () => {
    fake.on('GET /api/v1/projects/{projectId}/members', {
      data: {
        items: [
          member('0199a3f0-0000-7000-8000-000000000011', 'Anna Nowak', 'project_manager'),
          member('0199a3f0-0000-7000-8000-000000000012', 'Dev Eloper', 'developer'),
        ],
        nextCursor: null,
      },
    });
    fake.on('GET /api/v1/invitations', { data: { items: [], nextCursor: null } });
    fake.on('DELETE /api/v1/projects/{projectId}/members/{userId}', {
      status: 500,
      error: { type: 'about:blank', title: 'x', status: 500, code: 'server.internal_error' },
    });
    const toasts = vi.spyOn(toast, 'add');
    const events = userEvent.setup();
    renderAnnouncer();
    renderInApp(<ProjectMembers project={PROJECT} />);

    await events.click(await screen.findByRole('button', { name: 'Remove Dev Eloper' }));
    const dialog = await screen.findByRole('alertdialog');
    await events.click(within(dialog).getByRole('button', { name: 'Remove member' }));

    expect((await findFocusedFormError(dialog)).textContent).toBe(
      'Something went wrong. Try again later.',
    );
    expect(within(dialog).getByRole('button', { name: 'Remove member' })).toBeTruthy();
    expect(toasts).not.toHaveBeenCalled();
    toasts.mockRestore();
  });

  describe('the role, saved on selection (§18 situation map, A1 and D)', () => {
    const ANNA = member('0199a3f0-0000-7000-8000-000000000011', 'Anna Nowak', 'project_manager');
    const DEV = member('0199a3f0-0000-7000-8000-000000000012', 'Dev Eloper', 'developer');

    /** The members; the count of Project managers answers the members whose role is asked. */
    function answerMembers(...members: ProjectMember[]) {
      fake.on('GET /api/v1/projects/{projectId}/members', (init) => {
        const role = (init as { params: { query?: { role?: string } } }).params.query?.role;
        const items = role === undefined ? members : members.filter((m) => m.role === role);
        return { data: { items, nextCursor: null } };
      });
      fake.on('GET /api/v1/invitations', { data: { items: [], nextCursor: null } });
    }

    async function chooseRole(
      events: ReturnType<typeof userEvent.setup>,
      name: string,
      role: string,
    ) {
      await events.click(await screen.findByRole('combobox', { name: `Role of ${name}` }));
      await events.click(await screen.findByRole('option', { name: role }));
    }

    function errorOf(control: HTMLElement): string | null {
      const id = control.getAttribute('aria-describedby');
      return id === null ? null : (document.getElementById(id)?.textContent ?? null);
    }

    it('queues a second choice behind the first instead of dropping it', async () => {
      answerMembers(ANNA, DEV);
      const waiting: (() => void)[] = [];
      fake.on('PATCH /api/v1/projects/{projectId}/members/{userId}', () => {
        return new Promise((resolve) => {
          waiting.push(() => resolve({ data: {} }));
        });
      });
      const events = userEvent.setup();
      renderInApp(<ProjectMembers project={PROJECT} />);

      await chooseRole(events, 'Dev Eloper', 'Project manager');
      await chooseRole(events, 'Dev Eloper', 'Developer');

      const trigger = screen.getByRole('combobox', { name: 'Role of Dev Eloper' });
      // Never disabled; the last choice shows at once and waits for the first.
      expect(trigger.hasAttribute('data-disabled')).toBe(false);
      expect(trigger.textContent).toContain('Developer');
      const patches = () => fake.callsTo('PATCH /api/v1/projects/{projectId}/members/{userId}');
      await waitFor(() => expect(patches()).toHaveLength(1));
      waiting.shift()?.();
      await waitFor(() => expect(patches()).toHaveLength(2));
      expect(patches().map(({ init }) => (init as { body: unknown }).body)).toEqual([
        { role: 'project_manager' },
        { role: 'developer' },
      ]);
      waiting.shift()?.();
    });

    it('shows the saved role again with the error under the select when the change is refused', async () => {
      answerMembers(ANNA, DEV);
      fake.on('PATCH /api/v1/projects/{projectId}/members/{userId}', {
        status: 403,
        error: {
          type: 'about:blank',
          title: 'Forbidden',
          status: 403,
          code: 'request.forbidden',
        },
      });
      const toasts = vi.spyOn(toast, 'add');
      const events = userEvent.setup();
      renderAnnouncer();
      renderInApp(<ProjectMembers project={PROJECT} />);

      await chooseRole(events, 'Dev Eloper', 'Project manager');

      const trigger = screen.getByRole('combobox', { name: 'Role of Dev Eloper' });
      await waitFor(() => expect(errorOf(trigger)).toBe('You are not allowed to do this.'));
      await waitFor(() => expect(announced()).toBe('You are not allowed to do this.'));
      expect(trigger.textContent).toContain('Developer');
      expect(toasts).not.toHaveBeenCalled();
      toasts.mockRestore();
    });

    it('confirms the demotion of the last Project manager and gives the focus back to the select', async () => {
      answerMembers(ANNA, DEV);
      fake.on('PATCH /api/v1/projects/{projectId}/members/{userId}', { data: {} });
      const events = userEvent.setup();
      renderInApp(<ProjectMembers project={PROJECT} />);

      await chooseRole(events, 'Anna Nowak', 'Developer');
      const dialog = await screen.findByRole('alertdialog');
      // The recorded exception of D: a confirmation in the default style.
      expect(dialog.textContent).toContain('This project will have no Project manager.');
      expect(fake.callsTo('PATCH /api/v1/projects/{projectId}/members/{userId}')).toHaveLength(0);
      await events.click(within(dialog).getByRole('button', { name: 'Cancel' }));

      const trigger = screen.getByRole('combobox', { name: 'Role of Anna Nowak' });
      await waitFor(() => expect(document.activeElement).toBe(trigger));
      expect(trigger.textContent).toContain('Project manager');

      await chooseRole(events, 'Anna Nowak', 'Developer');
      const again = await screen.findByRole('alertdialog');
      await events.click(within(again).getByRole('button', { name: 'Change role' }));
      await waitFor(() =>
        expect(fake.callsTo('PATCH /api/v1/projects/{projectId}/members/{userId}')).toHaveLength(1),
      );
      await waitFor(() => expect(document.activeElement).toBe(trigger));
    });
  });
});
