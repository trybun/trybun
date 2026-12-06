import { expect, type Browser, type Locator, type Page, test } from '@playwright/test';
import { seriousViolations } from './accessibility.js';
import { forcesColours } from './forced-colours.js';
import { ALL_LOCALES } from './locales.js';
import { expectTouchTarget, hitAreaSize, minimumTargetSize } from './touch-targets.js';

/**
 * The Keycloak sign-in pages in the design system (change specification
 * 2026-12-05-keycloak-sign-in-theme.md, point 13): computed styles and sizes, not screenshots, on
 * every page the E2E environment reaches, in every language of the catalogues. The pseudo-locale
 * `en-XA` is not a language of Keycloak (§13.1), whose own texts cannot be pseudo-localized.
 *
 * Not reachable here, so not checked (tracked by #691): the set-up of the authenticator
 * app (every seeded team account has one), the first sign-in through GitHub, Microsoft or Google
 * and their buttons (no provider in the development realm), `VERIFY_PROFILE`, the new password
 * after the reset link, "page expired", and the `error` and `info` pages.
 */

// Without a session: the browser state of a person who has not signed in.
test.use({ storageState: { cookies: [], origins: [] } });

/** A seeded team account (password, then a one-time code) and an account that does not exist. */
const TEAM_EMAIL = 'developer@example.com';
const UNKNOWN_EMAIL = 'nobody@example.com';
const PASSWORD = 'trybun';

/** The kinds of control of §13.4, each with its own focus indicator. */
type FocusKind =
  | 'field'
  // The read-only username of the one-time code page, shown as text: the ring of a borderless one.
  | 'read-only field'
  | 'invalid field'
  | 'select'
  | 'checkbox'
  // A button joined to a field: the password toggle, "Restart login" by the username.
  | 'field button'
  | 'filled button'
  | 'outlined button'
  | 'link';

/** A reachable page and the kinds of control the focus test must find on it. */
type KeycloakPage = {
  name: string;
  focusKinds: readonly FocusKind[];
  open: (page: Page) => Promise<void>;
};

/** Opens the Keycloak login page through the sign-in redirect of the application. */
async function openLogin(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForURL(/\/auth\/realms\/trybun\/protocol\/openid-connect\/auth/);
  await page.locator('#kc-login').waitFor();
}

const PAGES: readonly KeycloakPage[] = [
  {
    name: 'login',
    focusKinds: ['field', 'field button', 'filled button', 'link', 'select'],
    open: openLogin,
  },
  {
    // An unknown account: a wrong password of a real one would count towards its lockout.
    name: 'login with an error',
    focusKinds: ['field', 'field button', 'filled button', 'invalid field', 'link', 'select'],
    open: async (page) => {
      await openLogin(page);
      await page.locator('#username').fill(UNKNOWN_EMAIL);
      await page.locator('#password').fill(PASSWORD);
      await page.locator('#kc-login').click();
      await page.locator('[aria-invalid="true"]').first().waitFor();
    },
  },
  {
    name: 'password reset',
    focusKinds: ['field', 'filled button', 'outlined button', 'select'],
    open: async (page) => {
      await openLogin(page);
      await page.locator('a[href*="reset-credentials"]').click();
      await page.locator('#username').waitFor();
    },
  },
  {
    // Keycloak shows the same notice for an unknown account and sends no e-mail then.
    name: 'e-mail sent',
    focusKinds: ['field', 'field button', 'filled button', 'link', 'select'],
    open: async (page) => {
      await openLogin(page);
      await page.locator('a[href*="reset-credentials"]').click();
      await page.locator('#username').fill(UNKNOWN_EMAIL);
      await page.locator('[type=submit]').click();
      await page.locator('.pf-v5-c-alert').waitFor();
    },
  },
  {
    // The code is never entered, so the one-time codes of the seeded accounts stay unused.
    name: 'one-time code',
    focusKinds: ['field', 'field button', 'filled button', 'read-only field', 'select'],
    open: async (page) => {
      await openLogin(page);
      await page.locator('#username').fill(TEAM_EMAIL);
      await page.locator('#password').fill(PASSWORD);
      await page.locator('#kc-login').click();
      await page.locator('#otp').waitFor();
    },
  },
];

