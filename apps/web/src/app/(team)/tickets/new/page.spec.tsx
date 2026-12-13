import { CATALOGUES } from '@trybun/i18n/catalogues';
import { createTranslator } from 'next-intl';
import { Notice } from '@trybun/ui/components/notice';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const requireSession = vi.fn();
vi.mock('../../../../lib/auth/session.js', () => ({ requireSession }));
vi.mock('../../../../lib/env/env.js', () => ({ getEnv: () => ({ attachmentMaxSizeMb: 25 }) }));
const getNewTicketPage = vi.fn();
vi.mock('../../../../features/tickets/new-ticket-page.js', () => ({ getNewTicketPage }));
vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: never) =>
    Promise.resolve(createTranslator({ locale: 'en', messages: CATALOGUES.en, namespace })),
}));

const { default: NewTicketPage } = await import('./page.js');
const { TeamTicketForm } =
  await import('../../../../features/tickets/components/team-ticket-form.js');
const { RateLimitedNotice } =
  await import('../../../../features/app-shell/components/rate-limited-notice.js');
const { ApiError } = await import('../../../../lib/errors/api-error.js');

const PROJECT_ID = '0199a3f0-0000-7000-8000-000000000010';
const PROJECTS = [{ id: PROJECT_ID, name: 'ERP', allowedActions: ['read', 'create_ticket'] }];
const TEMPLATES = CATALOGUES.en.tickets.templates;

type Page = ReactElement<{ children: [ReactElement<{ children: string }>, ReactElement] }>;

async function render(searchParams: Record<string, string | string[] | undefined>) {
  return (await NewTicketPage({ searchParams: Promise.resolve(searchParams) })) as Page;
}

afterEach(() => {
  vi.clearAllMocks();
});

describe('NewTicketPage', () => {
  it('renders the form with the project of the address', async () => {
    getNewTicketPage.mockResolvedValue({ projects: PROJECTS, templates: TEMPLATES });

    const [heading, form] = (await render({ projectId: PROJECT_ID })).props.children;

    expect(requireSession).toHaveBeenCalledOnce();
    expect(heading.props.children).toBe('New ticket');
    expect(form).toMatchObject({
      type: TeamTicketForm,
      props: {
        projects: PROJECTS,
        requestedProjectId: PROJECT_ID,
        templates: TEMPLATES,
        attachmentMaxSizeMb: 25,
      },
    });
  });

  it.each([{ projectId: 'ERP' }, { projectId: [PROJECT_ID, PROJECT_ID] }, {}])(
    'ignores a project parameter that is no single project ID: %j',
    async (searchParams) => {
      getNewTicketPage.mockResolvedValue({ projects: PROJECTS, templates: TEMPLATES });

      const [, form] = (await render(searchParams)).props.children;

      expect(form.props).toMatchObject({ requestedProjectId: undefined });
    },
  );

  it('tells a person over the rate limit when to try again (#382)', async () => {
    const error = new ApiError(429, 'request.rate_limited', [], 45);
    getNewTicketPage.mockRejectedValue(error);

    const element = await NewTicketPage({ searchParams: Promise.resolve({}) });

    expect(element).toMatchObject({ type: RateLimitedNotice, props: { error } });
  });

  it('says so when no project allows creating a ticket (Q7)', async () => {
    getNewTicketPage.mockResolvedValue({ projects: [], templates: TEMPLATES });

    const [, empty] = (await render({})).props.children;

    // A whole view without the permission it needs: a notice under the heading of the page.
    expect(empty).toMatchObject({
      type: Notice,
      props: {
        title: 'You cannot create tickets yet',
        headingLevel: 2,
        children:
          'Tickets are created in the projects you belong to. Ask a project manager to add you to the team.',
      },
    });
  });
});
