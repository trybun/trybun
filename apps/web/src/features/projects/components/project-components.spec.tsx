import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query';
import type { Invitation } from '@trybun/contracts/invitations';
import type { OrganizationSummary } from '@trybun/contracts/organizations';
import type { Project, ProjectAction, ProjectMemberPage } from '@trybun/contracts/projects';
import { CATALOGUES } from '@trybun/i18n/catalogues';
import type { ComponentProps, ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { prerender } from 'react-dom/static';
import { describe, expect, it, vi } from 'vitest';
import {
  expectInOrder,
  FAILED_READ_MESSAGE as FAILED,
  loadMoreItems,
  seedFailedLaterPage,
  seedFailedRefetch,
} from '../../../../test/query-state.js';
import { ApiError } from '../../../lib/errors/api-error.js';
import { TestIntlProvider } from '../../../../test/dom/intl.js';
import { personReference } from '../../../../test/factories/person.factory.js';

vi.mock('next/link', () => ({ default: (props: ComponentProps<'a'>) => <a {...props} /> }));
vi.mock('next/navigation.js', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/projects',
  useSearchParams: () => new URLSearchParams(),
}));

const { ProjectList } = await import('./project-list.js');
const { ProjectSettings } = await import('./project-settings.js');
const { ProjectGeneralForm } = await import('./project-general-form.js');
const { ProjectDangerZone } = await import('./project-danger-zone.js');
const { ProjectMembers } = await import('./project-members.js');
const { ProjectStateTabs } = await import('./project-state-tabs.js');
const { NewProjectDialog } = await import('./new-project-dialog.js');
const { ProjectOrganizations } = await import('./project-organizations.js');
const { ProjectInvitations } = await import('./project-invitations.js');
const { AccountForm } = await import('./add-member-dialog.js');
const { Dialog } = await import('@trybun/ui/components/dialog');

const PROJECT_ID = '0199a3f0-0000-7000-8000-000000000010';

function project(overrides: Partial<Project> = {}): Project {
  return {
    id: PROJECT_ID,
    name: 'Customer portal',
    key: 'CP',
    state: 'active',
    confirmResolution: false,
    version: 3,
    createdAt: '2026-10-27T09:00:00.000Z',
    updatedAt: '2026-10-27T09:00:00.000Z',
    role: 'project_manager',
    hasTickets: false,
    allowedActions: ['read', 'update_settings', 'read_members', 'manage_members'],
    ...overrides,
  };
}

const ADMIN_ACTIONS: ProjectAction[] = [
  'read',
  'update',
  'update_settings',
  'archive',
  'unarchive',
  'delete',
  'read_members',
  'manage_members',
];

const members: ProjectMemberPage = {
  items: [
    {
      user: {
        id: '0199a3f0-0000-7000-8000-000000000011',
        displayName: 'Anna Nowak',
        githubLogin: 'anowak',
      },
      role: 'project_manager',
      createdAt: '2026-10-27T09:00:00.000Z',
    },
  ],
  nextCursor: null,
};

/** A refusal of the rate limit with `Retry-After: 45` (§14.4). */
const REFUSED = new ApiError(429, 'request.rate_limited', [], 45);
/** The generic message of `request.rate_limited`, never shown alone for a refused read (#433). */
const GENERIC = 'Too many requests. Wait a moment and try again.';

/**
 * Seeds the state a refused first read leaves: no data and the status `error`. The client then
 * does not read again on mount (`retryOnMount`), which would show the loading state instead.
 */
function seedRefusedFirstRead(client: QueryClient, queryKey: QueryKey) {
  client.setDefaultOptions({ queries: { retryOnMount: false } });
  client
    .getQueryCache()
    .build(client, { queryKey })
    .setState({ status: 'error', error: REFUSED, fetchStatus: 'idle' });
}

function render(element: ReactElement, seed: (client: QueryClient) => void = () => {}) {
  const queryClient = new QueryClient();
  seed(queryClient);
  return renderToStaticMarkup(
    <TestIntlProvider locale="en">
      <QueryClientProvider client={queryClient}>{element}</QueryClientProvider>
    </TestIntlProvider>,
  );
}

