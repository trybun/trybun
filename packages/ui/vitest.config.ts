import { join } from 'node:path';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig, mergeConfig, type ViteUserConfig } from 'vitest/config';
import viteConfig from './vite.config.js';

/**
 * Every story as a test in Chromium, with the accessibility check, in the given theme (§13.4).
 * In forced colours (Windows contrast themes) every story is also checked for its focus
 * indicators (`.storybook/forced-colours.ts`); only Chromium renders the forced colours that
 * Playwright emulates, and axe-core does not support them, so that run has no accessibility
 * check of axe. With a touch screen only the stories tagged `touch` run, which check the size
 * tokens at the desktop width (`.storybook/touch.ts`).
 */
function storyTests(
  theme: 'light' | 'dark',
  { forcedColours = false, touch = false } = {},
): ViteUserConfig {
  return mergeConfig(viteConfig, {
    plugins: [
      storybookTest({
        configDir: join(import.meta.dirname, '.storybook'),
        // A story whose own test reads colours as they are written cannot pass in forced colours.
        tags: forcedColours
          ? { exclude: ['authored-colours'] }
          : touch
            ? { include: ['touch'] }
            : undefined,
      }),
    ],
    define: {
      'import.meta.env.STORYBOOK_THEME': JSON.stringify(theme),
      'import.meta.env.STORYBOOK_FORCED_COLOURS': JSON.stringify(forcedColours),
      'import.meta.env.STORYBOOK_TOUCH': JSON.stringify(touch),
    },
    test: {
      name: forcedColours
        ? 'ui-stories-forced-colours'
        : touch
          ? 'ui-stories-touch'
          : `ui-stories-${theme}`,
      // After the Node.js projects: starting Chromium next to them starves type-aware lint tests
      // of CPU on CI runners.
      sequence: { groupOrder: 1 },
      browser: {
        enabled: true,
        headless: true,
        provider: playwright(
          forcedColours
            ? { contextOptions: { forcedColors: 'active' } }
            : touch
              ? { contextOptions: { hasTouch: true } }
              : undefined,
        ),
        instances: [{ browser: 'chromium' }],
      },
    },
  });
}

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'ui', include: ['src/**/*.spec.{ts,tsx}'] } },
      storyTests('light'),
      storyTests('dark'),
      storyTests('light', { forcedColours: true }),
      storyTests('light', { touch: true }),
    ],
  },
});
