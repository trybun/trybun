// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Project } from '@trybun/contracts/projects';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { notFoundResult } from '../../../../test/factories/not-found.factory.js';
import { BROWSER_QUERY_CLIENT_CONFIG } from '../../../lib/query-client/query-client-config.js';
import { TestIntlProvider } from '../../../../test/dom/intl.js';
import { announced, renderAnnouncer } from '../../../../test/dom/pending.js';
import { findSavedMessage } from '../../../../test/dom/saved-message.js';

vi.mock('client-only', () => ({}));
vi.mock('next/link', () => ({ default: (props: ComponentProps<'a'>) => <a {...props} /> }));
const refresh = vi.hoisted(() => vi.fn());
// The router of Next.js is the same object on every render.
const router = vi.hoisted(() => ({ refresh, push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation.js', () => ({ useRouter: () => router }));
const GET = vi.hoisted(() => vi.fn());
const PATCH = vi.hoisted(() => vi.fn());
vi.mock('../../../lib/api-client/browser-api-client.js', () => ({
  browserApiClient: { GET, PATCH },
}));

const { ProjectSettings } = await import('./project-settings.js');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ProjectSettings of a project that is gone', () => {
  // Invisible since the page was opened, e.g. a Project manager removed themselves from it: the
  // server answers the refreshed route with the not-found page and its translated tab title (#404).
  it('refreshes the route and shows nothing of the project', async () => {
    GET.mockImplementation(notFoundResult);
    // The client of the application, which shows a `404` at once, without a retry.
    const client = new QueryClient(BROWSER_QUERY_CLIENT_CONFIG);

    const { container } = render(
      <TestIntlProvider locale="en">
        <QueryClientProvider client={client}>
          <ProjectSettings projectId="0199a3f0-0000-7000-8000-000000000010" tab="general" />
        </QueryClientProvider>
      </TestIntlProvider>,
    );

    await waitFor(() => {
      expect(refresh).toHaveBeenCalledOnce();
    });
    expect(container.innerHTML).toBe('');
  });
});

describe('ProjectSettings, the General tab saved', () => {
  // The save returns the project with its new version: the form stays, with "Saved" and the focus
  // on Save, and takes the new values (review of #781, ADR 0027).
  it('keeps the form with "Saved" and the focus across the new version of the project', async () => {
    let project: Project = {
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
      allowedActions: ['read', 'update_settings'],
    };
    GET.mockImplementation(() =>
      Promise.resolve({ data: project, response: new Response(null, { status: 200 }) }),
    );
    PATCH.mockImplementation(() => {
      project = { ...project, confirmResolution: true, version: 4 };
      return Promise.resolve({ data: project, response: new Response(null, { status: 200 }) });
    });
    const events = userEvent.setup();
    render(
      <TestIntlProvider locale="en">
        <QueryClientProvider client={new QueryClient(BROWSER_QUERY_CLIENT_CONFIG)}>
          <ProjectSettings projectId={project.id} tab="general" />
        </QueryClientProvider>
      </TestIntlProvider>,
    );
    renderAnnouncer();
    const resolution = await screen.findByRole('switch');

    await events.click(resolution);
    const save = screen.getByRole('button', { name: 'Save changes' });
    await events.click(save);

    await waitFor(() => expect(PATCH).toHaveBeenCalledOnce());
    expect(await findSavedMessage()).toBeDefined();
    await waitFor(() => expect(announced()).toBe('Saved'));
    expect(document.activeElement).toBe(save);
    expect(screen.getByRole('switch')).toBe(resolution);
    expect(resolution.getAttribute('aria-checked')).toBe('true');
  });
});
