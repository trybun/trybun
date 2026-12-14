import { expect, type Page } from '@playwright/test';
import { test } from './test.js';

/**
 * The box of the focused element and of a bar, read in one go, as the page may scroll between two
 * reads.
 */
async function focusedAnd(page: Page, bar: string) {
  return page.evaluate((selector) => {
    const focused = document.activeElement;
    const barElement = document.querySelector(selector);
    return {
      isInMain: focused?.closest('main') !== null,
      focused: focused?.getBoundingClientRect().toJSON() as DOMRect | undefined,
      bar: barElement?.getBoundingClientRect().toJSON() as DOMRect | undefined,
    };
  }, bar);
}

// WCAG 2.2 2.4.11 Focus Not Obscured (Minimum): the sticky header and the fixed bottom navigation
// of phones never cover the element that takes the keyboard focus – the browser scrolls it clear of
// them by the scroll padding of the page (C43; F110 is the failure, #755). A long list of the demo
// dataset makes the page scroll: every ticket, in rows or in cards.
test.describe('focus not obscured by the bars of the shell', () => {
  test('Shift+Tab up a long page keeps each focused element below the sticky header', async ({
    page,
  }) => {
    await page.goto('/tickets?view=custom');
    const tickets = page.locator('main a[href^="/tickets/"]').filter({ visible: true });
    await expect(tickets.first()).toBeVisible();
    const count = await tickets.count();
    expect(count, 'a list longer than the window').toBeGreaterThan(10);
    await tickets.last().focus();

    let checked = 0;
    for (let press = 0; press < count * 3 && checked < count; press += 1) {
      await page.keyboard.press('Shift+Tab');
      const { isInMain, focused, bar } = await focusedAnd(page, '[data-slot="app-header"]');
      if (!isInMain || focused === undefined || bar === undefined) {
        continue;
      }
      expect(focused.top, 'the focused element starts below the header').toBeGreaterThanOrEqual(
        bar.bottom - 0.5,
      );
      checked += 1;
    }
    expect(checked, 'focused elements in the page checked').toBeGreaterThan(10);
  });

  test('Tab down a long page keeps each focused element above the bottom navigation of phones', async ({
    page,
  }) => {
    test.skip(test.info().project.name !== 'phone', 'the bottom navigation is on phones only');
    await page.goto('/tickets?view=custom');
    const tickets = page.locator('main a[href^="/tickets/"]').filter({ visible: true });
    await expect(tickets.first()).toBeVisible();
    const count = await tickets.count();
    expect(count, 'a list longer than the window').toBeGreaterThan(10);
    await tickets.first().focus();

    let checked = 0;
    for (let press = 0; press < count * 3 && checked < count; press += 1) {
      await page.keyboard.press('Tab');
      const { isInMain, focused, bar } = await focusedAnd(page, '[data-slot="bottom-navigation"]');
      if (!isInMain || focused === undefined || bar === undefined) {
        continue;
      }
      expect(
        focused.bottom,
        'the focused element ends above the bottom navigation',
      ).toBeLessThanOrEqual(bar.top + 0.5);
      checked += 1;
    }
    expect(checked, 'focused elements in the page checked').toBeGreaterThan(10);
  });
});
