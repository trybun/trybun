import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createBrowserQueryClient } from '../../src/lib/query-client/browser-query-client.js';
import type { Locale } from '@trybun/i18n/catalogues';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { TestIntlProvider } from './intl.js';

/**
 * Renders `element` in the DOM with the providers of the application: messages (`TestIntlProvider`,
 * which fails the test on an error of next-intl) and queries – the query client of the browser,
 * with its mutation cache, without retries.
 */
export function renderInApp(
  element: ReactElement,
  {
    locale = 'en',
    client = createBrowserQueryClient({ defaultOptions: { queries: { retry: false } } }),
  }: { locale?: Locale; client?: QueryClient } = {},
) {
  return {
    client,
    ...render(
      <TestIntlProvider locale={locale}>
        <QueryClientProvider client={client}>{element}</QueryClientProvider>
      </TestIntlProvider>,
    ),
  };
}
