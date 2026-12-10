# 0012 – Component tests of the web application in jsdom

- Status: accepted
- Date: 2026-10-29; amended 2026-12-09 and 2026-12-10 ([#730](https://github.com/trybun/trybun/issues/730))
- Deciders: the maintainer (`@dtk7c2`)
- Specification: [§2.14](../spec/02-agent-rules.md), [§18.7](../spec/18-code-patterns.md)
- Pull request: [#160](https://github.com/trybun/trybun/pull/160) (S1-03)

## Context and problem statement

The unit tests of `apps/web` render the server HTML of components (`renderToStaticMarkup`, `prerender`) and call pure functions; what a person does with a client component – opening a dialog, submitting a form, confirming an action – is tested only by the Playwright E2E tests ([§18.7](../spec/18-code-patterns.md)), which do not count toward the coverage thresholds of [§2.14](../spec/02-agent-rules.md). Interactive features add click and submit handlers that no counted test reaches: `main` held the web threshold of 70 % lines only just, and S1-03 (#160, invitations and the Accounts page) fell to 63 %, with about 50 lines of handlers left after every render state and pure decision was covered.

How are the handlers of client components tested?

## Decision drivers

- Rule 1: the established way to test React components – rendering them in a DOM and acting as a user through roles and labels.
- The coverage thresholds of [§2.14](../spec/02-agent-rules.md) stay as they are, and count what the tests exercise.
- Fast feedback in `pnpm test`, without the stack of the E2E tests.
- Rule 12: one way, used by every feature.

## Considered options

1. **jsdom with Testing Library** (`@testing-library/react`, `@testing-library/user-event`) in the Vitest project of `apps/web`, opted into per file.
2. **Vitest browser mode** with Playwright's Chromium, as the story tests of `@trybun/ui` run.
3. **Only pure functions**: move every decision of a handler into a function with a unit test, and leave the wiring to E2E.
4. **Lower the web threshold** of [§2.14](../spec/02-agent-rules.md).

## Decision outcome

**Option 1.** A component test of the web application is a `*.spec.tsx` file next to the component that starts with `// @vitest-environment jsdom`, renders the component with `renderInApp()` of `apps/web/test/dom/render.tsx` (the messages and a query client) and acts through `@testing-library/user-event`, locating elements by role, label or text as the E2E tests do. The browser API client is replaced by `createFakeApiClient()` of `apps/web/test/dom/fake-api-client.ts`, which answers `METHOD /path` from a route table and records the calls – the API is the external boundary of the web application, as the server API client is replaced in the tests of layouts and pages. Server-HTML tests stay for Server Components and render states; E2E tests stay for whole flows, layouts on the three devices and accessibility (axe).

### Consequences

- Good: handlers, form validation and the error mapping of client components are tested in `pnpm test` and count toward the thresholds.
- Good: one Vitest run; files that do not opt in keep the Node environment.
- Bad: jsdom has no layout – sizes, touch targets, focus traps of Base UI that measure elements and the viewports remain E2E checks.
- Bad: four development dependencies of `apps/web` (`jsdom`, `@testing-library/react`, `@testing-library/dom`, `@testing-library/user-event`).

## Pros and cons of the other options

- **Vitest browser mode**: a real browser, so layout is testable too, but every web test file would start Chromium, and server-only modules of the same project would need a second Vitest project; slower for the many small component tests.
- **Only pure functions**: no dependency, but the wiring of handlers to the decisions stays untested, and it did not reach the threshold for S1-03.
- **Lower the threshold**: no work, but it hides untested code instead of testing it.

## Amendments

Decided by the maintainer on 2026-12-09 in [#730](https://github.com/trybun/trybun/issues/730) (comments 7568147531, 7568179963), after a missing message of #729 was visible only in the E2E server log and the component tests wrote about 46 000 lines to stderr without failing:

1. **Messages that fail the test.** `renderInApp()` and every spec that renders its own provider use `TestIntlProvider` of `apps/web/test/dom/intl.tsx`: the messages of the web application (`getWebMessages`, without the server namespaces), the time zone of the tests and an `onError` that throws, so a missing message, a missing argument or a formatting error fails the test instead of rendering the key. A spec of a page that renders a route's subset keeps it and throws through `throwIntlError`. Component tests do not render with the messages of the route: the import-graph check of [ADR 0010](0010-client-message-namespaces.md) decides the namespaces of every route.
2. **No unexpected output to the console.** The set-up file `packages/ui/test/setup/fail-on-console.ts`, used by the unit and component tests of `packages/ui` and `apps/web`, fails a test that writes to `console.error` or `console.warn` it did not expect, after the test (`onTestFinished`), and a file whose output comes outside its tests (`afterAll`). Under jsdom it counts the errors jsdom reports to its virtual console too (`jsdomError`, such as "Not implemented: navigation"), which do not pass through `console`. A test that expects an error replaces the method with `vi.spyOn(console, 'error')`, asserts the call and restores the method; a test that leaves it replaced fails, as the check would no longer see the output of the next tests. Its allowlist holds one reviewed entry, the `<search>` element that jsdom does not know. The check has its own tests, including a Vitest run on a fixture for the output outside the tests.
3. **Navigation to another document.** jsdom does not implement it, and `window.location` cannot be replaced in a test (jsdom/jsdom#3492). The application loads a new document only through `pageNavigation` of `apps/web/src/lib/browser/page-navigation.ts` (the lint block `trybun/next-page-navigation` reports a call of `location.assign`, `replace` or `reload` and an assigned address elsewhere); a spec mocks the module and asserts where the page goes.
4. **Known gaps**: a throw of `onError` inside an error boundary or an event handler does not fail the test by itself; the console check catches it, as React logs the caught error. Output after the `afterAll` hooks of a file – a timer or a promise still running when the file ends – is not checked. The story tests of `packages/ui` are covered by item 5.

The review of the first pull request (#731) completed items 2–4 on 2026-12-10 (maintainer decisions in comment 7579711562): the errors of jsdom, a method left replaced, the navigation module with its lint rule, and the story tests.

5. **Story tests of `packages/ui`** (maintainer decisions of 2026-12-10 in [#730](https://github.com/trybun/trybun/issues/730), comment 7593206948). They wrote 1326 next-intl `INVALID_KEY` errors per run – one per story, from the dotted Keycloak keys of the whole catalogue – and 7 `ResizeObserver` loop errors of the toast stories, without failing.
   - The decorator of `.storybook/preview.tsx` passes only the `ui` namespace, the one the components of `@trybun/ui` read, and an `onError` that throws, so a component that reads another namespace or a broken message fails its story.
   - Every story-test project uses the same set-up file `fail-on-console.ts`, through `inChromium()` of `packages/ui/test/in-chromium.ts`. The check's own test runs Vitest in Chromium with that set-up on a fixture and asserts that exactly the tests that write to the console fail, with the check's message. It formats the output with `format` of `@vitest/utils/display`, the formatter Vitest uses for the console of the browser, as `node:util` does not load there.
   - In Chromium, Vitest reports an error event of the page without an error object – such as a `ResizeObserver` loop – through `console.error`, so the check counts it. The toast loop was a bug of `ToastContent` (`h-full` on the element Base UI measures) and was fixed, not allowed.
   - `@storybook/addon-vitest` has no option of its own (the `--failOnConsole` of the older test runner checks `console.error` only); Vitest browser-mode projects use a set-up file (react-data-grid, Primer React). Rejected: hooks of the Storybook preview (they miss output after `afterEach` and between stories), vitest-fail-on-console, `onConsoleLog`, an allowlist entry for the loop.
   - **Known gaps**: an uncaught error or an unhandled rejection of the page fails the run, but Vitest blames the file, not the story (a `window` `error` listener of our own would change how Vitest reports every uncaught error). While any listener of the page's `error` or `unhandledrejection` event exists – ours or a library's – Vitest reports such errors through `console.error` instead, which the check then blames on the story; this behaviour of `error-catcher.js` of `@vitest/browser` is not documented. Output that arrives after a story ends is blamed on the next story. A story that expects an error restores its console spy within its own test: Storybook restores spies only in the loader of the next story, after the check has run.