/** The server HTML with the lazily loaded components resolved (§18.7). */
async function prerenderToString(element: ReactElement, seed: (client: QueryClient) => void) {
  const queryClient = new QueryClient();
  seed(queryClient);
  const { prelude } = await prerender(
    <TestIntlProvider locale="en">
      <QueryClientProvider client={queryClient}>{element}</QueryClientProvider>
    </TestIntlProvider>,
  );
  return new Response(prelude).text();
}

const page = (items: Project[]) => ({ pages: [{ items, nextCursor: null }], pageParams: [null] });

describe('ProjectList', () => {
  it('lists each project with its key and the person’s role, opening its settings', () => {
    const html = render(<ProjectList state="active" />, (client) =>
      client.setQueryData(
        ['projects', 'list', 'active'],
        page([project(), project({ id: 'other', name: 'ERP', key: 'ERP', role: null })]),
      ),
    );

    expect(html).toContain(`href="/projects/${PROJECT_ID}/settings"`);
    expect(html).toContain('Customer portal');
    expect(html).toContain('Project manager');
    expect(html).toContain('Administrator');
  });

  it('says the projects are loading while the browser reads them, never the empty state (#428)', () => {
    // No data: the prefetch of the server failed, or a first read in the browser.
    const html = render(<ProjectList state="active" />);

    expect(html).toMatch(/^<p [^>]*role="status"[^>]*>Loading projects…<\/p>$/);
  });

  it('keeps the loaded projects when a later page fails, with the error above Show more (#434)', () => {
    const html = render(<ProjectList state="active" />, (client) =>
      seedFailedLaterPage(
        client,
        ['projects', 'list', 'active'],
        [{ items: [project()], nextCursor: 'next' }],
      ),
    );

    expectInOrder(html, 'Customer portal', 'role="alert"', FAILED, 'Show more');
    expect(loadMoreItems(html)).toEqual(['a[list-row]']);
  });

  it('shows the wait without Reload page above Show more when a later page is refused (#433)', () => {
    const html = render(<ProjectList state="active" />, (client) =>
      seedFailedLaterPage(
        client,
        ['projects', 'list', 'active'],
        [{ items: [project()], nextCursor: 'next' }],
        REFUSED,
      ),
    );

    // **Show more** tries the page again and keeps the loaded projects (#434).
    expectInOrder(
      html,
      'Customer portal',
      'Too many requests',
      'Try again in 45 seconds.',
      'Show more',
    );
    expect(html).toContain('>Too many requests</h2>');
    expect(html).not.toContain('Reload page');
    expect(html).not.toContain(GENERIC);
  });

  it('shows the wait and Try again in place of the list when its read is refused, never Reload page (#433, #719)', () => {
    const html = render(<ProjectList state="active" />, (client) =>
      seedRefusedFirstRead(client, ['projects', 'list', 'active']),
    );

    // `h2` under the `h1` of the page.
    expect(html).toContain('>Too many requests</h2>');
    expect(html).toContain('Try again in 45 seconds.');
    expect(html).toContain('>Try again</button>');
    expect(html).not.toContain('Reload page');
    expect(html).not.toContain(GENERIC);
  });

  it.each([
    ['active', '>No projects</h2>', 'A project groups the tickets'],
    ['archived', '>No archived projects</h2>', 'A project appears here once it is archived.'],
  ] as const)('shows the empty state of the %s projects (#719 step 3c)', (state, heading, text) => {
    const html = render(<ProjectList state={state} />, (client) =>
      client.setQueryData(['projects', 'list', state], page([])),
    );

    expectInOrder(html, 'data-slot="empty"', heading, text);
    // No action without one given: the page passes New project only when the person may create.
    expect(html).not.toContain('<button');
  });

  it('offers the create action of the page in the empty Active tab only', () => {
    const action = <button type="button">New project</button>;
    const active = render(<ProjectList state="active" createAction={action} />, (client) =>
      client.setQueryData(['projects', 'list', 'active'], page([])),
    );
    const archived = render(<ProjectList state="archived" createAction={action} />, (client) =>
      client.setQueryData(['projects', 'list', 'archived'], page([])),
    );

    expect(active).toContain('New project</button>');
    expect(archived).not.toContain('New project');
  });
});

