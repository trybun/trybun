import { expect } from '@playwright/test';
import { failedResponse, test } from './test.js';
import { seriousViolations } from './accessibility.js';
import { AdministrationPage } from './pages/administration.page.js';
import { AppShellPage } from './pages/app-shell.page.js';
import { ADMIN_STORAGE_STATE } from './storage-state.js';

test.describe('Administrator panel', () => {
  test.use({ storageState: ADMIN_STORAGE_STATE });

  test('shows the getting-started checklist with links to its help pages', async ({ page }) => {
    const panel = new AdministrationPage(page);
    await panel.goto();

    await expect(panel.heading).toHaveText('Administration');
    await expect(panel.checklistItems).toHaveCount(6);
    await expect(panel.checklistItems.first()).toContainText('Create a project');
    await expect(panel.checklistItems.nth(1)).toContainText('Configure GitHub sign-in');
    // The demo dataset has team accounts besides the Administrator, so the team is invited.
    await expect(panel.checklistItems.nth(2)).toContainText('Invite the team');
    await expect(panel.checklistItems.nth(2)).toContainText('Done');
    // The demo dataset has an organization, so the optional item is done.
    await expect(panel.checklistItems.nth(3)).toContainText('Create an organization');
    await expect(panel.checklistItems.nth(3)).toContainText('Done');
    await expect(panel.checklistItems.nth(5)).toContainText('Configure backup storage');
    await panel.checklistItems.nth(5).getByRole('link', { name: 'How to do it' }).click();
    await expect(page).toHaveURL('/help/administrator/how-to/configure-backup-storage');
  });

  test('the About page shows the version that /health reports', async ({ page, request }) => {
    const health = (await (await request.get('http://localhost:3001/health')).json()) as {
      version: string;
    };
    const panel = new AdministrationPage(page);
    await panel.goto();

    await panel.sections.getByRole('link', { name: 'About' }).click();

    await expect(page).toHaveURL('/admin/about');
    await expect(panel.installedVersion).toHaveText(health.version);
  });

  test('is reached from the navigation of every device', async ({ page }) => {
    const shell = new AppShellPage(page);
    await shell.goto();
    const sideLink = shell.navigation.getByRole('link', { name: 'Administration' });

    if (await sideLink.isVisible()) {
      await sideLink.click();
    } else {
      // Phones: the bottom navigation keeps its slots, the account menu leads to the panel.
      const menu = await shell.openAccountMenu();
      await menu.getByRole('menuitem', { name: 'Administration' }).click();
    }

    await expect(page).toHaveURL('/admin');
  });

  // Forced colours (Windows High Contrast) remove the focus ring, a box shadow: the outline is
  // the indicator then. It is on the focused item only and inside it, as the bar that scrolls
  // sideways cuts off anything drawn around an item (§13.4, #610).
  test('shows the keyboard focus of a section and of a tab in forced colours', async ({ page }) => {
    test.skip(
      test.info().project.name !== 'desktop',
      'Forced colours are emulated in Chromium; the check does not depend on the device.',
    );
    await page.emulateMedia({ forcedColors: 'active' });
    const outlineOf = (locator: ReturnType<typeof page.locator>) =>
      locator.evaluate((element) => {
        const style = getComputedStyle(element);
        const box = element.getBoundingClientRect();
        // The outline box: the border box moved out by the offset and the width of the outline.
        const reach = parseFloat(style.outlineOffset) + parseFloat(style.outlineWidth);
        const scroller = element.closest('nav, [role="tablist"]')!.getBoundingClientRect();
        return {
          style: style.outlineStyle,
          width: style.outlineWidth,
          isInsideBar:
            box.left - reach >= scroller.left &&
            box.right + reach <= scroller.right &&
            box.top - reach >= scroller.top &&
            box.bottom + reach <= scroller.bottom,
        };
      });

    await page.goto('/admin');
    const sections = page
      .getByRole('navigation', { name: 'Sections of the Administrator panel' })
      .getByRole('link');
    await sections.nth(0).focus();
    await page.keyboard.press('Tab');
    await expect(sections.nth(1)).toBeFocused();
    expect(await outlineOf(sections.nth(1))).toEqual({
      style: 'solid',
      width: '2px',
      isInsideBar: true,
    });
    // The other sections have none: the focused one is told apart.
    expect((await outlineOf(sections.nth(0))).style).toBe('none');
    expect((await outlineOf(sections.nth(2))).style).toBe('none');

    await page.goto('/projects');
    const tabs = page.getByRole('tab');
    await tabs.nth(0).focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    await expect(tabs.nth(0)).toBeFocused();
    expect(await outlineOf(tabs.nth(0))).toEqual({
      style: 'solid',
      width: '2px',
      isInsideBar: true,
    });
    expect((await outlineOf(tabs.nth(1))).style).toBe('none');
  });

  test('passes axe and fits the viewport', async ({ page }) => {
    const panel = new AdministrationPage(page);
    const shell = new AppShellPage(page);
    for (const path of ['/admin', '/admin/about'] as const) {
      await panel.goto(path);
      await expect(panel.heading).toBeVisible();

      expect(await seriousViolations(page)).toEqual([]);
      expect(await shell.horizontalOverflow()).toBe(0);
    }
  });
});

test.describe('Administrator panel for a team member', () => {
  test('is not found and not offered', async ({ page, expectBrowserErrors }) => {
    expectBrowserErrors(failedResponse(404, '/admin'));
    const shell = new AppShellPage(page);
    await shell.goto();
    await expect(shell.heading).toBeVisible();
    await expect(shell.navigation.getByRole('link', { name: 'Administration' })).toHaveCount(0);

    const response = await page.goto('/admin');

    expect(response?.status()).toBe(404);
  });
});
