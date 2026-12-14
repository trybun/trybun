import { CATALOGUES } from '@trybun/i18n/catalogues';
import type { ReactElement } from 'react';
import { prerender } from 'react-dom/static';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TestIntlProvider } from '../../../../test/dom/intl.js';
import { rateLimitedResult } from '../../../../test/factories/rate-limited.factory.js';

vi.mock('server-only', () => ({}));
vi.mock('next-intl/server', () => ({
  getMessages: () => Promise.resolve(CATALOGUES.pl),
  getTranslations: () => Promise.resolve((key: string) => `administration.${key}`),
}));
vi.mock('../../../lib/auth/session.js', () => ({ requireSession: vi.fn() }));
const GET = vi.fn();
vi.mock('../../../lib/api-client/server-api-client.js', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getServerApiClient: () => Promise.resolve({ GET }),
}));
vi.mock('next/headers.js', () => ({
  headers: () => Promise.resolve(new Headers({ 'x-trybun-request-path': '/admin' })),
}));
const notFound = vi.fn(() => {
  throw new Error('NEXT_NOT_FOUND');
});
vi.mock('next/navigation.js', () => ({ notFound, usePathname: () => '/admin' }));

const { default: AdministrationLayout } = await import('./layout.js');

/** The answer of `GET /users/me` for an account with these global actions. */
function account(allowedActions: string[]) {
  return Promise.resolve({
    data: { id: 'u1', allowedActions },
    response: new Response(null, { status: 200 }),
  });
}

type Layout = ReactElement<{
  messages: Record<string, unknown>;
  children: ReactElement<{ className: string; children: ReactElement[] }>;
}>;

describe('AdministrationLayout', () => {
  beforeEach(() => {
    notFound.mockClear();
    GET.mockReset();
    GET.mockReturnValue(account(['open_administration']));
  });

  it('passes the texts of the Administrator panel and the shell to the browser', async () => {
    const element = (await AdministrationLayout({ children: <main /> })) as Layout;

    expect(element.props.messages).toMatchObject({
      administration: CATALOGUES.pl.administration,
      appShell: CATALOGUES.pl.appShell,
    });
    expect(Object.keys(element.props.messages)).not.toContain('projects');
  });

  it('leaves the width to each page, so lists can use the full width (§2.9)', async () => {
    const element = (await AdministrationLayout({ children: <main /> })) as Layout;

    expect(element.props.children.props.className).not.toMatch(/\bmax-w-/);
  });

  it('shows its page to an account that may open the panel', async () => {
    const element = (await AdministrationLayout({ children: <main id="page" /> })) as Layout;

    expect(GET).toHaveBeenCalledWith('/api/v1/users/me', expect.anything());
    expect(element.props.children.props.children).toContainEqual(<main id="page" />);
    expect(notFound).not.toHaveBeenCalled();
  });

  // Above the skeletons of its pages, which would turn the not-found page into `200` (ADR 0022).
  it('answers an account without open_administration with the not-found page', async () => {
    GET.mockReturnValue(account(['create_project']));

    await expect(AdministrationLayout({ children: <main /> })).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('tells a person over the rate limit when to try again, under its heading (#356)', async () => {
    GET.mockReturnValue(rateLimitedResult());

    const element = (await AdministrationLayout({ children: <main id="page" /> })) as Layout;
    const { prelude } = await prerender(
      <TestIntlProvider locale="en" now={new Date('2026-12-13T12:00:00.000Z')}>
        {element.props.children}
      </TestIntlProvider>,
    );
    const html = await new Response(prelude).text();

    expect(notFound).not.toHaveBeenCalled();
    expect(html).toContain('>Too many requests</h2>');
    expect(html).toContain('Try again in 45 seconds.');
    expect(html).not.toContain('id="page"');
  });
});
