import { type Browser, type BrowserContext, test as base } from '@playwright/test';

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
 * An error a test provokes on purpose, declared in the test: its message and the path of the
 * resource (or, without one, the page) it comes from – a path, or a pattern of paths.
 */
export interface ExpectedBrowserError {
  message: RegExp;
  path: string | RegExp;
}

/** The response with `status` the browser reports for the resource at `path`, e.g. a 404 page. */
export function failedResponse(status: number, path: string | RegExp): ExpectedBrowserError {
  return {
    message: new RegExp(
      `^Failed to load resource: the server responded with a status of ${status} `,
    ),
    path,
  };
}

/**
 * The errors no test can declare, each with its reason and its issue; a new entry is reviewed like
 * code. Only an error that comes and goes with the timing of the run belongs here: one a test
 * provokes is declared in that test.
 */
const ALLOWED: readonly {
  /** The browser the entry is for. */
  browser: 'chromium' | 'webkit' | 'firefox';
  /** The message, given the origin of the application. */
  message: (origin: URL) => RegExp;
  reason: string;
  issue: number;
}[] = [
  {
    browser: 'webkit',
    // Playwright splits WebKit's message at its first colon, so the address reads `http: //…`.
    message: (origin) =>
      new RegExp(
        `^Fetch API cannot load ${origin.protocol}\\s*/+${escape(origin.host)}/\\S* due to access control checks\\.$`,
      ),
    reason:
      'WebKit rejects the fetches of the application that a navigation of the test cancels (Next.js prefetches, reads), and the page reports them',
    issue: 734,
  },
];

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Whether the path of `address` is `path` or matches it. */
function isAt(address: string, path: string | RegExp): boolean {
  if (address === '') return false;
  const { pathname } = new URL(address);
  return typeof path === 'string' ? pathname === path : path.test(pathname);
}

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
      const origin = new URL(testInfo.project.use.baseURL ?? 'http://localhost:3000');
      const browserName = browser.browserType().name();
      const matches = (error: BrowserError, declared: ExpectedBrowserError) =>
        declared.message.test(error.text) && isAt(error.source || error.page, declared.path);
      const unexpected = errors.list.filter(
        (error) =>
          !expected.some((declared) => matches(error, declared)) &&
          !ALLOWED.some(
            (entry) => entry.browser === browserName && entry.message(origin).test(error.text),
          ),
      );
      const undelivered = expected.filter(
        (declared) => !errors.list.some((error) => matches(error, declared)),
      );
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
