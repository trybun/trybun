import { withThemeByClassName } from '@storybook/addon-themes';
import type { Decorator, Preview } from '@storybook/react-vite';
import { CATALOGUES, LOCALES, type Locale } from '@trybun/i18n/catalogues';
import { type IntlError, NextIntlClientProvider } from 'next-intl';
import { checkForcedColours } from './forced-colours.js';
import { VIEWPORTS } from './viewports.js';
import './preview.css';

/**
 * Fails the story on any error of next-intl – a missing message, a missing argument, a formatting
 * error – instead of logging it and rendering the key, as the component tests of `apps/web` do
 * (#730).
 */
function throwIntlError(error: IntlError): never {
  throw error;
}

/**
 * Texts of the components in the language chosen in the toolbar (§18.6): only the namespace of
 * `@trybun/ui`, so a component that reads another one fails its story. The whole catalogue also
 * held the dotted keys of Keycloak (`keycloak.email`), which next-intl reported as `INVALID_KEY`
 * on every story.
 */
const withMessages: Decorator = (story, { globals }) => {
  const locale = globals.locale as Locale;
  return (
    <NextIntlClientProvider
      locale={locale}
      messages={{ ui: CATALOGUES[locale].ui }}
      timeZone="Europe/Warsaw"
      onError={throwIntlError}
    >
      {story()}
    </NextIntlClientProvider>
  );
};

const preview: Preview = {
  // The story tests in forced colours check every story after its own test (vitest.config.ts).
  ...(import.meta.env.STORYBOOK_FORCED_COLOURS ? { afterEach: checkForcedColours } : {}),
  decorators: [
    withMessages,
    withThemeByClassName({ themes: { light: '', dark: 'dark' }, defaultTheme: 'light' }),
  ],
  globalTypes: {
    locale: {
      description: 'Language of the component texts',
      toolbar: { icon: 'globe', items: [...LOCALES], dynamicTitle: true },
    },
  },
  initialGlobals: {
    locale: 'en',
    // The story tests run once per theme (vitest.config.ts).
    theme: import.meta.env.STORYBOOK_THEME ?? 'light',
  },
  parameters: {
    layout: 'padded',
    viewport: { options: VIEWPORTS },
    // Every story fails its test on an accessibility violation (§13.4).
    a11y: {
      // axe-core does not support forced colours; that run checks the focus indicators instead.
      test: import.meta.env.STORYBOOK_FORCED_COLOURS ? 'off' : 'error',
      // The focus guards of Base UI popups (visually hidden, `aria-hidden`, focusable) move the
      // focus back into the popup and are never read; axe reports them as `aria-hidden-focus`.
      context: { include: ['body'], exclude: ['[data-base-ui-focus-guard]'] },
      // The rule tags of the accessibility gate (§2.14).
      options: { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
    },
  },
};

export default preview;
