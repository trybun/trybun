import { expect, type Page } from '@playwright/test';
import { waitForHydration } from './hydration.js';
import { test } from './test.js';

/** Where the links of the tickets are, in rows or in cards. */
const TICKET_LINKS = 'main a[href^="/tickets/"]';

/**
 * The box of the focused element and of a bar, read in one go, as the page may scroll between two
 * reads.
 */
async function focusedAnd(page: Page, bar: string) {
  return page.evaluate(async (selector) => {
    // After the scroll of the focus has been painted: WebKit applies it after the key event.
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const focused = document.activeElement;
    const barElement = document.querySelector(selector);
    return {
      // An element of the bar itself is not covered by it.
      isInMain: focused?.closest('main') !== null && focused?.closest(selector) === null,
      focused: focused?.getBoundingClientRect().toJSON() as DOMRect | undefined,
      bar: barElement?.getBoundingClientRect().toJSON() as DOMRect | undefined,
    };
  }, bar);
}

/**
 * Presses `key` until `count` focused elements of the page were checked by `check`, against the
 * box of `bar`.
 */
async function walkTheFocus(
  page: Page,
  key: 'Tab' | 'Shift+Tab',
  bar: string,
  count: number,
  check: (focused: DOMRect, bar: DOMRect) => void,
): Promise<number> {
  let checked = 0;
  for (let press = 0; press < count * 4 && checked < count; press += 1) {
    await page.keyboard.press(key);
    const { isInMain, focused, bar: box } = await focusedAnd(page, bar);
    if (isInMain && focused !== undefined && box !== undefined) {
      check(focused, box);
      checked += 1;
    }
  }
  return checked;
}

/** Opens the full list of tickets, long enough to scroll on every device, and counts its links. */
async function openLongList(page: Page): Promise<number> {
  await page.goto('/tickets?view=custom');
  const tickets = page.locator(TICKET_LINKS).filter({ visible: true });
  await expect(tickets.first()).toBeVisible();
  // Hydrated, so React renders no row anew under the focus the test moves.
  await waitForHydration(tickets.last());
  const count = await tickets.count();
  expect(count, 'a list longer than the window').toBeGreaterThan(10);
  return count;
}

// WCAG 2.2 2.4.11 Focus Not Obscured (Minimum): the bars of the shell that stay on screen never
// cover the element that takes the keyboard focus – the browser scrolls it clear of them by the
// scroll padding of the page (C43; F110 is the failure, #755). A long list of the demo dataset
// makes the page scroll: every ticket, in rows or in cards.
test.describe('focus not obscured by the bars of the shell', () => {
  test('Shift+Tab up a long page keeps each focused element below the sticky header', async ({
    page,
  }) => {
    const count = await openLongList(page);
    // The case of F110: the element before the focus lies under the header, where the browser,
    // without the padding, finds it in the viewport and does not scroll.
    await page.evaluate((selector) => {
      const links = [...document.querySelectorAll<HTMLElement>(selector)].filter(
        (link) => link.getClientRects().length > 0,
      );
      const under = links[8];
      window.scrollTo(0, (under?.getBoundingClientRect().top ?? 0) + window.scrollY - 20);
      links[9]?.focus({ preventScroll: true });
    }, TICKET_LINKS);

    const checked = await walkTheFocus(
      page,
      'Shift+Tab',
      '[data-slot="app-header"]',
      count,
      (focused, header) => {
        expect(focused.top, 'the focused element starts below the header').toBeGreaterThanOrEqual(
          header.bottom - 0.5,
        );
      },
    );
    expect(checked, 'focused elements in the page checked').toBeGreaterThan(5);
  });

  test('Tab through the header of a scrolled page leaves the page where it is', async ({
    page,
  }) => {
    await openLongList(page);
    await page.evaluate(() => window.scrollTo(0, 600));
    const scrolled = await page.evaluate(() => window.scrollY);
    expect(scrolled).toBeGreaterThan(0);
    await page
      .locator('[data-slot="app-header"] a')
      .first()
      .evaluate((link: HTMLElement) => link.focus({ preventScroll: true }));

    for (let press = 0; press < 2; press += 1) {
      await page.keyboard.press('Tab');
      expect(
        await page.evaluate(() => document.activeElement?.closest('[data-slot="app-header"]')),
      ).not.toBeNull();
      expect(await page.evaluate(() => window.scrollY), 'the page did not scroll').toBe(scrolled);
    }
  });

  test.describe('on phones', () => {
    test.beforeEach(() => {
      test.skip(test.info().project.name !== 'phone', 'the bars at the bottom are on phones only');
    });

    test('Tab down a long page keeps each focused element above the bottom navigation', async ({
      page,
    }) => {
      const count = await openLongList(page);
      await page.locator(TICKET_LINKS).filter({ visible: true }).first().focus();

      const checked = await walkTheFocus(
        page,
        'Tab',
        '[data-slot="bottom-navigation"]',
        count,
        (focused, navigation) => {
          expect(
            focused.bottom,
            'the focused element ends above the bottom navigation',
          ).toBeLessThanOrEqual(navigation.top + 0.5);
        },
      );
      expect(checked, 'focused elements in the page checked').toBeGreaterThan(10);
    });

    test('Tab down a long page keeps each focused element above the bar of a selection', async ({
      page,
    }) => {
      const count = await openLongList(page);
      const first = page.getByRole('checkbox', { name: /^Select [A-Z][A-Z0-9]*-\d+$/ }).first();
      await first.check();
      const bar = page.getByRole('region', { name: 'Bulk actions' });
      await expect(bar).toBeVisible();
      await first.focus();

      const checked = await walkTheFocus(
        page,
        'Tab',
        '[role="region"][aria-label="Bulk actions"]',
        count,
        (focused, selectionBar) => {
          expect(focused.bottom, 'the focused element ends above the bar').toBeLessThanOrEqual(
            selectionBar.top + 0.5,
          );
        },
      );
      expect(checked, 'focused elements in the page checked').toBeGreaterThan(10);
    });
  });
});
