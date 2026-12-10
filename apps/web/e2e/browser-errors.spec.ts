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
});