describe('ProjectSettings', () => {
  function renderSettings(value: Project) {
    return render(<ProjectSettings projectId={PROJECT_ID} tab="general" />, (client) => {
      client.setQueryData(['projects', 'detail', PROJECT_ID], value);
      client.setQueryData(['projects', 'members', PROJECT_ID], {
        pages: [members],
        pageParams: [null],
      });
    });
  }

  it('shows the Danger zone only with an action of it', () => {
    expect(renderSettings(project())).not.toContain('Danger zone');
    expect(renderSettings(project({ allowedActions: ADMIN_ACTIONS }))).toContain('Danger zone');
  });

  it('shows the organizations with access to the Administrator only', () => {
    expect(renderSettings(project())).not.toContain('Organizations with access');
    const html = render(
      <ProjectSettings projectId={PROJECT_ID} tab="general" canSeeOrganizations />,
      (client) => client.setQueryData(['projects', 'detail', PROJECT_ID], project()),
    );

    expect(html).toContain('Organizations with access');
  });

  it('shows the banner of an archived project, without Unarchive for who may not', () => {
    const html = renderSettings(
      project({ state: 'archived', allowedActions: ['read', 'read_members'] }),
    );

    expect(html).toContain('This project is archived');
    expect(html).toContain('read-only for everyone, the Administrator included');
    expect(html).not.toContain('Unarchive project');
  });

  // Unarchive stands in the banner of the archived record (§18 situation map, question 6).
  it('offers Unarchive in the banner of an archived project', () => {
    const html = renderSettings(
      project({ state: 'archived', allowedActions: ['read', 'read_members', 'unarchive'] }),
    );

    expect(html).toMatch(/data-slot="archived-banner"[\s\S]*Unarchive project/);
  });
});

describe('ProjectGeneralForm', () => {
  it('shows the name and the key read-only to a Project manager, with the switch to save', () => {
    const html = render(<ProjectGeneralForm project={project()} />);

    expect(html.match(/readOnly=""/g)).toHaveLength(2);
    expect(html).toContain('Only the Administrator changes the name and the key.');
    expect(html).toContain('Save changes');
  });

  it('freezes the key for the Administrator once the project has tickets (§3.1)', () => {
    const html = render(
      <ProjectGeneralForm
        project={project({ role: null, hasTickets: true, allowedActions: ADMIN_ACTIONS })}
      />,
    );

    expect(html.match(/readOnly=""/g)).toHaveLength(1);
    expect(html).toContain(
      'The key cannot be changed after the first ticket, because it is part of ticket identifiers.',
    );
  });

  it('offers nothing to save to a Developer', () => {
    const html = render(
      <ProjectGeneralForm project={project({ role: 'developer', allowedActions: ['read'] })} />,
    );

    expect(html).not.toContain('Save changes');
  });
});

describe('ProjectDangerZone', () => {
  it('offers archiving and deletion of an active project', () => {
    const html = render(
      <ProjectDangerZone
        unarchiveButton={() => null}
        onArchived={() => undefined}
        project={project({ allowedActions: ADMIN_ACTIONS })}
      />,
    );

    expect(html).toContain('Archive project');
    expect(html).toContain('Delete project');
    expect(html).not.toContain('Unarchive project');
    // The actions are h3 under the h2 of the Danger zone.
    expect(html).toMatch(/<h3 data-slot="heading"[^>]*>Archive project<\/h3>/);
  });

  it('disables the deletion of a project with tickets, with the reason', () => {
    const html = render(
      <ProjectDangerZone
        unarchiveButton={() => null}
        onArchived={() => undefined}
        project={project({ hasTickets: true, allowedActions: ADMIN_ACTIONS })}
      />,
    );

    expect(html).toContain('Projects with tickets cannot be deleted. Archive the project instead.');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Delete project<\/button>/);
    expect(html).toContain('Archive project');
  });

  it('asks to unarchive an archived project before deleting it', () => {
    const html = render(
      <ProjectDangerZone
        project={project({
          state: 'archived',
          allowedActions: ['read', 'read_members', 'unarchive'],
        })}
        unarchiveButton={() => null}
        onArchived={() => undefined}
      />,
    );

    // Unarchive is in the banner, not in the Danger zone (§18 situation map, question 6).
    expect(html).not.toContain('Unarchive project');
    expect(html).toContain('Unarchive the project before you delete it.');
    expect(html).not.toContain('>Archive project<');
  });
});

