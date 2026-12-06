import { expect, type Locator, type Page } from '@playwright/test';
import type { Messages } from '@trybun/i18n/catalogues';
import { ALL_LOCALES, messagesOf } from '../locales.js';

/** A text in any language of the catalogues, from `keycloak.login`; `whole` anchors it. */
function inAnyLanguage(
  pick: (login: Messages['keycloak']['login']) => string,
  { whole = true } = {},
): RegExp {
  const texts = ALL_LOCALES.map((locale) =>
    pick(messagesOf(locale).keycloak.login).replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`),
  );
  const alternatives = `(${texts.join('|')})`;
  return new RegExp(whole ? `^${alternatives}$` : alternatives);
}

/**
 * The names of the controls and notices of the Keycloak sign-in pages in every language of the
 * catalogues: the texts the theme `trybun` overrides from `keycloak.login` of `@trybun/i18n`
 * (#694), the others from the messages of Keycloak 26.8.2 (`theme/base/login/messages`). A
 * Keycloak update that changes one of its own fails the test that uses it.
 */
const TEXT = {
  email: inAnyLanguage((login) => login.email),
  password: /^(Password|Hasło)$/,
  oneTimeCode: /^(One-time code|Kod jednorazowy)$/,
  signIn: inAnyLanguage((login) => login.doLogIn),
  sendResetLink: inAnyLanguage((login) => login.doSendResetLink),
  passwordNew: inAnyLanguage((login) => login.passwordNew),
  forgotPassword: inAnyLanguage((login) => login.doForgotPassword),
  emailSent: inAnyLanguage((login) => login.emailSentMessage, { whole: false }),
} as const;

/**
 * The Keycloak sign-in pages the design-system checks reach (`keycloak-theme.spec.ts`), in either
 * language. `SignInPage` signs the seeded accounts in; this one only opens the pages.
 */
export class KeycloakPage {
  constructor(private readonly page: Page) {}

  private get username(): Locator {
    return this.page.getByRole('textbox', { name: TEXT.email });
  }

  private get password(): Locator {
    return this.page.getByRole('textbox', { name: TEXT.password });
  }

  private get signIn(): Locator {
    return this.page.getByRole('button', { name: TEXT.signIn });
  }

  /** The login page, through the sign-in redirect of the application. */
  async open(): Promise<void> {
    await this.page.goto('/');
    await this.page.waitForURL(/\/auth\/realms\/trybun\/protocol\/openid-connect\/auth/);
    await expect(this.signIn).toBeVisible();
  }

  /** The login page with the error of an account that does not exist. */
  async submitUnknownAccount(email: string, password: string): Promise<void> {
    await this.username.fill(email);
    await this.password.fill(password);
    await this.signIn.click();
    await expect(this.username).toHaveAttribute('aria-invalid', 'true');
  }

  /** The page that asks for the account whose password to reset. */
  async openPasswordReset(): Promise<void> {
    await this.page.getByRole('link', { name: TEXT.forgotPassword }).click();
    await expect(this.page.getByRole('button', { name: TEXT.sendResetLink })).toBeVisible();
  }

  /** The password-reset page with the error of an empty field. */
  async submitEmptyPasswordReset(): Promise<void> {
    await this.page.getByRole('button', { name: TEXT.sendResetLink }).click();
    await expect(this.username).toHaveAttribute('aria-invalid', 'true');
  }

  /** The notice that the e-mail is on its way, which Keycloak shows for any account. */
  async requestPasswordReset(email: string): Promise<void> {
    await this.username.fill(email);
    await this.page.getByRole('button', { name: TEXT.sendResetLink }).click();
    await expect(this.page.getByText(TEXT.emailSent)).toBeVisible();
  }

  /** The new password page of Keycloak, from the link of a password-reset e-mail. */
  async openPasswordUpdate(link: string): Promise<void> {
    await this.page.goto(link);
    await expect(this.page.getByRole('textbox', { name: TEXT.passwordNew })).toBeVisible();
  }

  /** The one-time code page after the password of an account with a second factor. */
  async submitPassword(email: string, password: string): Promise<void> {
    await this.username.fill(email);
    await this.password.fill(password);
    await this.signIn.click();
    await expect(this.page.getByRole('textbox', { name: TEXT.oneTimeCode })).toBeVisible();
  }
}
