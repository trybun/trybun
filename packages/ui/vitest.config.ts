import { join } from 'node:path';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { defineConfig, mergeConfig, type ViteUserConfig } from 'vitest/config';
import { CONSOLE_CHECK, type ChromiumOptions, inChromium } from './test/in-chromium.js';
import viteConfig from './vite.config.js';

/** A run of the story tests besides the plain one of each theme. */
interface Run {
  name: string;
  /** The stories it takes, by tag. */
  tags: { include?: string[]; exclude?: string[] };
  /** The browser context of Playwright that sets its condition. */
  contextOptions?: ChromiumOptions['contextOptions'];
  /** The launch of Chromium that sets its condition, when a browser context cannot. */
  launchOptions?: ChromiumOptions['launchOptions'];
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
  // width (`.storybook/touch.tsx`).
  touch: {
    name: 'ui-stories-touch',
    tags: { include: ['touch'] },
    contextOptions: { hasTouch: true },
  },
  // Reduced motion (`prefers-reduced-motion: reduce`): only the stories tagged `reduced-motion`,
  // which check that their animation stops there (the pulse of a skeleton, #719 step 3d); the plain
  // runs check the animation without it.
  reducedMotion: {
    name: 'ui-stories-reduced-motion',
    tags: { include: ['reduced-motion'] },
    contextOptions: { reducedMotion: 'reduce' },
  },
  // A display at 150 % (Windows), where a CSS pixel is 1.5 device pixels and browsers round a
  // 1 px border down to 0.67 px (CSS Values 4): only the stories tagged `hit-area`, which check
  // that the hit area of a checkbox, a radio button or a switch keeps its size, its position and its
  // distance (#658, #669, #673). The device scale factor of a browser context (`deviceScaleFactor`) does not
  // round the border in Chromium, so the run starts Chromium at that scale.
  fractionalPixelRatio: {
    name: 'ui-stories-fractional-pixel-ratio',
    tags: { include: ['hit-area'] },
    launchOptions: { args: ['--force-device-scale-factor=1.5'] },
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
    test: inChromium(
      special?.name ?? `ui-stories-${theme}`,
      special
        ? { contextOptions: special.contextOptions, launchOptions: special.launchOptions }
        : undefined,
    ),
  });
}

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'ui',
          include: ['src/**/*.spec.{ts,tsx}', 'test/**/*.spec.ts'],
          setupFiles: [CONSOLE_CHECK],
        },
      },
      storyTests('light'),
      storyTests('dark'),
      storyTests('light', 'forcedColours'),
      storyTests('light', 'touch'),
      storyTests('light', 'reducedMotion'),
      storyTests('light', 'fractionalPixelRatio'),
    ],
  },
});
