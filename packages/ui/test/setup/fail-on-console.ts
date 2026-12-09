/* eslint-disable no-console -- the check replaces the methods of the console it watches (#730) */
// Set-up file of the unit and component tests of `packages/ui` and `apps/web` (#730): a test fails
// on output to `console.error` or `console.warn` it did not expect, as in React, MUI, GitLab and
// Mattermost. Such output is a bug the test shows: a missing message, a prop React does not know, an
// update outside `act()`, a component used against its contract.
//
// The check runs after the test (`onTestFinished`), not inside `console.error`: an error thrown
// there could be caught by the code under test. Output outside a test – in a `describe` body, a
// hook of the file or after a test has ended – fails the file in `afterAll`. The output is still
// printed, so the failure shows where it comes from.
//
// A test that expects an error replaces the method itself and asserts the call, which also fails
// when the error does not come:
//
//   const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
//   …
//   expect(error).toHaveBeenCalledWith(expect.stringContaining('…'));
import { format } from 'node:util';
import { afterAll, beforeEach, onTestFinished } from 'vitest';

const METHODS = ['error', 'warn'] as const;

/**
 * Output that is not a bug of the code under test, each with its reason. An entry names the one
 * message it allows; a new one is reviewed like code.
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

for (const method of METHODS) {
  const original = console[method].bind(console);
  console[method] = (...args: unknown[]) => {
    const text = format(...args);
    if (!ALLOWED.some(({ message }) => message.test(text))) {
      (current ?? outside).push(`console.${method}: ${text.split('\n')[0]}`);
    }
    original(...args);
  };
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
