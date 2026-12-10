import { playwright } from '@vitest/browser-playwright';
import type { ViteUserConfig } from 'vitest/config';

/** The options of Playwright's browser context or launch that set a run's condition. */
export type ChromiumOptions = NonNullable<Parameters<typeof playwright>[0]>;

/** Fails a test on output to the console it did not expect (#730); `apps/web` uses it too. */
export const CONSOLE_CHECK = 'test/setup/fail-on-console.ts';

/**
 * A project of tests in Chromium (Vitest's browser mode), with the console check: every project of
 * the story tests (`vitest.config.ts`), and the test of the check in the browser
 * (`test/setup/fail-on-console.spec.ts`), which so covers the set-up of the story tests too.
 */
export function inChromium(
  name: string,
  options?: ChromiumOptions,
): NonNullable<ViteUserConfig['test']> {
  return {
    name,
    setupFiles: [CONSOLE_CHECK],
    // After the Node.js projects: starting Chromium next to them starves type-aware lint tests
    // of CPU on CI runners.
    sequence: { groupOrder: 1 },
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(options),
      instances: [{ browser: 'chromium' }],
    },
  };
}
