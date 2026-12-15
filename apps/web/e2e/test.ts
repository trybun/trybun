import { type Browser, type BrowserContext, type Page, test as base } from '@playwright/test';
import {
  type BrowserError,
  type BrowserName,
  type ExpectedBrowserError,
  failuresOf,
  isFailedResponseOf,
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
 * Lighthouse test) is not. An error of a page that is being left – from the request of its next
 * document until that document replaces it – is attached but fails nothing (#768).
 */
export const test = base.extend<{
  expectBrowserErrors: (...expected: ExpectedBrowserError[]) => void;
  browserErrors: BrowserErrorWatch;
}>({
  // The second argument is Playwright's `use`, named otherwise: React's rules of hooks take a call
  // of `use` for a hook.
  browserErrors: [
    async ({ browser }, provide, testInfo) => {
      const errors = watchBrowserErrors(browser);
      try {
        await provide(errors);
      } finally {
        errors.stop();
      }
      if (errors.list.length > 0) {
        await testInfo.attach('browser errors (#730)', {
          body: JSON.stringify(errors.list, null, 2),
          contentType: 'application/json',
        });
      }
      const { unexpected, undelivered } = failuresOf(errors.list, errors.expected, {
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
  expectBrowserErrors: async ({ browserErrors }, provide) => {
    await provide((...declared) => browserErrors.expected.push(...declared));
  },
  // The page of the test opens in a context whose new documents already log `NEW_DOCUMENT`.
  context: async ({ context, browserErrors }, provide) => {
    await browserErrors.ready(context);
    await provide(context);
  },
});

/**
 * The text a new document logs first, from an init script of every watched context: in the same
 * channel as the errors, so it arrives after every error of the page it replaced. (`framenavigated`
 * does not: in WebKit it came before the `pagehide` error of the old page in 3 of 10 runs, #768.)
 */
const NEW_DOCUMENT = '[e2e] a new document (#768)';

interface BrowserErrorWatch {
  list: BrowserError[];
  expected: ExpectedBrowserError[];
  /** Resolves once the new documents of `context` log `NEW_DOCUMENT`. */
  ready(context: BrowserContext): Promise<void>;
  stop(): void;
}

/**
 * Records the errors of every context of `browser` from now until `stop()`, each marked when its
 * page was being left (#768): from the request of the next document of its main frame – sent only
 * after `beforeunload` has let the navigation go on – until the new document logs `NEW_DOCUMENT`,
 * or the navigation fails (Playwright reports a `204`, a `205` and a download as a failed request).
 * The new document's own failed response, reported before its first script, is never marked.
 */
function watchBrowserErrors(browser: Browser): BrowserErrorWatch {
  const list: BrowserError[] = [];
  const expected: ExpectedBrowserError[] = [];
  const registrations = new WeakMap<BrowserContext, Promise<void>>();
  // A context whose init script is in place: only there does a navigation mark its page as being
  // left, so a missing `NEW_DOCUMENT` never hides the errors of the next page.
  const marking = new WeakSet<BrowserContext>();
  // The page being left, with the address of each response its navigation received so far.
  const leaving = new WeakMap<Page, string[]>();
  let isWatching = true;
  const isLeftBy = (page: Page | null, error: BrowserError) => {
    const responses = page === null ? undefined : leaving.get(page);
    return (
      responses !== undefined && !responses.some((address) => isFailedResponseOf(error, address))
    );
  };
  const record = (page: Page | null, error: BrowserError) => {
    if (!isWatching) return;
    list.push(isLeftBy(page, error) ? { ...error, whileLeaving: true } : error);
  };
  const watch = (context: BrowserContext) => {
    if (registrations.has(context)) return;
    // Only the document of the main frame: an iframe's document replaces no page.
    const registration = context
      .addInitScript({
        content: `if (window === window.top) console.debug(${JSON.stringify(NEW_DOCUMENT)});`,
      })
      .then(() => {
        marking.add(context);
      });
    registrations.set(context, registration);
    // Listeners of each page, not of the context: the request of a popup's first document comes
    // before its page exists, and `request.frame()` then throws.
    const watchPage = (page: Page) => {
      page.on('request', (request) => {
        if (
          marking.has(context) &&
          request.isNavigationRequest() &&
          request.frame() === page.mainFrame()
        ) {
          leaving.set(page, []);
        }
      });
      page.on('response', (response) => {
        const request = response.request();
        if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
          leaving.get(page)?.push(response.url());
        }
      });
      page.on('requestfailed', (request) => {
        if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
          leaving.delete(page);
        }
      });
    };
    for (const page of context.pages()) watchPage(page);
    context.on('page', watchPage);
    context.on('console', (message) => {
      const page = message.page();
      if (message.type() === 'debug' && message.text() === NEW_DOCUMENT) {
        if (page !== null) leaving.delete(page);
        return;
      }
      if (message.type() !== 'error') return;
      record(page, {
        kind: 'console',
        text: message.text(),
        source: message.location().url,
        page: page?.url() ?? '',
      });
    });
    context.on('weberror', (webError) => {
      const { name, message } = webError.error();
      record(webError.page(), {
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
    expected,
    async ready(context) {
      watch(context);
      await registrations.get(context);
    },
    stop() {
      isWatching = false;
      browser.off('context', watch);
    },
  };
}
