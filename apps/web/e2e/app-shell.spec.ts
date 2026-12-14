import { expect, type Locator } from '@playwright/test';
import { failedResponse, test } from './test.js';
import { seriousViolations } from './accessibility.js';
import { forcesColours } from './forced-colours.js';
import { AppShellPage } from './pages/app-shell.page.js';
import { SignInPage } from './pages/sign-in.page.js';
import { useLanguageOfBrowser } from './language.js';
import { ProductTourPage } from './pages/product-tour.page.js';
import { expectTouchTarget, minimumTargetSize } from './touch-targets.js';
import { waitForHydration } from './hydration.js';

/** The horizontal centre of the icon inside an element. */
async function iconCentre(element: Locator): Promise<number> {
  const box = await element.locator('svg').boundingBox();
  return (box?.x ?? 0) + (box?.width ?? 0) / 2;
}

test.describe('application shell', () => {
  let shell: AppShellPage;

  test.beforeEach(async ({ page }) => {
    shell = new AppShellPage(page);
    await shell.goto();
    await expect(shell.heading).toHaveText('Home');
  });

  test('embeds no texts of a feature in the empty shell', async ({ page }) => {
    const html = await (await page.request.get('/')).text();

    expect(html).toContain('Home');
    // A text of the `projects` namespace (§18.5): only the project views pass it to the browser.
    expect(
      html.includes('A project groups the tickets of one product'),
      'a text of the project views',
    ).toBe(false);
  });

  // Forced colours (Windows contrast themes) remove the focus ring, a box shadow: an outline in
  // the colour of the system for the selection is the indicator then, and only the focused
  // element has one (§13.4, #610). The parts of the shell have no story, so they are checked here.
  test('shows the keyboard focus of the header and the navigation in forced colours', async ({
    page,
  }, testInfo) => {
    test.skip(!forcesColours(testInfo.project.name), 'Only Chromium forces the colours.');
    await page.emulateMedia({ forcedColors: 'active' });
    // The menus of the header replace their placeholders while the page hydrates, and a walk
    // that meets that moment loses its place: it starts again from a fresh page.
    await expect(async () => {
      await shell.goto();
      const stops: string[] = [];
      for (let stop = 0; stop < 30; stop += 1) {
        await page.keyboard.press('Tab');
        const focused = await page.evaluate(() => {
          const computed = (colour: string) => {
            const probe = document.createElement('div');
            probe.style.color = colour;
            document.body.append(probe);
            const value = getComputedStyle(probe).color;
            probe.remove();
            return value;
          };
          const hasOutline = (element: Element) => {
            const style = getComputedStyle(element);
            return style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
          };
          const element = document.activeElement!;
          const part = element.closest('header, nav');
          return {
            name: `${part?.tagName.toLowerCase() ?? 'page'}: ${(element.getAttribute('aria-label') ?? element.textContent).trim()}`,
            isInShell: part !== null || element.matches('a[href="#main"]'),
            hasOutline: hasOutline(element),
            outlineColour: getComputedStyle(element).outlineColor,
            selectionColour: computed('Highlight'),
            // A colour that is written must not come back, or nothing is forced.
            isForcing: computed('rgb(255, 0, 0)') !== 'rgb(255, 0, 0)',
            outlinedAtRest: [...document.querySelectorAll('header *, nav *')]
              .filter((other) => other !== element && hasOutline(other))
              .map((other) => other.textContent.trim()),
          };
        });
        if (!focused.isInShell) {
          break;
        }
        expect(focused.isForcing, 'the colours are forced').toBe(true);
        expect(focused.hasOutline, `the outline of "${focused.name}"`).toBe(true);
        expect(focused.outlineColour, `the outline of "${focused.name}"`).toBe(
          focused.selectionColour,
        );
        expect(focused.outlinedAtRest, `outlines at rest beside "${focused.name}"`).toEqual([]);
        stops.push(focused.name);
      }
      // The walk went through the header and through the navigation the viewport shows. On a
      // phone the navigation is below the page: Home has nothing that takes the focus before it.
      expect(stops).toContain('page: Skip to main content');
      expect(stops.filter((name) => name.startsWith('header: ')).length).toBeGreaterThanOrEqual(3);
      expect(stops).toContain('nav: Home');
      expect(stops.filter((name) => name.startsWith('nav: ')).length).toBeGreaterThanOrEqual(3);
    }).toPass({ timeout: 30_000 });
  });

  test('fits the viewport without horizontal scroll', async () => {
    await expect(shell.header).toBeVisible();
    expect(await shell.horizontalOverflow()).toBe(0);
  });

  test('shows the main navigation of the viewport', async ({ page }, testInfo) => {
    await expect(shell.navigation).toHaveCount(1);
    await expect(shell.navigation.getByRole('link', { name: 'Home' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const box = await shell.navigation.boundingBox();
    const viewport = page.viewportSize();
    if (testInfo.project.name === 'phone') {
      // The bottom navigation of phones (§2.9).
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBe(viewport?.height);
    } else {
      // The side navigation of the desktop project. The tablet project (656 px) is below `md` and
      // shows the bottom navigation, which also starts at x = 0 (.ai/memory/e2e.md).
      expect(box?.x).toBe(0);
    }
  });

  test('shows the signed-in account in the user menu', async () => {
    const menu = await shell.openAccountMenu();

    await expect(menu).toContainText('Dorota Developer');
    await expect(menu.getByRole('menuitem', { name: 'Sign out' })).toBeVisible();
  });

  test('keeps Sign out pending in the open menu while the sign-out runs, and says a failure (#425)', async ({
    page,
    browserName,
    expectBrowserErrors,
  }) => {
    // The shared session must not end: the request of the sign-out is held, then fails – which
    // Chromium reports on its console, WebKit does not.
    if (browserName === 'chromium') {
      expectBrowserErrors({
        message: /^Failed to load resource: net::ERR_FAILED/,
        path: '/api/auth/signout',
      });
    }
    let failTheSignOut: () => void = () => undefined;
    // The request comes once Auth.js has loaded and read its token, after the item is pending.
    let isHeld: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      isHeld = resolve;
    });
    await page.route('**/api/auth/signout', async (route) => {
      if (route.request().method() !== 'POST') {
        await route.fallback();
        return;
      }
      await new Promise<void>((resolve) => {
        failTheSignOut = resolve;
        isHeld();
      });
      await route.abort('failed');
    });
    const menu = await shell.openAccountMenu();
    const signOut = menu.getByRole('menuitem', { name: 'Sign out' });

    await signOut.click();

    await expect(signOut).toHaveAttribute('aria-disabled', 'true');
    await expect(signOut).toHaveAttribute('data-pending', '');
    await expect(signOut).toHaveText('Sign out');
    await expect(menu).toBeVisible();
    await expect(page.locator('[data-slot="announcer"]')).toHaveText('Signing out…');
    // A second press sends nothing more.
    await signOut.click({ force: true });

    await held;
    failTheSignOut();
    await expect(
      page.getByText('Signing out failed. Check your connection and try again.'),
    ).toBeVisible();
    await expect(signOut).not.toHaveAttribute('data-pending');
  });

  test('signs out of a session of its own, pending from the press until the sign-in page (#425)', async ({
    browser,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'one real sign-out is enough');
    // Its own session, so the sessions of the other tests stay (an end user signs in with the
    // password only).
    const context = await browser.newContext({ ...testInfo.project.use, storageState: undefined });
    const page = await context.newPage();
    try {
      await page.goto('/');
      await new SignInPage(page).signInWithPassword('partner@customer.example.com');
      await useLanguageOfBrowser(page);
      const own = new AppShellPage(page);
      const menu = await own.openAccountMenu();
      const item = menu.getByRole('menuitem', { name: 'Sign out' });

      const pressed = Date.now();
      await item.click();
      await expect(item).toHaveAttribute('data-pending', '');
      const pendingAfter = Date.now() - pressed;
      // Pending while this page is still shown.
      expect(new URL(page.url()).pathname).toMatch(/^\/portal/);
      await page.waitForURL((url) => !url.pathname.startsWith('/portal'), { timeout: 30_000 });
      const leftAfter = Date.now() - pressed;
      // The time from the press to the next page, which #425 asked to record.
      testInfo.annotations.push({
        type: 'sign-out',
        description: `pending after ${pendingAfter} ms, left the page after ${leftAfter} ms`,
      });
      // The session has ended: the portal sends the person to the sign-in.
      await page.goto('/portal');
      await expect(page).not.toHaveURL(/\/portal/);
    } finally {
      await context.close();
    }
  });

  test('switches the language without loading another URL', async ({ page }) => {
    const url = page.url();
    const menu = await shell.openAccountMenu();

    await menu.getByRole('menuitemradio', { name: 'Polski' }).click();

    await expect(shell.heading).toHaveText('Strona główna');
    await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
    expect(page.url()).toBe(url);
  });

  // The skip link appears on the first Tab with its padding: `not-sr-only` resets the padding, so
  // the link sets it with the `focus:` variant (#177).
  test('shows the skip link with padding on the first Tab', async ({ page }) => {
    const skip = page.getByRole('link', { name: 'Skip to main content' });

    await page.locator('body').press('Tab');

    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await expect(skip).toHaveCSS('padding-left', '12px');
    await expect(skip).toHaveCSS('padding-top', '8px');
    // Its focus indicator is the ring alone, without the outline of the browser beside it.
    await expect(skip).toHaveCSS('outline-style', 'none');
    await expect(skip).not.toHaveCSS('box-shadow', 'none');
  });

  test('skips to the main content, from where the next Tab reaches its first control', async ({
    page,
  }) => {
    // A page whose main content has controls.
    await page.goto('/tickets');
    const skip = page.getByRole('link', { name: 'Skip to main content' });
    // Its click moves the focus only once React has hydrated it.
    await waitForHydration(skip);
    await page.locator('body').press('Tab');
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(page.locator('main')).toBeFocused();
    await page.keyboard.press('Tab');
    expect(
      await page.evaluate(() => document.activeElement?.closest('main') !== null),
      'the first control of the main content',
    ).toBe(true);
    // The main content took the focus for a moment only (ADR 0024, #762).
    await expect(page.locator('main')).not.toHaveAttribute('tabindex');
  });

  test('leaves the keyboard where a click in the content was, also right after the skip link', async ({
    page,
  }) => {
    test.skip(
      test.info().project.name === 'phone',
      'a tap on a phone does not set the start of the keyboard navigation',
    );
    // Two controls of the page around a text that takes no focus: the heading of the home page
    // and the controls of the page itself are not needed, so they are added for the check – once
    // React has hydrated the page, which would otherwise find them and render it again (#730). It
    // claims `main` before its children, so the check waits for what comes after it.
    await waitForHydration(page.locator('[data-slot="bottom-navigation"] a').last());
    await page.evaluate(() => {
      const main = document.querySelector('main');
      main?.insertAdjacentHTML(
        'beforeend',
        '<button type="button" id="e2e-before">Before</button><p id="e2e-text">Some text of the page</p><button type="button" id="e2e-after">After</button>',
      );
    });
    const text = page.locator('#e2e-text');

    await text.click();
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('#e2e-before')).toBeFocused();
    await text.click();
    await page.keyboard.press('Tab');
    await expect(page.locator('#e2e-after')).toBeFocused();

    // Right after the skip link, before the focus has left the main content (#762).
    await page.getByRole('link', { name: 'Skip to main content' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('main')).toBeFocused();
    await text.click();
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('#e2e-before')).toBeFocused();
  });

  test('has no serious accessibility violations', async ({ page }) => {
    expect(await seriousViolations(page)).toEqual([]);

    await shell.openAccountMenu();

    expect(await seriousViolations(page)).toEqual([]);
  });

  test('has touch targets of the minimum size of the device', async () => {
    const minimum = minimumTargetSize(test.info());
    for (const target of [
      shell.accountMenu,
      shell.navigation.getByRole('link', { name: 'Home' }),
    ]) {
      await expectTouchTarget(target, minimum, ['height', 'width']);
    }
  });

  test.describe('on desktop', () => {
    test.beforeEach(() => {
      test.skip(test.info().project.name !== 'desktop', 'the desktop choice of the navigation');
    });

    test('sizes the items of the side navigation with the token', async ({ page }) => {
      const home = shell.navigation.getByRole('link', { name: 'Home' });
      // Exactly the size of the token `nav-item`: compact on `xl` with a mouse, 44 px below `xl`.
      for (const [width, size] of [
        [1280, 32],
        [1024, 44],
      ] as const) {
        await page.setViewportSize({ width, height: 800 });
        await expect(home).toHaveCSS('min-height', `${size}px`);
        await expect.poll(async () => (await home.boundingBox())?.height).toBe(size);
      }
    });

    // A touch screen at the desktop width (a tablet in landscape, a touch laptop) keeps 44 px: only
    // `hasTouch` makes Chromium stop matching `(pointer: fine)`.
    test('keeps the items of the side navigation 44 px with a touch screen', async ({
      browser,
    }, testInfo) => {
      const context = await browser.newContext({ ...testInfo.project.use, hasTouch: true });
      try {
        const touchShell = new AppShellPage(await context.newPage());
        await touchShell.goto();
        const home = touchShell.navigation.getByRole('link', { name: 'Home' });
        await expect(home).toHaveCSS('min-height', '44px');
        await expect.poll(async () => (await home.boundingBox())?.height).toBe(44);
      } finally {
        await context.close();
      }
    });

    test('collapses the side navigation to icons and remembers it in this browser', async ({
      page,
    }) => {
      const main = page.getByRole('main');
      await expect(shell.navigation).toHaveJSProperty('offsetWidth', 240);
      const expandedMainWidth = await main.evaluate((element) => element.clientWidth);

      await shell.toggleNavigation('Collapse navigation');

      await expect(shell.navigation).toHaveJSProperty('offsetWidth', 64);
      await expect(shell.navigationToggle('Expand navigation')).toHaveAttribute(
        'aria-expanded',
        'false',
      );
      // The labels stay the accessible names of the icons.
      const home = shell.navigation.getByRole('link', { name: 'Home' });
      await expect(home).toHaveAttribute('aria-current', 'page');
      // A collapsed item keeps the compact size of the token: its icon and `py-1.5`.
      await expect(home).toHaveCSS('min-height', '32px');
      await expect.poll(async () => (await home.boundingBox())?.height).toBe(32);
      expect(await main.evaluate((element) => element.clientWidth)).toBe(expandedMainWidth + 176);
      // The icon of the toggle stands in the column of the icons of the links.
      expect(await iconCentre(shell.navigationToggle('Expand navigation'))).toBe(
        await iconCentre(shell.navigation.getByRole('link', { name: 'Home' })),
      );
      expect(await seriousViolations(page)).toEqual([]);
      await expectTouchTarget(
        shell.navigationToggle('Expand navigation'),
        minimumTargetSize(test.info()),
        ['height', 'width'],
      );

      // The server renders the remembered width, so the first paint shows no expanded navigation.
      await expect(async () => {
        expect(await (await page.request.get('/')).text()).toContain('xl:w-16');
      }).toPass();
      await page.reload();
      await expect(shell.navigation).toHaveJSProperty('offsetWidth', 64);

      await shell.toggleNavigation('Expand navigation');

      await expect(shell.navigation).toHaveJSProperty('offsetWidth', 240);
      await expect(async () => {
        expect(await (await page.request.get('/')).text()).toContain('xl:w-60');
      }).toPass();
    });

    test('shows the item names as tooltips on the collapsed icons only', async ({ page }) => {
      const projects = shell.navigation.getByRole('link', { name: 'Projects' });
      const tooltip = shell.navigationTooltip('Projects');

      // Expanded, the labels are visible and no tooltip repeats them.
      // Base UI marks the trigger of a disabled tooltip.
      await expect(projects).toHaveAttribute('data-trigger-disabled');

      await shell.toggleNavigation('Collapse navigation');
      await expect(shell.navigation).toHaveJSProperty('offsetWidth', 64);

      await projects.hover();
      await expect(tooltip).toBeVisible();
      // Next to the icon, and the link keeps its name without a description (no double reading).
      const [linkBox, tooltipBox] = await Promise.all([
        projects.boundingBox(),
        tooltip.boundingBox(),
      ]);
      expect(tooltipBox?.x).toBeGreaterThan((linkBox?.x ?? 0) + (linkBox?.width ?? 0));
      await expect(projects).not.toHaveAttribute('aria-describedby');
      expect(await seriousViolations(page)).toEqual([]);

      await page.keyboard.press('Escape');
      await expect(tooltip).toBeHidden();

      // Keyboard focus shows it too.
      await page.mouse.move(800, 600);
      await projects.focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      await expect(projects).toBeFocused();
      await expect(tooltip).toBeVisible();

      await shell.toggleNavigation('Expand navigation');
    });

    // The Playwright tablet (656 px) is below the tablet breakpoint, so the tablet width of the side
    // navigation is checked here, with the precise pointer of this project.
    test('shows the item names as tooltips at the tablet width until expanded', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1024, height: 768 });
      const projects = shell.navigation.getByRole('link', { name: 'Projects' });
      const tooltip = shell.navigationTooltip('Projects');
      await expect(shell.navigation).toHaveJSProperty('offsetWidth', 64);

      await projects.hover();
      await expect(tooltip).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(tooltip).toBeHidden();

      await page.mouse.move(800, 600);
      await projects.focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      await expect(projects).toBeFocused();
      await expect(tooltip).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);

      await shell.toggleNavigation('Expand navigation');
      await expect(shell.navigation).toHaveJSProperty('offsetWidth', 240);
      await expect(projects).toHaveAttribute('data-trigger-disabled');
    });

    test('highlights the collapsed navigation in the getting-started tour', async ({ page }) => {
      const tour = new ProductTourPage(page);
      await shell.toggleNavigation('Collapse navigation');
      await expect(shell.navigation).toHaveJSProperty('offsetWidth', 64);

      const menu = await shell.openHelpMenu();
      await menu.getByRole('menuitem', { name: 'Take the tour: Getting started' }).click();
      await tour.next.click();

      await expect(tour.step(2, 4)).toBeVisible();
      await expect(tour.highlighted()).toHaveAttribute('data-tour', 'app-shell-navigation');
      await page.keyboard.press('Escape');
    });
  });
});

// An address that matches no route: the translated not-found page of its own with the header of
// the public pages, never the English 404 page of Next.js (#401).
test.describe('not-found page of an unmatched address', () => {
  test.use({ locale: 'pl' });

  test('says so in the language of the person, with the way back home', async ({
    page,
    expectBrowserErrors,
  }, testInfo) => {
    expectBrowserErrors(failedResponse(404, '/no-such-page'));
    const response = await page.goto('/no-such-page');

    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Nie znaleziono strony' }),
    ).toBeVisible();
    await expect(page).toHaveTitle('Nie znaleziono strony – Trybun');
    await expect(page.getByRole('banner')).toContainText('Trybun');
    const home = page.getByRole('link', { name: 'Przejdź na stronę główną' });
    await expect(home).toHaveAttribute('href', '/');
    await expectTouchTarget(home, minimumTargetSize(testInfo), ['height']);
    expect(await seriousViolations(page)).toEqual([]);
  });
});