describe('ProjectMembers', () => {
  function renderMembers(value: Project) {
    return render(<ProjectMembers project={value} />, (client) =>
      client.setQueryData(['projects', 'members', PROJECT_ID], {
        pages: [members],
        pageParams: [null],
      }),
    );
  }

  it('says the members are loading while the browser reads them, never the empty state (#428)', () => {
    const html = render(<ProjectMembers project={project()} />);

    expect(html).toMatch(/<p [^>]*role="status"[^>]*>Loading members…<\/p>/);
    expect(html).not.toContain('No members');
    expect(html).toContain('Members');
  });

  it.each([
    [['read', 'read_members', 'manage_members'], true],
    [['read', 'read_members'], false],
  ] as const)(
    'shows the empty state of the members, with Add member for whoever manages them (%j, #719 step 3c)',
    (allowedActions, canManage) => {
      const html = render(
        <ProjectMembers project={project({ allowedActions: [...allowedActions] })} />,
        (client) =>
          client.setQueryData(['projects', 'members', PROJECT_ID], {
            pages: [{ items: [], nextCursor: null }],
            pageParams: [null],
          }),
      );

      expectInOrder(
        html,
        'data-slot="empty"',
        '>No members</h3>',
        'The members of the project team',
      );
      // Add member of the section, and again in the empty state.
      expect(html.split('Add member').length - 1).toBe(canManage ? 2 : 0);
    },
  );

  it('lets a Project manager change roles and remove members', () => {
    const html = renderMembers(project());

    expect(html).toContain('Anna Nowak');
    expect(html).toContain('@anowak');
    expect(html).toContain('aria-label="Role of Anna Nowak"');
    expect(html).toContain('aria-label="Remove Anna Nowak"');
  });

  it('keeps the loaded members when a later page fails, with the error above Show more (#434)', () => {
    const html = render(<ProjectMembers project={project()} />, (client) =>
      seedFailedLaterPage(
        client,
        ['projects', 'members', PROJECT_ID],
        [{ ...members, nextCursor: 'next' }],
      ),
    );

    expectInOrder(html, 'Anna Nowak', 'role="alert"', FAILED, 'Show more');
    expect(loadMoreItems(html)).toEqual(['span[row-title]']);
  });

  it('shows the wait without Reload page above Show more when a later page is refused (#433)', () => {
    const html = render(<ProjectMembers project={project()} />, (client) =>
      seedFailedLaterPage(
        client,
        ['projects', 'members', PROJECT_ID],
        [{ ...members, nextCursor: 'next' }],
        REFUSED,
      ),
    );

    // `h3` under the `h2` of the member list.
    expectInOrder(html, 'Anna Nowak', 'Too many requests', 'Try again in 45 seconds.', 'Show more');
    expect(html).toContain('>Too many requests</h3>');
    expect(html).not.toContain('Reload page');
    expect(html).not.toContain(GENERIC);
  });

  it('shows the wait and Try again in place of the members when their read is refused, under the heading of the section (#433, #719)', () => {
    const html = render(<ProjectMembers project={project()} />, (client) =>
      seedRefusedFirstRead(client, ['projects', 'members', PROJECT_ID]),
    );

    // Only the rows are replaced: the heading of the section and Add member stay, the error is
    // `h3` under its `h2`.
    expectInOrder(html, '>Members</h2>', 'Add member', '>Too many requests</h3>');
    expect(html).toContain('Try again in 45 seconds.');
    expect(html).toContain('>Try again</button>');
    expect(html).not.toContain('Reload page');
    expect(html).not.toContain(GENERIC);
  });

  it('renders the Add member button on the server, before its dialog code loads', async () => {
    const html = await prerenderToString(<ProjectMembers project={project()} />, (client) =>
      client.setQueryData(['projects', 'members', PROJECT_ID], {
        pages: [members],
        pageParams: [null],
      }),
    );

    expect(html).toContain('Add member');
  });

  it('keeps the role of an end user with personal access, never offering a team role', () => {
    const html = render(<ProjectMembers project={project()} />, (client) =>
      client.setQueryData(['projects', 'members', PROJECT_ID], {
        pages: [
          {
            items: [
              {
                user: {
                  id: '0199a3f0-0000-7000-8000-000000000012',
                  displayName: 'Ewa Klient',
                  githubLogin: null,
                },
                role: 'end_user',
                createdAt: '2026-10-27T09:00:00.000Z',
              },
            ],
            nextCursor: null,
          },
        ],
        pageParams: [null],
      }),
    );

    expect(html).toContain('End user');
    expect(html).not.toContain('aria-label="Role of Ewa Klient"');
    expect(html).toContain('aria-label="Remove Ewa Klient"');
  });

  it('shows a Developer the roles only', () => {
    const html = renderMembers(
      project({ role: 'developer', allowedActions: ['read', 'read_members'] }),
    );

    expect(html).toContain('Project manager');
    expect(html).not.toContain('Remove');
    expect(html).not.toContain('Add member');
  });
});

