// Set-up file of the unit and component tests of `packages/ui` and `apps/web` and of the story
// tests of `packages/ui` (#730): a test fails on output to `console.error` or `console.warn` it did
// not expect, as in React, MUI, GitLab and Mattermost. Such output is a bug the test shows: a missing
// message, a prop React does not know, an update outside `act()`, a component used against its
// contract. It runs in Node.js, under jsdom and in Chromium (Vitest's browser mode), so it imports
// nothing only Node.js has.
//
// The check runs after the test (`onTestFinished`), not inside `console.error`: an error thrown
// there could be caught by the code under test. Output outside a test – in a `describe` body, a
// hook of the file or after a test has ended – fails the file in `afterAll`. The output is still
// printed, so the failure shows where it comes from. Under jsdom, the errors jsdom reports itself
// count too ("Not implemented: navigation…"): they go to its virtual console, not to `console`. In
// Chromium, Vitest reports an error event of the page that carries no error – a `ResizeObserver`
// loop – through `console.error`, so it counts too; an uncaught error fails the run, blamed on the
// file rather than the story.
//
// A test that expects an error replaces the method itself, asserts the call, which also fails when
// the error does not come, and restores the method; a test that leaves it replaced fails, as the
// check would no longer see the output of the next tests:
//
//   const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
//   …
//   expect(error).toHaveBeenCalledWith(expect.stringContaining('…'));
//   error.mockRestore();
import { format } from '@vitest/utils/display';
import { afterAll, beforeEach, onTestFinished } from 'vitest';

const METHODS = ['error', 'warn'] as const;

/**
 * Output that is not a bug of the code under test, each with its reason. An entry names the one
 * message it allows; a new one is reviewed like code. It matches the text `format` of
 * `@vitest/utils/display` makes of the arguments, which differs from `node:util` only when the
 * first argument is not a string: the strings after it are quoted, and an error reads `[Error: …]`.
 */
const ALLOWED: readonly { message: RegExp; reason: string }[] = [
  {
    // `HelpSearch` renders the `search` landmark element of HTML, which browsers support; jsdom
    // creates an `HTMLUnknownElement` for it, and React reports the tag as unknown.
    message: /^The tag <search> is unrecognized in this browser\./,
    reason: 'jsdom does not know the <search> element of HTML',
  },
];

/** The output of the running test, or `null` between tests. */
let current: string[] | null = null;
/** The output outside a test of this file. */
const outside: string[] = [];

/** Records output that its allowlist does not name, against the running test or the file. */
function record(source: string, text: string): void {
  if (!ALLOWED.some(({ message }) => message.test(text))) {
    (current ?? outside).push(`${source}: ${text.split('\n')[0]}`);
  }
}

/** The methods of the check, which a test must leave in place. */
const watching = new Map<(typeof METHODS)[number], (...args: unknown[]) => void>();
for (const method of METHODS) {
  const original = console[method].bind(console);
  const watch = (...args: unknown[]) => {
    record(`console.${method}`, format(args));
    original(...args);
  };
  watching.set(method, watch);
  console[method] = watch;
}

/** The JSDOM instance of the test environment (`vitest/jsdom`), absent in the other environments. */
const { jsdom } = globalThis as {
  jsdom?: { virtualConsole: { on(event: 'jsdomError', listener: (error: Error) => void): void } };
};
jsdom?.virtualConsole.on('jsdomError', (error) => record('jsdom', error.message));

/** The methods a test left replaced, which are put back so the next tests are checked. */
function replacedMethods(): string[] {
  const replaced: string[] = [];
  for (const [method, watch] of watching) {
    if (console[method] !== watch) {
      replaced.push(`console.${method}`);
      console[method] = watch;
    }
  }
  return replaced;
}

/** The message of a failure: what was written, and how a test declares an error it expects. */
function unexpected(calls: string[], where: string): Error {
  return new Error(
    [
      `Unexpected output to the console ${where} (${calls.length}):`,
      ...calls.map((call) => `  ${call}`),
      'Fix its cause; a test that expects it spies on the method and asserts the call.',
    ].join('\n'),
  );
}

beforeEach(() => {
  const calls: string[] = [];
  current = calls;
  onTestFinished(() => {
    current = null;
    const replaced = replacedMethods();
    if (replaced.length > 0) {
      throw new Error(
        `The test left ${replaced.join(' and ')} replaced, which hides the output of the next ` +
          'tests from the console check: restore its spy (`mockRestore()`).',
      );
    }
    if (calls.length > 0) {
      throw unexpected(calls, 'in this test');
    }
  });
});

afterAll(() => {
  if (outside.length > 0) {
    throw unexpected(outside, 'outside the tests of this file');
  }
});
