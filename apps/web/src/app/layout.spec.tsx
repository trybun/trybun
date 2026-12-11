import { CATALOGUES } from '@trybun/i18n/catalogues';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('pl'),
  getMessages: () => Promise.resolve(CATALOGUES.pl),
  getTranslations: (namespace: string) => Promise.resolve((key: string) => `${namespace}.${key}`),
}));
// The provider passes the texts to client components (a Server Component in Next.js).
const providedMessages = vi.fn();
function PassThroughProvider({ children, messages }: { children: ReactNode; messages: object }) {
  providedMessages(messages);
  return children;
}
vi.mock('next-intl', () => ({ NextIntlClientProvider: PassThroughProvider }));
// The nonce of the request's policy, which the proxy passes in `x-nonce` (#730).
vi.mock('next/headers.js', () => ({
  headers: () => Promise.resolve(new Headers({ 'x-nonce': 'bm9uY2U=' })),
}));
const providedNonce = vi.fn();
function PassThroughCspProvider({ children, nonce }: { children: ReactNode; nonce?: string }) {
  providedNonce(nonce);
  return children;
}
vi.mock('@trybun/ui/components/csp-provider', () => ({ CSPProvider: PassThroughCspProvider }));
// The font loader of Next.js replaces the call at build time.
vi.mock('next/font/google', () => ({ Manrope: vi.fn(() => ({ variable: 'font-manrope' })) }));

const { default: RootLayout, generateMetadata } = await import('./layout.js');

describe('RootLayout', () => {
  it('renders the page and the announcer inside the document in the language of the request', async () => {
    expect(
      renderToStaticMarkup(
        await RootLayout({
          children: <main />,
        }),
      ),
    ).toBe(
      '<html lang="pl" class="font-manrope"><head></head><body><main></main>' +
        // The one live region of the page, there from the page load (§18.5).
        '<div data-slot="announcer" aria-live="polite" aria-atomic="true" class="sr-only"></div>' +
        '</body></html>',
    );
  });

  it('passes only the shared texts and those of the error page to the browser', async () => {
    renderToStaticMarkup(await RootLayout({ children: <main /> }));

    expect(providedMessages).toHaveBeenCalledWith({
      app: CATALOGUES.pl.app,
      errorPage: CATALOGUES.pl.errorPage,
      ui: CATALOGUES.pl.ui,
    });
  });

  it('gives the nonce of the request to the style elements of Base UI (#730)', async () => {
    renderToStaticMarkup(await RootLayout({ children: <main /> }));

    expect(providedNonce).toHaveBeenCalledWith('bm9uY2U=');
  });

  it('takes the title from the messages', async () => {
    expect(await generateMetadata()).toEqual({
      title: 'app.title',
      appleWebApp: { title: 'app.title' },
    });
  });
});