describe('ProjectInvitations', () => {
  function invitation(overrides: Partial<Invitation> = {}): Invitation {
    return {
      id: '0199a3f0-0000-7000-8000-000000000020',
      user: {
        id: '0199a3f0-0000-7000-8000-000000000021',
        email: 'ewa@customer.example.com',
        displayName: null,
      },
      target: {
        type: 'project',
        project: { id: PROJECT_ID, key: 'CP', name: 'Customer portal' },
        role: 'end_user',
        organization: null,
      },
      invitedBy: personReference({
        id: '0199a3f0-0000-7000-8000-000000000011',
        displayName: 'Anna Nowak',
      }),
      state: 'pending',
      expiresAt: '2026-11-05T09:00:00.000Z',
      createdAt: '2026-10-29T09:00:00.000Z',
      allowedActions: ['resend', 'revoke'],
      ...overrides,
    };
  }

  function renderInvitations(items: Invitation[]) {
    return render(<ProjectInvitations projectId={PROJECT_ID} />, (client) =>
      client.setQueryData(['invitations', 'list', { projectId: PROJECT_ID }], {
        pages: [{ items, nextCursor: null }],
        pageParams: [null],
      }),
    );
  }

  it('lists the address, role, inviting person and expiry with Copy new link and Revoke', () => {
    const html = renderInvitations([invitation()]);

    expect(html).toContain('Pending invitations');
    expect(html).toContain('ewa@customer.example.com');
    expect(html).toContain('End user · Invited by Anna Nowak');
    expect(html).toContain('Expires on Nov 5, 2026');
    expect(html).toContain('aria-label="Copy a new link for ewa@customer.example.com"');
    expect(html).toContain('aria-label="Revoke the invitation of ewa@customer.example.com"');
  });

  it('shows a refused later page of the members with the members, above the pending invitations (#433)', () => {
    const html = render(<ProjectMembers project={project()} />, (client) => {
      seedFailedLaterPage(
        client,
        ['projects', 'members', PROJECT_ID],
        [{ ...members, nextCursor: 'next' }],
        REFUSED,
      );
      client.setQueryData(['invitations', 'list', { projectId: PROJECT_ID }], {
        pages: [{ items: [invitation()], nextCursor: null }],
        pageParams: [null],
      });
    });

    // The notice and **Show more** follow the member list, never the section after it.
    expectInOrder(html, 'Anna Nowak', 'Too many requests', 'Show more', 'Pending invitations');
  });

  it('offers only the actions the invitation allows', () => {
    const html = renderInvitations([invitation({ allowedActions: ['revoke'], invitedBy: null })]);

    expect(html).not.toContain('Copy new link');
    expect(html).toContain('Revoke');
    expect(html).toContain('Invited by the system');
  });

  it('keeps the loaded invitations when a later page fails, with the error above Show more (#434)', () => {
    const html = render(<ProjectInvitations projectId={PROJECT_ID} />, (client) =>
      seedFailedLaterPage(
        client,
        ['invitations', 'list', { projectId: PROJECT_ID }],
        [{ items: [invitation()], nextCursor: 'next' }],
      ),
    );

    expectInOrder(html, 'ewa@customer.example.com', 'role="alert"', FAILED, 'Show more');
    expect(loadMoreItems(html)).toEqual(['span[row-title]']);
  });

  it('is not shown without pending invitations', () => {
    expect(renderInvitations([])).toBe('');
  });
});

