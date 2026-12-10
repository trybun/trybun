import {
  type BrowserContext,
  type BrowserContextOptions,
  expect,
  type Locator,
  type Page,
} from '@playwright/test';
import { test as base } from './test.js';
import type { Messages } from '@trybun/i18n/catalogues';
import { seriousViolations } from './accessibility.js';
import { bounded } from './bounded.js';
import { forcesColours } from './forced-colours.js';
import { createEndUser } from './end-user-account.js';
import { ALL_LOCALES, messagesOf } from './locales.js';
import { firstLink, waitForEmail } from './mailpit.js';
import { KeycloakPage } from './pages/keycloak.page.js';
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
  // A button joined to a field: the password toggle, "Restart sign-in" by the username.
  | 'field button'
  | 'filled button'
  | 'outlined button'
  | 'link';

/** A reachable page and the kinds of control the focus test must find on it. */
type ReachablePage = {
  name: string;
  focusKinds: readonly FocusKind[];
  /** The texts of `keycloak.login` (#694) the page shows, by the role of their element. */
  texts: (login: Login) => PageTexts;
  open: (keycloak: KeycloakPage, context: OpenContext) => Promise<void>;
};

/** What opening a page may need: the application's URL and the language of the browser. */
type OpenContext = { baseURL: string; language: 'en' | 'pl' };

type Login = Messages['keycloak']['login'];

type PageTexts = {
  /** The heading, when it is a text of `keycloak.login`. */
  heading?: string;
  /** Text above the first field, which it describes. */
  instruction?: string;
  /** The accessible description of the first field (`aria-describedby`). */
  fieldDescription?: string;
  fields?: readonly string[];
  buttons: readonly string[];
  links?: readonly string[];
  notices?: readonly string[];
};

/**
 * The account of the new password page, one per worker and language: every test asks for a new
 * reset link, and opening a link does not use it up – only setting the password would. One account
 * per test would add dozens of accounts to a run, which other tests list (#685).
 */
const passwordUpdateAccounts = new Map<string, Promise<string>>();
function passwordUpdateAccount(baseURL: string, language: 'en' | 'pl'): Promise<string> {
  const account =
    passwordUpdateAccounts.get(language) ??
    createEndUser(baseURL, { language, label: 'password-update' });
  passwordUpdateAccounts.set(language, account);
  return account;
}

const PAGES: readonly ReachablePage[] = [
  {
    name: 'login',
    focusKinds: ['field', 'field button', 'filled button', 'link', 'select'],
    texts: (login) => ({
      heading: login.loginAccountTitle,
      fields: [login.email],
      buttons: [login.doLogIn],
      links: [login.doForgotPassword],
    }),
    open: (keycloak) => keycloak.open(),
  },
  {
    // An unknown account: a wrong password of a real one would count towards its lockout.
    name: 'login with an error',
    focusKinds: ['field', 'field button', 'filled button', 'invalid field', 'link', 'select'],
    texts: (login) => ({
      heading: login.loginAccountTitle,
      fields: [login.email],
      buttons: [login.doLogIn],
      notices: [login.invalidUserMessage],
    }),
    open: async (keycloak) => {
      await keycloak.open();
      await keycloak.submitUnknownAccount(UNKNOWN_EMAIL, PASSWORD);
    },
  },
  {
    name: 'password reset',
    focusKinds: ['field', 'filled button', 'outlined button', 'select'],
    texts: (login) => ({
      heading: login.emailForgotTitle,
      instruction: login.emailInstruction,
      fieldDescription: login.emailInstruction,
      fields: [login.email],
      buttons: [login.doSendResetLink],
      links: [login.backToLogin],
    }),
    open: async (keycloak) => {
      await keycloak.open();
      await keycloak.openPasswordReset();
    },
  },
  {
    name: 'password reset with an error',
    focusKinds: ['filled button', 'invalid field', 'outlined button', 'select'],
    texts: (login) => ({
      heading: login.emailForgotTitle,
      instruction: login.emailInstruction,
      fieldDescription: `${login.emailInstruction} ${login.missingUsernameMessage}`,
      fields: [login.email],
      buttons: [login.doSendResetLink],
      links: [login.backToLogin],
      notices: [login.missingUsernameMessage],
    }),
    open: async (keycloak) => {
      await keycloak.open();
      await keycloak.openPasswordReset();
      await keycloak.submitEmptyPasswordReset();
    },
  },
  {
    // Keycloak shows the same notice for an unknown account and sends no e-mail then.
    name: 'e-mail sent',
    focusKinds: ['field', 'field button', 'filled button', 'link', 'select'],
    texts: (login) => ({
      heading: login.loginAccountTitle,
      buttons: [login.doLogIn],
      notices: [login.emailSentMessage],
    }),
    open: async (keycloak) => {
      await keycloak.open();
      await keycloak.openPasswordReset();
      await keycloak.requestPasswordReset(UNKNOWN_EMAIL);
    },
  },
  {
    // The code is never entered, so the one-time codes of the seeded accounts stay unused.
    name: 'one-time code',
    focusKinds: ['field', 'field button', 'filled button', 'read-only field', 'select'],
    // keycloak.v2 takes the heading of the page from the label of its button (`doLogIn`).
    texts: (login) => ({ heading: login.doLogIn, buttons: [login.doLogIn] }),
    open: async (keycloak) => {
      await keycloak.open();
      await keycloak.submitPassword(TEAM_EMAIL, PASSWORD);
    },
  },
  {
    // The new password after the link of the reset e-mail (#685, #691), for an account of its own:
    // the link of a seeded account would change its password for every other test.
    name: 'password update',
    focusKinds: ['checkbox', 'field', 'field button', 'filled button', 'select'],
    // The heading and the button are Keycloak's own texts (`updatePasswordTitle`, `doSubmit`).
    texts: (login) => ({ fields: [login.passwordNew], buttons: [] }),
    open: async (keycloak, { baseURL, language }) => {
      const email = await passwordUpdateAccount(baseURL, language);
      const since = new Date(Date.now() - 1000);
      await keycloak.open();
      await keycloak.openPasswordReset();
      await keycloak.requestPasswordReset(email);
      await keycloak.openPasswordUpdate(firstLink(await waitForEmail(email, { since })));
    },
  },
];

