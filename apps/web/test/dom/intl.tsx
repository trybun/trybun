import type { Locale } from '@trybun/i18n/catalogues';
import { type IntlError, NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { getWebMessages } from '../../src/lib/i18n/messages.js';

/**
 * Fails the test on any error of next-intl – a missing message, a missing argument, a formatting
 * error – instead of logging it and rendering the key (#730). next-intl reports every error
 * through `onError` only; a nested provider without its own `onError` inherits this one.
 */
export function throwIntlError(error: IntlError): never {
  throw error;
}

/**
 * The messages of the application in a test: those of the web application (`getWebMessages`,
 * without the namespaces only the server reads), the time zone of the tests and `onError` that
 * throws. The one provider of messages of the component tests (Rule 6).
 */
export function TestIntlProvider({
  locale = 'en',
  now,
  children,
}: {
  locale?: Locale;
  /** The current moment of relative times, for a test that pins it. */
  now?: Date;
  children: ReactNode;
}) {
  return (
    <NextIntlClientProvider
      locale={locale}
      messages={getWebMessages(locale)}
      timeZone="UTC"
      now={now}
      onError={throwIntlError}
    >
      {children}
    </NextIntlClientProvider>
  );
}