describe('ProjectStateTabs', () => {
  it('shows the Active and Archived tabs with the list of the current one', () => {
    const html = render(<ProjectStateTabs state="archived" />, (client) =>
      client.setQueryData(['projects', 'list', 'archived'], page([project({ state: 'archived' })])),
    );

    expect(html).toContain('Active');
    expect(html).toContain('Archived');
    expect(html).toContain('Customer portal');
  });
});

describe('NewProjectDialog', () => {
  it('renders its button, the dialog opening on request', () => {
    const html = render(<NewProjectDialog />);

    expect(html).toContain('New project');
    expect(html).not.toContain('Create project');
  });
});

describe('ProjectOrganizations', () => {
  const organizationPage = (items: OrganizationSummary[]) => ({
    pages: [{ items, nextCursor: null }],
    pageParams: [null],
  });
  const organization: OrganizationSummary = {
    id: '0199a3f0-0000-7000-8000-000000000020',
    name: 'Acme',
    state: 'active',
    domains: ['acme.com'],
    memberCount: 2,
    version: 1,
    createdAt: '2026-10-27T09:00:00.000Z',
    updatedAt: '2026-10-27T09:00:00.000Z',
    allowedActions: ['read'],
  };

  it('links each organization with access in two lists, the active and the archived ones (#626)', () => {
    const html = render(<ProjectOrganizations projectId={PROJECT_ID} />, (client) => {
      client.setQueryData(
        ['organizations', 'list', 'active', PROJECT_ID],
        organizationPage([organization]),
      );
      client.setQueryData(
        ['organizations', 'list', 'archived', PROJECT_ID],
        organizationPage([{ ...organization, id: 'old', name: 'Old Co', state: 'archived' }]),
      );
    });

    expect(html).toContain(`href="/admin/organizations/${organization.id}"`);
    // `h3` under the `h2` of the section, each list under its own.
    expectInOrder(html, '>Active</h3>', 'Acme', '>Archived</h3>', 'Old Co');
  });

  it('keeps the loaded organizations when a later page fails, with the error above the Show more of their list (#434)', () => {
    const html = render(<ProjectOrganizations projectId={PROJECT_ID} />, (client) => {
      seedFailedLaterPage(
        client,
        ['organizations', 'list', 'active', PROJECT_ID],
        [{ items: [organization], nextCursor: 'next' }],
      );
      client.setQueryData(['organizations', 'list', 'archived', PROJECT_ID], organizationPage([]));
    });

    expectInOrder(
      html,
      'Acme',
      'role="alert"',
      FAILED,
      'Show more active organizations',
      '>Archived</h3>',
      'No archived organization may access the project.',
    );
    expect(loadMoreItems(html)).toEqual(['a[list-row]']);
    expect(html.match(/role="alert"/g)).toHaveLength(1);
  });

  it('shows the wait and Try again in place of the organizations of the refused list, never Reload page (#433, #719)', () => {
    const html = render(<ProjectOrganizations projectId={PROJECT_ID} />, (client) => {
      seedRefusedFirstRead(client, ['organizations', 'list', 'active', PROJECT_ID]);
      client.setQueryData(
        ['organizations', 'list', 'archived', PROJECT_ID],
        organizationPage([{ ...organization, id: 'old', name: 'Old Co', state: 'archived' }]),
      );
    });

    // `h4` under the `h3` of the list.
    expectInOrder(html, '>Active</h3>', '>Too many requests</h4>', 'Try again</button>', 'Old Co');
    expect(html).toContain('Try again in 45 seconds.');
    expect(html).not.toContain('Reload page');
    expect(html).not.toContain(GENERIC);
  });

  it('shows the wait without Reload page above Show more when a later page is refused (#433)', () => {
    const html = render(<ProjectOrganizations projectId={PROJECT_ID} />, (client) => {
      seedFailedLaterPage(
        client,
        ['organizations', 'list', 'archived', PROJECT_ID],
        [{ items: [{ ...organization, state: 'archived' }], nextCursor: 'next' }],
        REFUSED,
      );
      client.setQueryData(['organizations', 'list', 'active', PROJECT_ID], organizationPage([]));
    });

    expectInOrder(
      html,
      '>Archived</h3>',
      'Acme',
      '>Too many requests</h4>',
      'Try again in 45 seconds.',
      'Show more archived organizations',
    );
    expect(html).not.toContain('Reload page');
    expect(html).not.toContain(GENERIC);
  });

  it('says of each list when none of its organizations may access the project', () => {
    const html = render(<ProjectOrganizations projectId={PROJECT_ID} />, (client) => {
      client.setQueryData(['organizations', 'list', 'active', PROJECT_ID], organizationPage([]));
      client.setQueryData(['organizations', 'list', 'archived', PROJECT_ID], organizationPage([]));
    });

    expectInOrder(
      html,
      'No active organization may access the project.',
      'No archived organization may access the project.',
    );
  });

  it('keeps the organizations of a list whose read again failed and says it may be out of date, with Try again (#719 step 3b)', () => {
    const html = render(<ProjectOrganizations projectId={PROJECT_ID} />, (client) => {
      seedFailedRefetch(
        client,
        ['organizations', 'list', 'active', PROJECT_ID],
        [{ items: [organization], nextCursor: null }],
      );
      client.setQueryData(['organizations', 'list', 'archived', PROJECT_ID], organizationPage([]));
    });

    expectInOrder(
      html,
      '>Active</h3>',
      'The list could not be refreshed. It may be out of date.',
      'Try again</button>',
      'Acme',
      '>Archived</h3>',
    );
    expect(html).not.toContain('role="alert"');
  });

  it('says each list is loading while the browser reads it (#620)', () => {
    const html = render(<ProjectOrganizations projectId={PROJECT_ID} />);

    expectInOrder(html, 'Loading active organizations…', 'Loading archived organizations…');
  });
});

