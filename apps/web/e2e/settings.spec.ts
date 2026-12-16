import { type Browser, devices, expect } from '@playwright/test';
import { test } from './test.js';
import { seriousViolations } from './accessibility.js';
import { AppShellPage } from './pages/app-shell.page.js';
import { SettingsPage } from './pages/settings.page.js';
import { SignInPage } from './pages/sign-in.page.js';
import { expectTouchTarget, minimumTargetSize } from './touch-targets.js';

/** A new device of the developer: a fresh browser that signs in, in English. */
async function newDevice(browser: Browser) {
  const context = await browser.newContext({
    ...devices['Desktop Chrome'],
    locale: 'en-US',
    storageState: { cookies: [], origins: [] },
  });
  const page = await context.newPage();
  await page.goto('/settings');
  await new SignInPage(page).signIn('developer@example.com');
  return { context, page, settings: new SettingsPage(page) };
}

test.describe('account settings', () => {
  test('are reached from the account menu', async ({ page }) => {
    const shell = new AppShellPage(page);
    await page.goto('/');

    const menu = await shell.openAccountMenu();
    await menu.getByRole('menuitem', { name: 'Account settings' }).click();

    await expect(page).toHaveURL('/settings');
    await expect(new SettingsPage(page).heading('Account settings')).toBeVisible();
  });

  test('pass axe, fit the viewport and have touch targets', async ({ page }, testInfo) => {
    const settings = new SettingsPage(page);
    const shell = new AppShellPage(page);
    await settings.goto();
    await expect(settings.heading('Account settings')).toBeVisible();

    expect(await seriousViolations(page)).toEqual([]);
    expect(await shell.horizontalOverflow()).toBe(0);
    await expectTouchTarget(settings.language, minimumTargetSize(testInfo));
    await expectTouchTarget(settings.timeZone, minimumTargetSize(testInfo));
    await expectTouchTarget(settings.save, minimumTargetSize(testInfo));

    await settings.timeZone.fill('Warsaw');
    await expect(page.getByRole('option', { name: 'Europe/Warsaw' })).toBeVisible();
    await expectTouchTarget(
      page.getByRole('option', { name: 'Europe/Warsaw' }),
      minimumTargetSize(testInfo),
    );
  });
});

// A refresh of the tree – `router.refresh()`, the actions that save the language or the time zone –
// renders the root layout in a new request with a new nonce; the style elements of Base UI keep the
// nonce of the document's policy, so the browser applies them (#730).
test('keep the style elements of Base UI allowed after a refresh of the page', async ({ page }) => {
  const settings = new SettingsPage(page);
  await settings.goto();
  await expect(settings.heading('Account settings')).toBeVisible();
  await page.waitForFunction(() => (window as WindowWithRouter).next?.router !== undefined);

  const refreshed = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/settings' &&
      response.request().headers()['rsc'] === '1',
  );
  await page.evaluate(() => (window as WindowWithRouter).next?.router?.refresh());
  await refreshed;
  // A combobox opens a list that renders the scrollbar style of Base UI.
  await page.getByRole('combobox').first().click();
  await expect(page.getByRole('listbox')).toBeVisible();
});

/** The router of Next.js in the browser, a test aid (`e2e/client-navigation.ts`). */
interface WindowWithRouter {
  next?: { router?: { refresh(): void } };
}

test.describe('account settings on a device in another time zone', () => {
  // A long IANA name in the label of "Use this device's time zone".
  test.use({ timezoneId: 'America/North_Dakota/New_Salem' });

  test('wrap the label of the device time zone inside its button', async ({ page }, testInfo) => {
    const settings = new SettingsPage(page);
    await settings.goto();
    const device = page.getByRole('button', {
      name: "Use this device's time zone (America/North_Dakota/New_Salem)",
    });
    await expect(device).toBeVisible();

    // The text stays inside the button (#166 QA: it overflowed both sides at 360 px).
    expect(await device.evaluate((button) => button.scrollWidth <= button.clientWidth)).toBe(true);
    expect(await new AppShellPage(page).horizontalOverflow()).toBe(0);
    await expectTouchTarget(device, minimumTargetSize(testInfo));
  });
});

test.describe('the language of the account', () => {
  // One account on several devices: on one device project only.

  test('renders at once after saving and follows the person to another device', async ({
    browser,
  }) => {
    test.skip(test.info().project.name !== 'desktop', 'The test opens the devices itself.');
    // Three sign-ins with one-time codes, which may wait for the next 30-second window.
    test.slow();
    // The demo account speaks Polish (demo dataset): the sign-in applies it.
    const first = await newDevice(browser);
    await expect(first.settings.heading('Ustawienia konta')).toBeVisible();

    await first.settings.chooseLanguage('English');
    await first.settings.chooseTimeZone('America/New_York');
    await first.settings.save.click();
    await expect(first.settings.heading('Account settings')).toBeVisible();
    // "Saved" at Save follows the new language too (#161, ADR 0027), with no toast.
    await expect(first.page.locator('[data-slot="saved-message"]')).toHaveText('Saved');
    await expect(first.page.locator('[data-slot="toast"]')).toHaveCount(0);

    try {
      const second = await newDevice(browser);
      await expect(second.settings.heading('Account settings')).toBeVisible();
      await expect(second.settings.timeZone).toHaveValue('America/New_York');
      await second.context.close();
    } finally {
      // The demo dataset again: Polish, Warsaw.
      await first.settings.chooseLanguage('Polski');
      await first.settings.chooseTimeZone('Europe/Warsaw');
      await first.settings.save.click();
      await expect(first.settings.heading('Ustawienia konta')).toBeVisible();
      await first.context.close();
    }
  });
});
