import { expect, failedResponse, test } from './test.js';

// The check of the browser errors of e2e/test.ts (#730) on itself: `test.fail()` passes only when
// the test fails.
test.describe('the check of the browser errors', () => {
  test('fails a test on a console error of a page', async ({ page }) => {
    test.fail();
    await page.setContent("<script>console.error('An error the test does not expect');</script>");
  });

  test('fails a test on an uncaught exception of a page', async ({ page }) => {
    test.fail();
    await page.setContent(
      "<script>setTimeout(() => { throw new Error('An exception the test does not expect'); });</script>",
    );
    await page.waitForTimeout(100);
  });

  test('fails a test on an error of a context it opened itself', async ({ browser }) => {
    test.fail();
    const context = await browser.newContext();
    try {
      const page = await context.newPage();
      await page.setContent("<script>console.error('An error in another context');</script>");
    } finally {
      await context.close();
    }
  });

  test('fails a test whose declared error does not come', async ({ page, expectBrowserErrors }) => {
    test.fail();
    expectBrowserErrors(failedResponse(404, '/no-such-page'));
    await page.setContent('<p>page</p>');
  });

  test('passes a test whose declared error comes', async ({ page, expectBrowserErrors }) => {
    expectBrowserErrors(failedResponse(404, '/no-such-page'));
    const response = await page.goto('/no-such-page');
    expect(response?.status()).toBe(404);
  });

  // #768: WebKit cancels the loads of a page once its next document is requested, and the page
  // reports them before it is replaced.
  test('passes a test whose page reports an error while it is being left', async ({
    page,
    browserName,
  }) => {
    // Chromium reports no console message of `pagehide`, so only WebKit can fail this test without
    // the rule of #768.
    test.skip(browserName !== 'webkit', 'Only WebKit reports an error of the page being left');
    await page.goto('/help');
    await page.evaluate(
      "addEventListener('pagehide', () => console.error('An error of the page being left'))",
    );
    await page.goto('/help');
  });

  test('fails a test whose page reports an error before a navigation starts', async ({ page }) => {
    test.fail();
    await page.goto('/help');
    await page.evaluate(
      "addEventListener('beforeunload', () => console.error('An error before the navigation'))",
    );
    await page.goto('/help');
  });

  test('fails a test whose page reports an error after the next document replaced it', async ({
    page,
  }) => {
    test.fail();
    await page.goto('/help');
    await page.goto('/help');
    await page.evaluate("console.error('An error of the new document')");
  });

  test('fails a test on the failed response of the page it navigates to', async ({ page }) => {
    test.fail();
    await page.goto('/help');
    await page.goto('/no-such-page');
  });

  // The request of a popup's first document comes before its page exists (#768, review of #774).
  test('passes a test whose page opens another page', async ({ page }) => {
    await page.goto('/help');
    const [popup] = await Promise.all([
      page.waitForEvent('popup'),
      page.evaluate("void window.open('/help')"),
    ]);
    await popup.waitForLoadState();
  });
});