describe('AccountForm of Add member', () => {
  const candidates =
    (items: { id: string; displayName: string | null; githubLogin: string | null }[]) =>
    (client: QueryClient) =>
      client.setQueryData(['projects', 'member-candidates', PROJECT_ID, ''], {
        items,
        nextCursor: null,
      });

  it('lists the active team accounts by name and GitHub login, never by address, with the role', () => {
    const html = render(
      <Dialog>
        <AccountForm projectId={PROJECT_ID} isOpen onDone={() => {}} />
      </Dialog>,
      candidates([
        {
          id: '0199a3f0-0000-7000-8000-000000000012',
          displayName: 'Jan Kowalski',
          githubLogin: 'jkowalski',
        },
        { id: '0199a3f0-0000-7000-8000-000000000013', displayName: null, githubLogin: null },
        { id: '0199a3f0-0000-7000-8000-000000000014', displayName: null, githubLogin: 'anowak' },
      ]),
    );

    expect(html).toContain('Jan Kowalski');
    expect(html).toContain('@jkowalski');
    expect(html).toContain(CATALOGUES.en.personNames.noName);
    // An account without a name is titled by its login, shown once (#727).
    expect(html.split('@anowak')).toHaveLength(2);
    expect(html).toContain(CATALOGUES.en.projects.members.search);
    expect(html).toContain(CATALOGUES.en.projects.members.role);
    expect(html).not.toContain('@example');
  });

  it('says when no team account can be added', () => {
    expect(
      render(
        <Dialog>
          <AccountForm projectId={PROJECT_ID} isOpen onDone={() => {}} />
        </Dialog>,
        candidates([]),
      ),
    ).toContain(CATALOGUES.en.projects.members.noCandidates);
  });
});