/**
 * `openKeycloak(page, options)` opens a reachable page in a context of its own – the device of the
 * project, Polish unless `options` names a language, without a session – and every context it
 * opened is closed after the test, also after a failure.
 */
const test = base.extend<{
  openKeycloak: (page: ReachablePage, options?: BrowserContextOptions) => Promise<Page>;
}>({
  // The second argument is Playwright's `use`, named otherwise: React's rules of hooks take a call
  // of `use` for a hook.
  openKeycloak: async ({ browser }, provide, testInfo) => {
    const contexts: BrowserContext[] = [];
    await provide(async (reachablePage, options = {}) => {
      const context = await browser.newContext({
        ...testInfo.project.use,
        locale: 'pl-PL',
        ...options,
        storageState: { cookies: [], origins: [] },
      });
      contexts.push(context);
      await context.addInitScript(recordFocus);
      const page = await context.newPage();
      const locale = options.locale ?? 'pl-PL';
      await reachablePage.open(new KeycloakPage(page), {
        baseURL: testInfo.project.use.baseURL ?? '',
        language: locale.startsWith('en') ? 'en' : 'pl',
      });
      await page.evaluate(() => document.fonts.ready);
      return page;
    });
    await Promise.all(contexts.map((context) => context.close()));
  },
});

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

/** The visible controls a person can focus with the keyboard, by their roles. */
async function focusableControls(page: Page): Promise<Locator[]> {
  const controls = page
    .getByRole('textbox')
    .or(page.getByRole('combobox'))
    .or(page.getByRole('checkbox'))
    .or(page.getByRole('button'))
    .or(page.getByRole('link'));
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
  try {
    await expect(control).toBeFocused();
    expect(await control.evaluate((element) => element.matches(':focus-visible'))).toBe(true);
  } catch (error) {
    // #713: on tablet in CI the focus is sometimes not there, and nothing else records where it went.
    const diagnostics = await focusDiagnostics(page, control);
    await test.info().attach('focus diagnostics (#713)', {
      body: diagnostics,
      contentType: 'application/json',
    });
    if (error instanceof Error) error.message += `\n\nFocus diagnostics (#713): ${diagnostics}`;
    throw error;
  }
}

/**
 * Init script of every Keycloak page (#713): records with their time the loading, every focus
 * change, the window's focus and blur, `pagehide` and the visibility, and gives the page one way to
 * name an element (`tag#id`). `focusDiagnostics` reads both. It runs in the page, so it uses nothing
 * from outside its body.
 */
