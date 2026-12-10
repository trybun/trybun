import { expect, type Locator } from '@playwright/test';

/**
 * Waits until React has hydrated the element. React keeps its fiber on each DOM node it rendered
 * or hydrated (`__reactFiber$<id>`, set when hydration claims the node): an internal property, a
 * test aid only, never application code. A test that changes the server's HTML before then makes
 * React report a hydration mismatch, and the page fails the test (#730).
 */
export async function waitForHydration(locator: Locator): Promise<void> {
  await expect
    .poll(
      () =>
        locator.evaluate((element) =>
          Object.keys(element).some((key) => key.startsWith('__reactFiber$')),
        ),
      { message: 'hydrated by React' },
    )
    .toBe(true);
}
