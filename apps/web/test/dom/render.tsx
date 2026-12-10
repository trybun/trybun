import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Locale } from '@trybun/i18n/catalogues';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { TestIntlProvider } from './intl.js';

/**
 * Renders `element` in the DOM with the providers of the application: messages (`TestIntlProvider`,
 * which fails the test on an error of next-intl) and queries.
 */
export function renderInApp(
  element: ReactElement,
  {
    locale = 'en',
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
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