function recordFocus(): void {
  const describe = (node: EventTarget | null): string =>
    node instanceof Element
      ? `${node.tagName.toLowerCase()}${node.id === '' ? '' : `#${node.id}`}`
      : node === window
        ? 'window'
        : node === document
          ? 'document'
          : (node?.constructor.name ?? 'null');
  const log: string[] = [];
  const add = (event: Event) =>
    log.push(`${Math.round(performance.now())} ${event.type} ${describe(event.target)}`);
  for (const type of ['DOMContentLoaded', 'focusin', 'focusout', 'visibilitychange']) {
    document.addEventListener(type, add, true);
  }
  for (const type of ['load', 'focus', 'blur', 'pagehide']) window.addEventListener(type, add);
  Object.assign(window, { trybunFocusLog: log, trybunDescribe: describe });
}

/**
 * What the page says about its focus, as JSON (#713), in two readings bounded each on its own, so
 * a hung page does not turn the failure into a timeout and a failed watch keeps the snapshot:
 * - `page`, read at once: the active element, the window's focus, the visibility, how the document
 *   was loaded (a `reload` shows here) and the log of `recordFocus`. `activeElement` and `log` are
 *   `null` when the init script did not run in this document.
 * - `recovered`, watched for 2 s more: after how many ms the control is focused and
 *   `:focus-visible` again (a transient state), or `null` if it is not (a lost focus).
 * A reading that failed or took too long is `{ unreadable: <why> }`.
 */
async function focusDiagnostics(page: Page, control: Locator): Promise<string> {
  const snapshot = await bounded(
    page.evaluate(() => {
      const named = window as {
        trybunFocusLog?: string[];
        trybunDescribe?: (node: Element | null) => string;
      };
      return {
        now: Math.round(performance.now()),
        timeOrigin: performance.timeOrigin,
        navigation:
          (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)
            ?.type ?? null,
        url: location.href,
        activeElement: named.trybunDescribe?.(document.activeElement) ?? null,
        hasFocus: document.hasFocus(),
        visibilityState: document.visibilityState,
        log: named.trybunFocusLog ?? null,
      };
    }),
    1000,
  );
  // Sampled every 100 ms for 2 s, after up to 1 s to reach the control: the first time the control
  // is focused and focus-visible again.
  const recovered = await bounded(
    control.evaluate(
      (element) =>
        new Promise<number | null>((resolve) => {
          const start = performance.now();
          const sample = () => {
            if (document.activeElement === element && element.matches(':focus-visible')) {
              resolve(Math.round(performance.now() - start));
            } else if (performance.now() - start > 2000) {
              resolve(null);
            } else {
              setTimeout(sample, 100);
            }
          };
          sample();
        }),
      undefined,
      { timeout: 1000 },
    ),
    3500,
  );
  return JSON.stringify({ page: snapshot, recovered });
}

/**
 * The colours of the visible elements of the page that are no value of a `--trybun-*` token
 * (an allow-list), with their element and property. It runs in the page (`evaluate`), so it uses
 * nothing from outside its body.
 */
