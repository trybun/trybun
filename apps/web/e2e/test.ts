import { type Browser, type BrowserContext, test as base } from '@playwright/test';
import {
  type BrowserError,
  type BrowserName,
  type ExpectedBrowserError,
  failuresOf,
} from './browser-errors.js';

export { expect } from '@playwright/test';
export { failedResponse } from './browser-errors.js';

/**
 * The test of every E2E spec (#730): it fails a test on an error a browser reports – a console
 * error or an uncaught exception of a page – in each browser context the test uses: the context of
 * `page` and every one opened with `browser.newContext` (Browser's `context` event). A test that
 * provokes an error declares it with `expectBrowserErrors()`; a declared error that does not come
 * fails the test too. The errors are attached to the test. Errors that come after the test, while
 * its contexts close, are checked as well; a context of another browser (`chromium.launch()` of the
 * Lighthouse test) is not.
 */
export const test = base.extend<{
  expectBrowserErrors: (...expected: ExpectedBrowserError[]) => void;
}>({
  // The second argument is Playwright's `use`, named otherwise: React's rules of hooks take a call
  // of `use` for a hook.
  expectBrowserErrors: [
    async ({ browser }, provide, testInfo) => {
      const errors = watchBrowserErrors(browser);
      const expected: ExpectedBrowserError[] = [];
      try {
        await provide((...declared) => expected.push(...declared));
      } finally {
        errors.stop();
      }
      if (errors.list.length > 0) {
        await testInfo.attach('browser errors (#730)', {
          body: JSON.stringify(errors.list, null, 2),
          contentType: 'application/json',
        });
      }
      const { unexpected, undelivered } = failuresOf(errors.list, expected, {
        browser: browser.browserType().name() as BrowserName,
        origin: new URL(testInfo.project.use.baseURL ?? 'http://localhost:3000'),
        // The status of the test body so far: `passed` also for a `test.fail()` whose body ran
        // through, which the check is still to fail.
        hasPassed: testInfo.status === 'passed',
      });
      if (unexpected.length > 0 || undelivered.length > 0) {
        throw new Error(
          [
            ...(unexpected.length > 0
              ? [
                  `The browser reported ${unexpected.length} unexpected error(s) (#730):`,
                  ...unexpected.map(
                    (error) => `  ${error.kind} at ${error.source || error.page}: ${error.text}`,
                  ),
                  'Fix the cause; an error the test provokes on purpose is declared with expectBrowserErrors().',
                ]
              : []),
            ...(undelivered.length > 0
              ? [
                  `${undelivered.length} declared error(s) did not come:`,
                  ...undelivered.map(
                    (declared) => `  ${String(declared.message)} at ${String(declared.path)}`,
                  ),
                ]
              : []),
          ].join('\n'),
        );
      }
    },
    { auto: true },
  ],
});

/** Records the errors of every context of `browser` from now until `stop()`. */
function watchBrowserErrors(browser: Browser): { list: BrowserError[]; stop(): void } {
  const list: BrowserError[] = [];
  const watched = new WeakSet<BrowserContext>();
  let isWatching = true;
  const watch = (context: BrowserContext) => {
    if (watched.has(context)) return;
    watched.add(context);
    context.on('console', (message) => {
      if (!isWatching || message.type() !== 'error') return;
      list.push({
        kind: 'console',
        text: message.text(),
        source: message.location().url,
        page: message.page()?.url() ?? '',
      });
    });
    context.on('weberror', (webError) => {
      if (!isWatching) return;
      const { name, message } = webError.error();
      list.push({
        kind: 'pageerror',
        text: name === '' ? message : `${name}: ${message}`,
        source: '',
        page: webError.page()?.url() ?? '',
      });
    });
  };
  for (const context of browser.contexts()) watch(context);
  browser.on('context', watch);
  return {
    list,
    stop() {
      isWatching = false;
      browser.off('context', watch);
    },
  };
}
