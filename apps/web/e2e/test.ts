import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { type BrowserContext, test as base } from '@playwright/test';

export { expect } from '@playwright/test';

/** An error a page wrote to the console or threw, with the address it came from. */
export interface BrowserError {
  kind: 'console' | 'pageerror';
  text: string;
  /** The address of the script or the resource the console message names, if any. */
  source: string;
  /** The address of the page. */
  page: string;
}

/**
 * The test of every E2E spec (#730): it records the errors of each browser context the test uses –
 * the context of `page` and every one opened with `browser.newContext` – as the console errors and
 * the uncaught exceptions of their pages.
 *
 * COLLECTING RUN (temporary, PR B of #730): the errors are only written to
 * `test-results/browser-errors/` and attached to the test; no test fails on them yet.
 */
export const test = base.extend<{ browserErrors: BrowserError[] }>({
  // The second argument is Playwright's `use`, named otherwise: React's rules of hooks take a call
  // of `use` for a hook.
  browserErrors: [
    async ({ browser }, provide, testInfo) => {
      const errors: BrowserError[] = [];
      const watched = new WeakSet<BrowserContext>();
      const watch = (context: BrowserContext) => {
        if (watched.has(context)) return;
        watched.add(context);
        context.on('console', (message) => {
          if (message.type() !== 'error') return;
          errors.push({
            kind: 'console',
            text: message.text(),
            source: message.location().url,
            page: message.page()?.url() ?? '',
          });
        });
        context.on('weberror', (error) => {
          errors.push({
            kind: 'pageerror',
            text: `${error.error().name}: ${error.error().message}`,
            source: '',
            page: error.page()?.url() ?? '',
          });
        });
      };
      for (const context of browser.contexts()) watch(context);
      browser.on('context', watch);
      try {
        await provide(errors);
      } finally {
        browser.off('context', watch);
      }
      if (errors.length > 0) {
        const body = JSON.stringify(
          errors.map((error) => ({
            project: testInfo.project.name,
            file: `${testInfo.file.replace(/^.*\/e2e\//, 'e2e/')}:${testInfo.line}`,
            title: testInfo.titlePath.slice(1).join(' › '),
            ...error,
          })),
        );
        await testInfo.attach('browser errors (#730)', { body, contentType: 'application/json' });
        const folder = join(testInfo.project.outputDir, 'browser-errors');
        await mkdir(folder, { recursive: true });
        await writeFile(join(folder, `${testInfo.testId}-${testInfo.retry}.json`), `${body}\n`);
      }
    },
    { auto: true },
  ],
});
