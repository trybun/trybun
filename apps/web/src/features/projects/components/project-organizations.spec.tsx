// @vitest-environment jsdom
import { onlineManager } from '@tanstack/react-query';
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { OrganizationSummary } from '@trybun/contracts/organizations';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeApiClient } from '../../../../test/dom/fake-api-client.js';
import { renderInApp } from '../../../../test/dom/render.js';

const PROJECT_ID = '0199a3f0-0000-7000-8000-000000000010';

const api = vi.hoisted((): { current: unknown } => ({ current: undefined }));
vi.mock('../../../lib/api-client/browser-api-client.js', () => ({
  get browserApiClient() {
    return api.current;
  },
}));
vi.mock('next/link', () => ({ default: (props: ComponentProps<'a'>) => <a {...props} /> }));
vi.mock('next/navigation.js', () => ({
  usePathname: () => `/projects/${PROJECT_ID}/settings`,
  useSearchParams: () => new URLSearchParams('tab=organizations'),
}));

const { ProjectOrganizations } = await import('./project-organizations.js');

const fake = createFakeApiClient();
api.current = fake.client;

afterEach(() => {
  cleanup();
  fake.reset();
  vi.restoreAllMocks();
});

function organization(name: string, state: OrganizationSummary['state']): OrganizationSummary {
  return {
    id: `id-of-${name}`,
    name,
    state,
    domains: [],
    memberCount: 0,
    version: 1,
    createdAt: '2026-10-27T09:00:00.000Z',
    updatedAt: '2026-10-27T09:00:00.000Z',
    allowedActions: ['read'],
  };
}

/** Answers each list with its pages: the first one, then – after a cursor – `later`. */
function answerLists(
  later: (state: 'active' | 'archived') => object = (state) => ({
    data: { items: [organization(`More ${state}`, state)], nextCursor: null },
  }),
) {
  fake.on('GET /api/v1/organizations', (init) => {
    const query = (init as { params: { query: { state: 'active' | 'archived'; cursor?: string } } })
      .params.query;
    return query.cursor === undefined
      ? { data: { items: [organization(`Co ${query.state}`, query.state)], nextCursor: 'next' } }
      : later(query.state);
  });
}

/** jsdom has no layout: every marked record counts as shown. */
function everyRecordShown() {
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([
    new DOMRect(),
  ] as unknown as DOMRectList);
}

describe('ProjectOrganizations', () => {
  it.each(['active', 'archived'] as const)(
    'reads more %s organizations with the Show more of their own list, the focus on the first new one (#626)',
    async (state) => {
      everyRecordShown();
      answerLists();
      renderInApp(<ProjectOrganizations projectId={PROJECT_ID} />);
      await screen.findByRole('link', { name: 'Co archived' });

      await userEvent.click(
        screen.getByRole('button', { name: `Show more ${state} organizations` }),
      );

      await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole('link', { name: `More ${state}` })),
      );
      const other = state === 'active' ? 'archived' : 'active';
      expect(screen.queryByRole('link', { name: `More ${other}` })).toBeNull();
      expect(
        screen.getByRole('button', { name: `Show more ${other} organizations` }),
      ).toBeDefined();
    },
  );

  it('shows the failure of a later page in its own list only, the focus kept on its button (#626)', async () => {
    answerLists((state) =>
      state === 'active'
        ? { status: 500, error: {} }
        : { data: { items: [organization('More archived', 'archived')], nextCursor: null } },
    );
    renderInApp(<ProjectOrganizations projectId={PROJECT_ID} />);
    await screen.findByRole('link', { name: 'Co archived' });
    const button = screen.getByRole('button', { name: 'Show more active organizations' });

    await userEvent.click(button);

    const alert = await screen.findByRole('alert');
    const active = screen.getByRole('region', { name: 'Active' });
    expect(active.contains(alert)).toBe(true);
    await waitFor(() => expect(button.getAttribute('aria-disabled')).toBe('false'));
    expect(document.activeElement).toBe(button);
    expect(
      screen.getByRole('region', { name: 'Archived' }).querySelector('[role="alert"]'),
    ).toBeNull();
  });

  it('keeps the alert of one list when the other reads a page: no alert is put in with the focus (#626)', async () => {
    everyRecordShown();
    answerLists((state) =>
      state === 'archived'
        ? { status: 500, error: {} }
        : { data: { items: [organization('More active', 'active')], nextCursor: null } },
    );
    renderInApp(<ProjectOrganizations projectId={PROJECT_ID} />);
    await screen.findByRole('link', { name: 'Co archived' });
    await userEvent.click(screen.getByRole('button', { name: 'Show more archived organizations' }));
    const alert = await screen.findByRole('alert');

    await userEvent.click(screen.getByRole('button', { name: 'Show more active organizations' }));

    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('link', { name: 'More active' })),
    );
    expect(screen.getAllByRole('alert')).toEqual([alert]);
  });

  it('shows an error in each list when the later reads of both fail', async () => {
    answerLists(() => ({ status: 500, error: {} }));
    renderInApp(<ProjectOrganizations projectId={PROJECT_ID} />);
    await screen.findByRole('link', { name: 'Co archived' });

    await userEvent.click(screen.getByRole('button', { name: 'Show more active organizations' }));
    await screen.findByRole('alert');
    await userEvent.click(screen.getByRole('button', { name: 'Show more archived organizations' }));

    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2));
    for (const name of ['Active', 'Archived']) {
      expect(screen.getByRole('region', { name }).querySelectorAll('[role="alert"]')).toHaveLength(
        1,
      );
    }
  });

  it('keeps reading a page for which the press was made offline', async () => {
    answerLists();
    renderInApp(<ProjectOrganizations projectId={PROJECT_ID} />);
    await screen.findByRole('link', { name: 'Co archived' });
    const button = screen.getByRole('button', { name: 'Show more active organizations' });
    act(() => onlineManager.setOnline(false));
    try {
      await userEvent.click(button);

      expect(button.textContent).toBe('Show more active organizations');
      expect(button.hasAttribute('data-pending')).toBe(true);
      expect(document.querySelector('[data-slot="load-more-status"]')?.textContent).toBe(
        "You're offline – loading resumes when the connection returns.",
      );
    } finally {
      act(() => onlineManager.setOnline(true));
    }
  });
});
