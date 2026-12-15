# 0017 – Browser errors and message errors fail the E2E tests

- Status: accepted
- Date: 2026-12-10; amended 2026-12-15 ([#768](https://github.com/trybun/trybun/issues/768))
- Deciders: the maintainer (`@dtk7c2`), who accepted the recommendations of [#730](https://github.com/trybun/trybun/issues/730) (research comment 7568147531, decisions 7568179963) and the decisions on the collected errors (comment 7583323784 of [#733](https://github.com/trybun/trybun/pull/733)) on 2026-12-09 and 2026-12-10, and accepted this record after the QA of #733 on 2026-12-10
- Specification: [§18.7](../spec/18-code-patterns.md#187-tests), [§15.3](../spec/15-deployment.md) (`TRYBUN_STRICT_MESSAGES`)
- Pull request: [#733](https://github.com/trybun/trybun/pull/733); the component tests: [ADR 0012](0012-web-component-tests.md), amendments

## Context and problem statement

A missing message of #729 rendered its key in the browser and logged `MISSING_MESSAGE` in the web server's output, and every E2E test still passed: Playwright does not fail a test on a console error or an uncaught exception of the page, and next-intl only logs an error of a message. How do the E2E tests fail on an error the browser or the rendering reports, without failing on the errors a test provokes on purpose?

## Decision drivers

- Rule 1: the practice of established projects.
- An error a test provokes (a not-found page, a refusal of the API) is part of what it checks, so it is declared, not hidden.
- An installation never breaks on an error of a message: it logs it and renders the key, as next-intl does by default.

## Considered options

1. **A shared auto fixture that fails at teardown**, the way Open MCT, KittyCAD (an allowlist of 26 entries), Lucca and the Next.js test helper do it; Gutenberg forwards the messages with a reasoned ignore list. Playwright declined a built-in option twice (#27277, #40880) and points to fixtures.
2. **Listeners in each spec** (`page.on('console')`).
3. **A reporter that reads the web server's output.**
4. **Nothing** (the state before this decision).

For the server: an `onError` of next-intl that throws, switched on for the tests only – as Rails raises on a missing translation in tests and Angular can fail the build on one – or a reporter of the server's output (option 3).

## Decision outcome

Option 1, and an `onError` that throws behind a switch:

- **`apps/web/e2e/test.ts`** extends the test of Playwright with an auto fixture. It records the console errors and the uncaught exceptions (`weberror`) of every browser context the test uses – the context of `page` and every one opened with `browser.newContext`, through Browser's `context` event – attaches them to the test, and fails the test at its teardown on any error it did not expect.
- **A test declares the errors it provokes** with `expectBrowserErrors(failedResponse(404, '/no-such-page'))`: a message pattern and the path of the resource or the page. A declared error that does not come fails the test too, so a declaration never outlives its cause.
- **The shared allowlist** holds only errors that come and go with the timing of the run, each with its reason and an issue: one entry, WebKit's report of the fetches a navigation of the test cancels ([#734](https://github.com/trybun/trybun/issues/734)), for the application's own origin only.
- **Every spec imports `test` from `./test.js`**; the lint block `trybun/next-e2e-test` reports an import of `test` from `@playwright/test` anywhere else in `e2e/`.
- **The rules of the check** (the allowlist, the paths of declared errors) live in `e2e/browser-errors.ts`, without Playwright's runtime, and `browser-errors.unit.spec.ts` tests them; a declared error that did not come fails only a test whose body has passed.
- **`e2e/browser-errors.spec.ts`** proves with `test.fail()` that a console error, an uncaught exception, an error of a context the test opened and an undelivered declared error each fail a test, and that a delivered declared error passes.
- **The server:** `apps/web/src/lib/i18n/request.ts` gives next-intl an `onError` that throws when `TRYBUN_STRICT_MESSAGES=true` (Playwright's `next start`, the test environment; loopback addresses only) and under `next dev`. An installation keeps next-intl's default. A message error in a client component reaches the browser console and fails the test through the fixture.

The collecting run before this decision found, besides the declared errors, a product bug (the CSP blocked Base UI's style element, which had no nonce: the root layout now passes it through the `CSPProvider` of `@trybun/ui`, which keeps the nonce of the document when a refresh renders the layout with a new one), a loop of the table's `ResizeObserver`, and a test that changed the server's HTML before the hydration; all three were fixed.

### Consequences

- An error of the browser or of a message fails the test that shows it, with the errors in its report.
- An error that comes after the test body – while the contexts close – is checked too; a context of another browser (the Lighthouse test launches its own Chromium) is not.
- A new allowlist entry is reviewed like code and needs an issue; an error a test provokes belongs in that test.

## Pros and cons of the other options

- **2: listeners in each spec.** Bad, because every spec repeats them and a new spec forgets them.
- **3: a reporter of the server's output.** Good, because it needs no change of the application. Bad, because it blames the run rather than a test and sees nothing when a local run reuses `pnpm dev`.
- **4: nothing.** Bad, because of the missing message of #729.

## Amendments

1. **Errors of a page that is being left** (maintainer decision of 2026-12-15 in [#768](https://github.com/trybun/trybun/issues/768), comment 7730496483; diagnosis 7730352939).
   - **What failed.** Two portal tests failed in the tablet project (WebKit) now and then: 33 of 40 and 3 of 40 runs locally with six workers. Both leave a page while it is still loading, by `page.goto()` right after a client-side navigation or by `page.reload()`.
   - **What happens.** WebKit cancels the page's loads as soon as the next document is requested, right after `beforeunload`. The RSC fetches reject with `TypeError: Load failed` or `… due to access control checks`, and a chunk reports `ChunkLoadError`.
   - **Why Next.js shows an error page.** Next.js 16.4 ignores a failed RSC fetch only from `pagehide`, which comes 0.5–1.3 s later (vercel/next.js#87681 and #103025, both open). So its built-in global error page renders in the outgoing document. Our CSP refuses that page's `<style>`, which has no nonce. No `requestAnimationFrame` callback ran before `pagehide` in 28 of 28 runs, so no frame of it was rendered.
   - **The rule.** The fixture marks an error that a page reports while it is being left. The window opens with the request of the next document of the page's main frame, which is sent only after `beforeunload` has let the navigation go on. It closes when the new document logs a marker from an init script of the context, or when the navigation request fails. Playwright reports a `204`, a `205` and a download as a failed request (measured in the review of #774).
   - **Exception: the new document's own failed response.** The browser reports it ("Failed to load resource: … status of 500", located at the address of a navigation response of the window) before the new document's first script runs. Such an error is never marked.
   - **What a marked error does.** It is attached to the test, but it fails nothing (`whileLeaving` in `e2e/browser-errors.ts`).
   - **Why a marker, not `framenavigated`.** The marker shares the channel of the errors. Playwright's `framenavigated` does not: in WebKit it came before the old page's `pagehide` error in 3 of 10 runs.
   - **Why a missing marker hides nothing.** A context marks pages only once its init script is in place, and the context of the test waits for it.
   - **Listeners per page.** The fixture listens on each page, not on the context. The request of a popup's first document comes before its page exists, and `request.frame()` then throws.
   - **Proof.** `e2e/browser-errors.spec.ts` checks these cases:
     - an error in `pagehide` passes. This case runs in WebKit only, because Chromium reports no console message of `pagehide`.
     - an error in `beforeunload` (before the request) fails;
     - an error of the new document fails;
     - an undeclared `404` of the page navigated to fails;
     - a popup works.

     With `--repeat-each 10` in the three projects, 280 passed and 20 were skipped. The `404` case and the popup case fail with the fixture before the review. The two portal tests passed 80 of 80, against 57 of 80 without the rule in the same environment.
   - **Rejected options.**
     - Allowing `Load failed` by its text: it is also WebKit's offline error.
     - Patching Next.js: an unreviewed patch of the framework that would need maintaining.
     - Making the tests wait for the page to settle: link prefetches keep starting, and Playwright discourages `networkidle`.
   - **Trigger to revisit.** A Next.js release with vercel/next.js#103253 or another fix of #87681. Then measure whether the rule is still needed.

