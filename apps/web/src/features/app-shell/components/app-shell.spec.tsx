import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ComponentProps } from 'react';
import { prerender } from 'react-dom/static';
import { describe, expect, it, vi } from 'vitest';
import { TestIntlProvider } from '../../../../test/dom/intl.js';

vi.mock('../../../lib/i18n/change-language.js', () => ({ changeLanguage: vi.fn() }));
vi.mock('next/navigation.js', () => ({
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));
// Outside the App Router of Next.js: a plain link, and no image optimization.
vi.mock('next/link', () => ({ default: (props: ComponentProps<'a'>) => <a {...props} /> }));
vi.mock('../change-navigation-collapsed.js', () => ({ changeNavigationCollapsed: vi.fn() }));
vi.mock('next/image', () => ({ default: () => null }));

const { AppShell } = await import('./app-shell.js');

/**
 * The HTML of the shell as the team layout renders it on the server, with the account prefetched
 * into the query cache – after the lazily loaded menus of the header have resolved.
 */
async function renderShell(locale: 'en' | 'pl' = 'en', isDesktopNavigationCollapsed = false) {
  const queryClient = new QueryClient();
  queryClient.setQueryData(['users', 'me'], {
    id: '0199a3f0-0000-7000-8000-000000000003',
    displayName: 'Dorota Developer',
    email: 'developer@example.com',
    kind: 'team',
    allowedActions: [],
  });
  const { prelude } = await prerender(
    <TestIntlProvider locale={locale}>
      <QueryClientProvider client={queryClient}>
        <AppShell
          navigation={{ shell: 'team', allowedActions: [] }}
          isDesktopNavigationCollapsed={isDesktopNavigationCollapsed}
          accountName="Dorota Developer"
          help={<button type="button">help-slot</button>}
        >
          <h1>Page</h1>
        </AppShell>
      </QueryClientProvider>
    </TestIntlProvider>,
  );
  return new Response(prelude).text();
}

describe('AppShell', () => {
  it('renders the page in the main landmark with a skip link to it', async () => {
    const html = await renderShell();

    expect(html).toMatch(/<a data-slot="skip-link" href="#main"/);
    expect(html).toContain('Skip to main content');
    // Before the page, the arrival (in `Suspense`, rendering nothing on the server).
    expect(html).toMatch(/<main id="main"[^>]*>(<!--\$-->)?(<!--\/\$-->)?<h1>Page<\/h1><\/main>/);
    // No tabindex of its own: a click inside would focus it, and the next Tab start there (#762).
    expect(html).not.toMatch(/<main[^>]*tabindex/i);
  });

  it('marks the current page in both navigations', async () => {
    const html = await renderShell();

    expect(html.match(/aria-label="Main navigation"/g)).toHaveLength(2);
    expect(html.match(/aria-current="page"/g)).toHaveLength(2);
  });

  it('expands the side navigation on desktop and collapses it on tablets by default', async () => {
    const html = await renderShell();

    expect(html).toMatch(/<nav [^>]*class="[^"]*\bw-16\b[^"]*\bxl:w-60\b/);
    expect(html).toContain('<span class="sr-only xl:not-sr-only">Home</span>');
    expect(html).toMatch(
      /aria-expanded="false" aria-label="Expand navigation" class="[^"]* xl:hidden"/,
    );
    expect(html).toMatch(
      /aria-expanded="true" aria-label="Collapse navigation" class="[^"]* hidden xl:inline-flex xl:pointer-fine:ml-1.5"/,
    );
  });

  it('renders the desktop navigation collapsed when this browser collapsed it', async () => {
    const html = await renderShell('en', true);

    expect(html).toMatch(/<nav [^>]*class="[^"]*\bw-16\b[^"]*\bxl:w-16\b/);
    expect(html).toContain('<span class="sr-only xl:sr-only">Home</span>');
    expect(html).toMatch(
      /aria-expanded="false" aria-label="Expand navigation" class="[^"]* hidden xl:inline-flex xl:pointer-fine:ml-1.5"/,
    );
    expect(html.match(/aria-current="page"/g)).toHaveLength(2);
  });

  it('shows the initials of the signed-in account on the account menu', async () => {
    const html = await renderShell();

    expect(html).toMatch(/aria-label="Account menu"[^>]*>.*>DD<\/span>/);
  });

  it('renders the slots of the header actions', async () => {
    expect(await renderShell()).toContain('help-slot');
  });

  it('renders its texts in the language of the user', async () => {
    const html = await renderShell('pl');

    expect(html).toContain('Przejdź do treści');
    expect(html).toContain('aria-label="Menu konta"');
  });
});
