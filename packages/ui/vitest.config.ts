import { join } from 'node:path';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig, mergeConfig, type ViteUserConfig } from 'vitest/config';
import viteConfig from './vite.config.js';

type ContextOptions = NonNullable<NonNullable<Parameters<typeof playwright>[0]>['contextOptions']>;

/** A run of the story tests besides the plain one of each theme. */
interface Run {
  name: string;
  /** The stories it takes, by tag. */
  tags: { include?: string[]; exclude?: string[] };
  /** The browser context of Playwright that sets its condition. */
  contextOptions: ContextOptions;
}

const RUNS = {
  // Forced colours (Windows contrast themes): every story is also checked for its focus indicators
  // (`.storybook/forced-colours.ts`); only Chromium renders the forced colours that Playwright
  // emulates, and axe-core does not support them, so this run has no accessibility check of axe.
  // A story whose own test reads colours as they are written cannot pass there.
  forcedColours: {
    name: 'ui-stories-forced-colours',
    tags: { exclude: ['authored-colours'] },
    contextOptions: { forcedColors: 'active' },
  },
  // A touch screen: only the stories tagged `touch`, which check the size tokens at the desktop
  // width (`.storybook/touch.ts`).
  touch: {
    name: 'ui-stories-touch',
    tags: { include: ['touch'] },
    contextOptions: { hasTouch: true },
  },
} satisfies Record<string, Run>;

/**
 * Every story as a test in Chromium, with the accessibility check, in the given theme (§13.4),
 * or one of the runs above.
 */
function storyTests(theme: 'light' | 'dark', run?: keyof typeof RUNS): ViteUserConfig {
  const special: Run | undefined = run === undefined ? undefined : RUNS[run];
  return mergeConfig(viteConfig, {
    plugins: [
      storybookTest({
        configDir: join(import.meta.dirname, '.storybook'),
        tags: special?.tags,
      }),
    ],
    define: {
      'import.meta.env.STORYBOOK_THEME': JSON.stringify(theme),
      'import.meta.env.STORYBOOK_FORCED_COLOURS': JSON.stringify(run === 'forcedColours'),
      'import.meta.env.STORYBOOK_TOUCH': JSON.stringify(run === 'touch'),
    },
    test: {
      name: special?.name ?? `ui-stories-${theme}`,
      // After the Node.js projects: starting Chromium next to them starves type-aware lint tests
      // of CPU on CI runners.
      sequence: { groupOrder: 1 },
      browser: {
        enabled: true,
        headless: true,
        provider: playwright(special ? { contextOptions: special.contextOptions } : undefined),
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
      storyTests('light', 'forcedColours'),
      storyTests('light', 'touch'),
    ],
  },
});
