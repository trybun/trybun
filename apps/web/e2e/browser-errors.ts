// The rules of the browser-error check of the E2E tests (#730, ADR 0017), without Playwright's
// runtime, so `browser-errors.unit.spec.ts` tests them in Vitest; `test.ts` applies them.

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

export type BrowserName = 'chromium' | 'webkit' | 'firefox';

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
  browser: BrowserName;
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

/** Whether the path of `address` is `path` or matches it; an address that is no URL never is. */
export function isAt(address: string, path: string | RegExp): boolean {
  if (!URL.canParse(address)) return false;
  const { pathname } = new URL(address);
  return typeof path === 'string' ? pathname === path : path.test(pathname);
}

/** Whether `error` is the error `declared` describes. */
export function isDeclared(error: BrowserError, declared: ExpectedBrowserError): boolean {
  return declared.message.test(error.text) && isAt(error.source || error.page, declared.path);
}

/** Whether the shared allowlist allows `error` in `browser` for the application at `origin`. */
export function isAllowed(error: BrowserError, browser: BrowserName, origin: URL): boolean {
  return ALLOWED.some(
    (entry) => entry.browser === browser && entry.message(origin).test(error.text),
  );
}

/**
 * The errors that fail a test: those neither declared nor allowed, and – for a test that has
 * passed so far – the declared ones that did not come.
 */
export function failuresOf(
  errors: readonly BrowserError[],
  expected: readonly ExpectedBrowserError[],
  { browser, origin, hasPassed }: { browser: BrowserName; origin: URL; hasPassed: boolean },
): { unexpected: BrowserError[]; undelivered: ExpectedBrowserError[] } {
  return {
    unexpected: errors.filter(
      (error) =>
        !expected.some((declared) => isDeclared(error, declared)) &&
        !isAllowed(error, browser, origin),
    ),
    // A test that failed or was skipped may have stopped before the error it declared.
    undelivered: hasPassed
      ? expected.filter((declared) => !errors.some((error) => isDeclared(error, declared)))
      : [],
  };
}