/** Opens a page of Keycloak in a new context with the browser language of `locale`. */
async function openIn(
  browser: Browser,
  contextOptions: Parameters<Browser['newContext']>[0],
  keycloakPage: KeycloakPage,
): Promise<Page> {
  const context = await browser.newContext({
    ...contextOptions,
    storageState: { cookies: [], origins: [] },
  });
  const page = await context.newPage();
  await keycloakPage.open(page);
  await page.evaluate(() => document.fonts.ready);
  return page;
}

/** The WCAG 2 contrast ratio of two computed colours (`rgb(…)`), the second one opaque. */
function contrast(foreground: string, background: string): number {
  const luminance = (colour: string) => {
    const [r = 0, g = 0, b = 0] = (colour.match(/[\d.]+/g) ?? []).slice(0, 3).map((value) => {
      const c = Number(value) / 255;
      return c <= 0.039_28 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const one = luminance(foreground);
  const other = luminance(background);
  return (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05);
}

/**
 * The kind of control of §13.4 of a focusable element. It runs in the page (`evaluate`), so it
 * uses nothing from outside its body.
 */
function focusKindOf(element: Element): FocusKind | `unknown ${string}` {
  const field = element.closest('.pf-v5-c-form-control');
  if (element.tagName === 'SELECT') return 'select';
  if (element.matches('.pf-v5-c-check__input')) return 'checkbox';
  if (field !== null && element.tagName === 'INPUT') {
    if (element.hasAttribute('readonly')) return 'read-only field';
    return element.getAttribute('aria-invalid') === 'true' ? 'invalid field' : 'field';
  }
  if (element.matches('.pf-v5-c-button.pf-m-control')) return 'field button';
  if (element.matches('.pf-v5-c-button.pf-m-primary')) return 'filled button';
  if (element.matches('.pf-v5-c-button.pf-m-secondary, .pf-v5-c-button.pf-m-tertiary')) {
    return 'outlined button';
  }
  if (element.matches('a:not(.pf-v5-c-button), .pf-m-link, .pf-m-plain')) return 'link';
  return `unknown ${element.outerHTML.slice(0, 80)}`;
}

/** The visible controls a person can focus with the keyboard. */
async function focusableControls(page: Page): Promise<Locator[]> {
  const controls = page.locator(
    'input:not([type=hidden]), select, .pf-v5-c-button, .pf-v5-c-login__main a',
  );
  const visible: Locator[] = [];
  for (const control of await controls.all()) {
    if (await control.isVisible()) visible.push(control);
  }
  return visible;
}

/**
 * Focuses a control after a key: after keyboard use a focus set by script is a visible one
 * (Selectors 4, §9.4), which both engines show as `:focus-visible`.
 */
async function focusFromKeyboard(page: Page, control: Locator): Promise<void> {
  await page.keyboard.press('Shift');
  await control.focus();
  await expect(control).toBeFocused();
  expect(await control.evaluate((element) => element.matches(':focus-visible'))).toBe(true);
}

for (const keycloakPage of PAGES) {
  test.describe(`the Keycloak ${keycloakPage.name} page`, () => {
    for (const locale of ALL_LOCALES) {
      test(`shows the colours, the font and the mark of Trybun (${locale})`, async ({
        browser,
        viewport,
        isMobile,
        hasTouch,
      }) => {
        const page = await openIn(browser, { locale, viewport, isMobile, hasTouch }, keycloakPage);
        const styles = await page.evaluate(() => {
          const root = getComputedStyle(document.documentElement);
          const token = (name: string) => {
            const probe = document.createElement('div');
            probe.style.color = root.getPropertyValue(name);
            document.body.append(probe);
            const value = getComputedStyle(probe).color;
            probe.remove();
            return value;
          };
          const button = getComputedStyle(document.querySelector('#kc-login, [type=submit]')!);
          const mark = getComputedStyle(document.querySelector('#kc-header-wrapper')!, '::before');
          return {
            primary: token('--trybun-primary'),
            foreground: token('--trybun-foreground'),
            button: button.backgroundColor,
            fontLoaded: document.fonts.check("16px 'Manrope'"),
            bodyFont: getComputedStyle(document.body).fontFamily,
            bodyColour: getComputedStyle(document.body).color,
            mark: mark.backgroundImage,
            markWidth: parseFloat(mark.width),
          };
        });

        expect(styles.button).toBe(styles.primary);
        expect(styles.bodyColour).toBe(styles.foreground);
        expect(styles.fontLoaded, 'Manrope is loaded').toBe(true);
        expect(styles.bodyFont).toMatch(/^Manrope\b/);
        expect(styles.mark).toContain('/img/trybun-logo.svg');
        expect(styles.markWidth, 'the brand minimum of the mark').toBeGreaterThanOrEqual(80);
        await page.context().close();
      });
    }

    test('uses only the colours of Trybun', async ({ browser, viewport, isMobile, hasTouch }) => {
      const page = await openIn(
        browser,
        { locale: 'pl-PL', viewport, isMobile, hasTouch },
        keycloakPage,
      );
      const foreign = await page.evaluate(() => {
        // The values of every `--trybun-*` token, resolved as a colour and as a shadow.
        const names = new Set<string>();
        for (const sheet of document.styleSheets) {
          for (const rule of sheet.cssRules) {
            const rules = rule instanceof CSSMediaRule ? [...rule.cssRules] : [rule];
            for (const inner of rules) {
              if (!(inner instanceof CSSStyleRule)) continue;
              for (const property of inner.style) {
                if (property.startsWith('--trybun-')) names.add(property);
              }
            }
          }
        }
        const colours = (value: string) => value.match(/rgba?\([^)]*\)/g) ?? [];
        const allowed = new Set(['rgba(0, 0, 0, 0)']);
        const probe = document.createElement('div');
        document.body.append(probe);
        for (const name of names) {
          probe.style.color = `var(${name})`;
          probe.style.boxShadow = `var(${name})`;
          const style = getComputedStyle(probe);
          for (const colour of [...colours(style.color), ...colours(style.boxShadow)]) {
            allowed.add(colour);
          }
        }
        probe.remove();

        const found: string[] = [];
        const check = (element: Element, pseudo: string | null) => {
          const style = getComputedStyle(element, pseudo);
          if (pseudo !== null && style.content === 'none') return;
          const used: [string, string][] = [
            ['color', style.color],
            ['background-color', style.backgroundColor],
            ['outline-color', style.outlineStyle === 'none' ? style.color : style.outlineColor],
            ['text-decoration-color', style.textDecorationColor],
            ...colours(style.boxShadow).map((colour): [string, string] => ['box-shadow', colour]),
          ];
          for (const side of ['Top', 'Right', 'Bottom', 'Left'] as const) {
            if (
              style[`border${side}Style`] !== 'none' &&
              parseFloat(style[`border${side}Width`]) > 0
            ) {
              used.push([`border-${side.toLowerCase()}-color`, style[`border${side}Color`]]);
            }
          }
          if (element instanceof SVGElement) {
            for (const [property, value] of [
              ['fill', style.fill],
              ['stroke', style.stroke],
            ] as const) {
              if (value !== 'none') used.push([property, value]);
            }
          }
          const label = `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ''}.${[...element.classList].join('.')}${pseudo ?? ''}`;
          for (const [property, value] of used) {
            if (!allowed.has(value)) found.push(`${label} ${property}: ${value}`);
          }
        };
        // Hidden by `visibility` still counts: a tooltip shows on hover.
        const visible: Element[] = [
          document.documentElement,
          document.body,
          ...[...document.querySelectorAll('body *')].filter(
            (element) => element.getClientRects().length > 0,
          ),
        ];
        for (const element of visible) {
          for (const pseudo of [null, '::before', '::after']) check(element, pseudo);
        }
        return [...new Set(found)];
      });

      expect(foreign, 'colours that are no token of Trybun').toEqual([]);
      await page.context().close();
    });

    test('gives every control the target size and its fields a 3:1 boundary', async ({
      browser,
      viewport,
      isMobile,
      hasTouch,
    }, testInfo) => {
      const page = await openIn(
        browser,
        { locale: 'pl-PL', viewport, isMobile, hasTouch },
        keycloakPage,
      );
      const minimum = minimumTargetSize(testInfo);
      const controls = page.locator(
        '.pf-v5-c-form-control, .pf-v5-c-button, .pf-v5-c-login__main a:not(.pf-v5-c-button, p a)',
      );
      for (const control of await controls.all()) {
        if (!(await control.isVisible())) continue;
        // A button with no visible text (an icon: the password toggle, "Restart login") is a
        // square target; a control with text grows with its text.
        const isIcon = await control.evaluate(
          (element) =>
            element.matches('.pf-v5-c-button') &&
            ![...element.querySelectorAll('*'), element].some(
              (node) =>
                node.checkVisibility({ visibilityProperty: true }) &&
                [...node.childNodes].some(
                  (child) => child.nodeType === Node.TEXT_NODE && child.textContent!.trim() !== '',
                ),
            ),
        );
        await expectTouchTarget(control, minimum, isIcon ? ['height', 'width'] : ['height']);
      }
      for (const check of await page.locator('.pf-v5-c-check').all()) {
        await expectTouchTarget(check, hitAreaSize(testInfo));
      }
      // A read-only field has no box (point 5): it reads as text.
      for (const readOnly of await page.locator('.pf-v5-c-form-control.pf-m-readonly').all()) {
        const look = await readOnly.evaluate((field) => {
          const style = getComputedStyle(field);
          return {
            border: style.borderTopStyle,
            background: style.backgroundColor,
            colour: getComputedStyle(field.querySelector('input')!).color,
            foreground: getComputedStyle(document.body).color,
          };
        });
        expect(look.border, 'a read-only field without a border').toBe('none');
        expect(look.background, 'a read-only field without a fill').toBe('rgba(0, 0, 0, 0)');
        expect(look.colour, 'a read-only value in the text colour').toBe(look.foreground);
      }
      const boundaries = await page
        .locator('.pf-v5-c-form-control:not(.pf-m-readonly)')
        .evaluateAll((fields) =>
          fields.map((field) => ({
            border: getComputedStyle(field).borderTopColor,
            background: getComputedStyle(field.closest('.pf-v5-c-login__main')!).backgroundColor,
          })),
        );
      for (const { border, background } of boundaries) {
        expect(contrast(border, background), `boundary ${border}`).toBeGreaterThanOrEqual(3);
      }
      await page.context().close();
    });

    test('shows the focus of each kind of control', async ({
      browser,
      viewport,
      isMobile,
      hasTouch,
    }) => {
      const page = await openIn(
        browser,
        { locale: 'pl-PL', viewport, isMobile, hasTouch },
        keycloakPage,
      );
      const tokens = await page.evaluate(() => {
        const root = getComputedStyle(document.documentElement);
        const colour = (name: string) => {
          const probe = document.createElement('div');
          probe.style.color = root.getPropertyValue(name);
          document.body.append(probe);
          const value = getComputedStyle(probe).color;
          probe.remove();
          return value;
        };
        return {
          ring: colour('--trybun-ring'),
          destructive: colour('--trybun-destructive'),
          offset: root.getPropertyValue('--trybun-focus-ring-offset').trim(),
        };
      });
      const checked = new Set<FocusKind>();
      for (const control of await focusableControls(page)) {
        await focusFromKeyboard(page, control);
        const kind = await control.evaluate(focusKindOf);
        const styles = await control.evaluate((element) => {
          const field = element.closest('.pf-v5-c-form-control');
          const host = getComputedStyle((field ?? element) as Element);
          const own = getComputedStyle(element);
          return {
            border: host.borderTopColor,
            shadow: host.boxShadow,
            outline: `${own.outlineStyle} ${own.outlineWidth} ${own.outlineColor}`,
            outlineOffset: own.outlineOffset,
            hostOutline: `${host.outlineStyle} ${host.outlineWidth} ${host.outlineColor}`,
          };
        });
        const focus = { kind, ...styles };
        const bordered = (colour: string) => {
          expect(focus.border, `${focus.kind}: the border`).toBe(colour);
          expect(focus.shadow, `${focus.kind}: a 1 px ring`).toContain(`${colour} 0px 0px 0px 1px`);
        };
        switch (focus.kind) {
          case 'field':
          case 'select':
          case 'field button':
          case 'outlined button': {
            bordered(tokens.ring);
            break;
          }
          case 'invalid field': {
            bordered(tokens.destructive);
            break;
          }
          case 'filled button': {
            expect(focus.outline, 'filled button: a 2 px ring').toBe(`solid 2px ${tokens.ring}`);
            expect(focus.outlineOffset, 'filled button: after a gap').toBe(tokens.offset);
            break;
          }
          case 'checkbox': {
            // As in the application: the border in the ring colour and a 2 px ring after a gap.
            expect(focus.border, 'checkbox: the border').toBe(tokens.ring);
            expect(focus.outline, 'checkbox: a 2 px ring').toBe(`solid 2px ${tokens.ring}`);
            expect(focus.outlineOffset, 'checkbox: after a gap').toBe(tokens.offset);
            break;
          }
          case 'read-only field': {
            expect(focus.hostOutline, 'read-only field: a 2 px ring').toBe(
              `solid 2px ${tokens.ring}`,
            );
            expect(focus.shadow, 'read-only field: no ring of a box').toBe('none');
            break;
          }
          case 'link': {
            expect(focus.outline, `${focus.kind}: a 2 px ring`).toBe(`solid 2px ${tokens.ring}`);
            break;
          }
          default: {
            throw new Error(`A control of no known kind: ${focus.kind}`);
          }
        }
        checked.add(focus.kind);
      }
      expect([...checked].toSorted(), 'the kinds of control of the page').toEqual(
        [...keycloakPage.focusKinds].toSorted(),
      );
      await page.context().close();
    });

    test('stays light under a dark system setting', async ({
      browser,
      viewport,
      isMobile,
      hasTouch,
    }) => {
      const page = await openIn(
        browser,
        { locale: 'pl-PL', viewport, isMobile, hasTouch, colorScheme: 'dark' },
        keycloakPage,
      );
      await expect(page.locator('html')).not.toHaveClass(/pf-v5-theme-dark/);
      await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'light');
      await page.context().close();
    });

    test('shows the focus outline in forced colours only on the focused control', async ({
      browser,
      viewport,
    }, testInfo) => {
      test.skip(
        !forcesColours(testInfo.project.name),
        'Playwright forces colours in Chromium only',
      );
      const page = await openIn(
        browser,
        { locale: 'pl-PL', viewport, forcedColors: 'active' },
        keycloakPage,
      );
      /** The elements of the page that show an outline, by a readable name. */
      const outlined = () =>
        page.evaluate(() =>
          [...document.querySelectorAll('body *')]
            .filter((element) => {
              const style = getComputedStyle(element);
              return style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
            })
            .map(
              (element) => `${element.tagName.toLowerCase()}.${[...element.classList].join('.')}`,
            ),
        );
      const highlight = await page.evaluate(() => {
        const probe = document.createElement('div');
        probe.style.color = 'Highlight';
        document.body.append(probe);
        const value = getComputedStyle(probe).color;
        probe.remove();
        return value;
      });
      for (const control of await focusableControls(page)) {
        await focusFromKeyboard(page, control);
        const kind = await control.evaluate(focusKindOf);
        // A field shows the outline around its box (the `.pf-v5-c-form-control`), not on the input.
        const focused = await control.evaluate((element) => {
          const host = element.closest('.pf-v5-c-form-control') ?? element;
          const style = getComputedStyle(host);
          return {
            name: `${host.tagName.toLowerCase()}.${[...host.classList].join('.')}`,
            outline: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`,
          };
        });
        expect(focused.outline, `${kind}: a 2 px outline in Highlight`).toBe(
          `solid 2px ${highlight}`,
        );
        expect(await outlined(), `${kind}: the outline on the focused control only`).toEqual([
          focused.name,
        ]);
      }
      // At rest no control shows an outline.
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      expect(await outlined(), 'no outline at rest').toEqual([]);
      await page.context().close();
    });

    test('has no serious accessibility violations', async ({
      browser,
      viewport,
      isMobile,
      hasTouch,
    }) => {
      const page = await openIn(
        browser,
        { locale: 'pl-PL', viewport, isMobile, hasTouch },
        keycloakPage,
      );
      expect(await seriousViolations(page)).toEqual([]);
      await page.context().close();
    });
  });
}