function foreignColours(): string[] {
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
      if (style[`border${side}Style`] !== 'none' && parseFloat(style[`border${side}Width`]) > 0) {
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
}

test('the Keycloak sign-in pages load the files of the theme by their content-hashed names (#690)', async ({
  openKeycloak,
}) => {
  // Keycloak's resource URLs change only with a Keycloak upgrade and browsers keep a file for 30
  // days, so every file of the theme `trybun` carries its content hash in its name.
  const page = await openKeycloak(PAGES[0]!);
  const urls = await page.evaluate(() => [
    ...new Set([
      ...[...document.querySelectorAll<HTMLLinkElement>('link[href]')].map((link) => link.href),
      ...[...document.querySelectorAll<HTMLScriptElement>('script[src]')].map(
        (script) => script.src,
      ),
      ...performance.getEntriesByType('resource').map((entry) => entry.name),
    ]),
  ]);
  // keycloak.v2's own files (`css/styles.css`, `js/passwordVisibility.js`, …) are served under the
  // theme's path too; the theme's files are those of the generator.
  const ownFiles = urls.filter((url) =>
    /\/login\/trybun\/(?:css|js|fonts|img)\/(?:trybun|manrope|favicon)[^/]*$/.test(url),
  );
  // Both Manrope files: the page is Polish, so the latin-ext range is used too.
  expect(
    ownFiles
      .map((url) => url.replace(/^.*\/login\/trybun\//, '').replace(/\.[0-9a-f]{10}\./, '.'))
      .sort(),
  ).toEqual([
    'css/trybun-tokens.css',
    'css/trybun.css',
    'fonts/manrope-latin-ext-wght-normal.woff2',
    'fonts/manrope-latin-wght-normal.woff2',
    'img/favicon.ico',
    'img/trybun-logo.svg',
    'js/trybun-accessibility.js',
    'js/trybun-title-data.js',
    'js/trybun-title.js',
  ]);
  for (const url of ownFiles) {
    expect(url, 'a file of the theme without its content hash').toMatch(
      /\.[0-9a-f]{10}\.[a-z0-9]+$/,
    );
    expect((await page.request.get(url)).status(), url).toBe(200);
  }
  // contentHashPattern: Keycloak serves a hashed file under another resource version (a page cached
  // before an upgrade) as it is, and redirects only its own unhashed files to the current version.
  const otherVersion = (url: string) =>
    url.replace(/\/resources\/[0-9a-z]{5}\//, '/resources/zzzzz/');
  const hashed = ownFiles.find((url) => url.endsWith('.css'))!;
  const parent = urls.find((url) => url.endsWith('/login/trybun/css/styles.css'))!;
  expect((await page.request.get(otherVersion(hashed), { maxRedirects: 0 })).status()).toBe(200);
  expect((await page.request.get(otherVersion(parent), { maxRedirects: 0 })).status()).toBe(307);
});

for (const reachablePage of PAGES) {
  test.describe(`the Keycloak ${reachablePage.name} page`, () => {
    for (const locale of ALL_LOCALES) {
      test(`shows the texts of @trybun/i18n (${locale})`, async ({ openKeycloak }) => {
        const page = await openKeycloak(reachablePage, { locale });
        const texts = reachablePage.texts(messagesOf(locale).keycloak.login);

        if (texts.heading !== undefined) {
          await expect(page.getByRole('heading', { level: 1 })).toHaveText(texts.heading);
        }
        for (const name of texts.fields ?? []) {
          await expect(page.getByRole('textbox', { name, exact: true })).toBeVisible();
        }
        for (const name of texts.buttons) {
          await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
        }
        for (const name of texts.links ?? []) {
          await expect(page.getByRole('link', { name, exact: true })).toBeVisible();
        }
        for (const notice of texts.notices ?? []) {
          await expect(page.getByText(notice, { exact: true })).toBeVisible();
        }
        if (texts.instruction !== undefined) {
          const instruction = page.getByText(texts.instruction, { exact: true });
          const field = page.getByRole('textbox').first();
          const [above, below] = await Promise.all([
            instruction.boundingBox(),
            field.boundingBox(),
          ]);
          expect((above?.y ?? Infinity) + (above?.height ?? 0)).toBeLessThanOrEqual(below?.y ?? 0);
        }
        if (texts.fieldDescription !== undefined) {
          await expect(page.getByRole('textbox').first()).toHaveAccessibleDescription(
            texts.fieldDescription,
          );
        }
      });

      test(`has the title of its heading, as the application's pages (${locale})`, async ({
        openKeycloak,
      }) => {
        const page = await openKeycloak(reachablePage, { locale });
        const { app, keycloak } = messagesOf(locale);
        // The heading of the catalogue where the page has one of its own, so a title the script
        // builds from a changed heading fails; Keycloak's own heading otherwise.
        const heading =
          reachablePage.texts(keycloak.login).heading ??
          (await page.getByRole('heading', { level: 1 }).textContent())?.trim() ??
          '';
        expect(heading).not.toBe('');
        await expect(page).toHaveTitle(
          app.titlePart.replace('{part}', heading).replace('{rest}', app.title),
        );
      });

      test(`shows the colours, the font and the mark of Trybun (${locale})`, async ({
        openKeycloak,
      }) => {
        const page = await openKeycloak(reachablePage, { locale });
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
        expect(styles.mark).toMatch(/\/img\/trybun-logo\.[0-9a-f]{10}\.svg/);
        expect(styles.markWidth, 'the brand minimum of the mark').toBeGreaterThanOrEqual(80);
      });
    }

    test('uses only the colours of Trybun', async ({ openKeycloak }) => {
      const page = await openKeycloak(reachablePage);
      expect(await page.evaluate(foreignColours), 'colours that are no token of Trybun').toEqual(
        [],
      );

      // Keycloak disables the submit button while the form is sent (`onsubmit` of login.ftl and
      // login-otp.ftl): a disabled button keeps the colours of its kind at half opacity.
      await page.evaluate(() => {
        for (const button of document.querySelectorAll('button')) button.disabled = true;
      });
      expect(await page.evaluate(foreignColours), 'colours of disabled buttons').toEqual([]);
      const submit = page.locator('button[type=submit]').first();
      const disabled = await submit.evaluate((element) => {
        const probe = document.createElement('div');
        probe.style.color = getComputedStyle(document.documentElement).getPropertyValue(
          '--trybun-primary',
        );
        document.body.append(probe);
        const primary = getComputedStyle(probe).color;
        probe.remove();
        const style = getComputedStyle(element);
        return { background: style.backgroundColor, opacity: style.opacity, primary };
      });
      expect(disabled.background, 'a disabled filled button keeps its fill').toBe(disabled.primary);
      expect(disabled.opacity, 'at half opacity').toBe('0.5');
    });

    test('gives every control the target size and its fields a 3:1 boundary', async ({
      openKeycloak,
    }, testInfo) => {
      const page = await openKeycloak(reachablePage);
      const minimum = minimumTargetSize(testInfo);
      const controls = page.locator(
        '.pf-v5-c-form-control, .pf-v5-c-button, .pf-v5-c-login__main a:not(.pf-v5-c-button, p a)',
      );
      for (const control of await controls.all()) {
        if (!(await control.isVisible())) continue;
        // A button with no visible text (an icon: the password toggle, "Restart sign-in") is a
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
      // The box of a field clips the field inside, whose square corners and own background (a
      // select, the autofill colour of a browser) would cover its rounded corners.
      for (const box of await page.locator('.pf-v5-c-form-control:not(.pf-m-readonly)').all()) {
        expect(
          await box.evaluate((element) => getComputedStyle(element).overflow),
          'a field box clips its field',
        ).toMatch(/^(clip|hidden)$/);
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
    });

    test('shows the focus of each kind of control', async ({ openKeycloak }) => {
      const page = await openKeycloak(reachablePage);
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
            hostOutlineOffset: host.outlineOffset,
            // In a joined group (a field and its button), the focused part above its neighbours.
            aboveNeighbours: (() => {
              const item = element.closest('.pf-v5-c-input-group__item');
              if (item === null) return true;
              const zIndex = (node: Element) => Number(getComputedStyle(node).zIndex) || 0;
              return [...item.parentElement!.children]
                .filter((sibling) => sibling !== item)
                .every((sibling) => zIndex(item) > zIndex(sibling));
            })(),
          };
        });
        const focus = { kind, ...styles };
        expect(focus.aboveNeighbours, `${kind}: above the other parts of its group`).toBe(true);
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
            // A gap, unlike a link: the field has no padding, so a ring right around would touch it.
            expect(focus.hostOutlineOffset, 'read-only field: after a gap').toBe(tokens.offset);
            break;
          }
          case 'link': {
            expect(focus.outline, `${focus.kind}: a 2 px ring`).toBe(`solid 2px ${tokens.ring}`);
            expect(focus.outlineOffset, 'link: right around it, as TextLink').toBe('0px');
            break;
          }
          default: {
            throw new Error(`A control of no known kind: ${focus.kind}`);
          }
        }
        checked.add(focus.kind);
      }
      expect([...checked].toSorted(), 'the kinds of control of the page').toEqual(
        [...reachablePage.focusKinds].toSorted(),
      );
    });

    test('stays light under a dark system setting', async ({ openKeycloak }) => {
      const page = await openKeycloak(reachablePage, { colorScheme: 'dark' });
      await expect(page.locator('html')).not.toHaveClass(/pf-v5-theme-dark/);
      await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'light');
      const background = await page.evaluate(() => {
        const probe = document.createElement('div');
        probe.style.color = getComputedStyle(document.documentElement).getPropertyValue(
          '--trybun-sunken',
        );
        document.body.append(probe);
        const sunken = getComputedStyle(probe).color;
        probe.remove();
        return { body: getComputedStyle(document.body).backgroundColor, sunken };
      });
      expect(background.body, 'the light page background').toBe(background.sunken);
    });

    test('shows the focus outline in forced colours only on the focused control', async ({
      openKeycloak,
    }, testInfo) => {
      test.skip(
        !forcesColours(testInfo.project.name),
        'Playwright forces colours in Chromium only',
      );
      const page = await openKeycloak(reachablePage, { forcedColors: 'active' });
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
      const covered = new Set<string>();
      for (const control of await focusableControls(page)) {
        await focusFromKeyboard(page, control);
        const kind = await control.evaluate(focusKindOf);
        covered.add(kind);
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
      expect([...covered].toSorted(), 'the kinds of control of the page').toEqual(
        [...reachablePage.focusKinds].toSorted(),
      );
      // At rest no control shows an outline.
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      expect(await outlined(), 'no outline at rest').toEqual([]);
    });

    test('has no serious accessibility violations', async ({ openKeycloak }) => {
      const page = await openKeycloak(reachablePage);
      expect(await seriousViolations(page)).toEqual([]);
    });
  });
}
