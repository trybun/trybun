// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type ComponentProps, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeApiClient } from '../../../../test/dom/fake-api-client.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { findPendingShowMore, findShowMoreAtRest } from '../../../../test/dom/pending.js';

const api = vi.hoisted((): { current: unknown } => ({ current: undefined }));
vi.mock('../../../lib/api-client/browser-api-client.js', () => ({
  get browserApiClient() {
    return api.current;
  },
}));
vi.mock('next/link', () => ({ default: (props: ComponentProps<'a'>) => <a {...props} /> }));
vi.mock('next/navigation.js', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/projects',
  useSearchParams: () => new URLSearchParams(),
}));

const { ProjectList } = await import('./project-list.js');

const fake = createFakeApiClient();
api.current = fake.client;

afterEach(() => {
  cleanup();
  fake.reset();
});

const project = (state: string) => ({
  id: `id-of-${state}`,
  name: `Name of ${state}`,
  key: state === 'active' ? 'AA' : 'BB',
  state,
  confirmResolution: false,
  version: 1,
  createdAt: '2026-10-27T09:00:00.000Z',
  updatedAt: '2026-10-27T09:00:00.000Z',
  role: 'project_manager',
  hasTickets: false,
  allowedActions: ['read'],
});

describe('ProjectList', () => {
  it('starts Show more anew for the other state, so a read of the old list ends in no status of the new one (§18.5)', async () => {
    const heldPage = new Promise<never>(() => undefined);
    fake.on('GET /api/v1/projects', (init) => {
      const query = (init as { params: { query: { state: string; cursor?: string } } }).params
        .query;
      return query.cursor === undefined
        ? { data: { items: [project(query.state)], nextCursor: 'next' } }
        : heldPage;
    });
    /** The list whose state changes while the list stays, as the tabs of the page change it. */
    function Tabs() {
      const [state, setState] = useState<'active' | 'archived'>('active');
      return (
        <>
          <button type="button" onClick={() => setState('archived')}>
            Archived
          </button>
          <ProjectList state={state} />
        </>
      );
    }
    const events = userEvent.setup();
    const { client } = renderInApp(<Tabs />);
    // The other state is read already, so its list stands in for the first without a pause.
    client.setQueryData(['projects', 'list', 'archived'], {
      pages: [{ items: [project('archived')], nextCursor: 'next' }],
      pageParams: [null],
    });
    await events.click(await screen.findByRole('button', { name: 'Show more' }));
    await findPendingShowMore();

    await events.click(screen.getByRole('button', { name: 'Archived' }));

    await screen.findByText('Name of archived');
    await findShowMoreAtRest();
    expect(document.querySelector('[data-slot="load-more-status"]')?.textContent).toBe('');
  });
});
