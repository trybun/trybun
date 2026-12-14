import { expect, type Page } from '@playwright/test';

/**
 * Waits until the toasts are gone. They lie above the page and the dialogs (#172) – over the
 * Danger zone of an organization on a desktop, over the actions of a bottom sheet on a phone – and
 * take the click meant for the buttons below; a pointer over them pauses their timers, so it moves
 * away first.
 */
export async function waitForToastsToClose(page: Page): Promise<void> {
  await page.mouse.move(0, 0);
  await expect(page.locator('[data-slot="toast"]')).toHaveCount(0, { timeout: 15_000 });
}

/**
 * Closes every toast with its Close button, as a person does with an Undo toast: it stays until
 * acted on (ADR 0025), so waiting for it never ends. The frontmost toast is closed first, which
 * brings the next one to the front.
 */
export async function closeToasts(page: Page): Promise<void> {
  const toasts = page.locator('[data-slot="toast"]:not([data-ending-style])');
  await expect(async () => {
    const count = await toasts.count();
    if (count > 0) {
      await toasts.first().locator('[data-slot="toast-close"]').click();
    }
    await expect(page.locator('[data-slot="toast"]')).toHaveCount(0, { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
}
