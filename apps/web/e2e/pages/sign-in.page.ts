import { expect, type Page } from '@playwright/test';
import { messagesOf } from '../locales.js';
import { SEEDED_OTP_SECRET, totp, TOTP_PERIOD_MS } from '../totp.js';

/** The texts of the theme `trybun` (`keycloak.login`) of the English login screen of the tests. */
const LOGIN = messagesOf('en').keycloak.login;

/** The Keycloak login screen the sign-in redirect leads to (§14.4). */
export class SignInPage {
  constructor(private readonly page: Page) {}

  /** Signs in with a seeded team account: password, then the one-time code (§7.4). */
  async signIn(email: string, password = 'trybun'): Promise<void> {
    await this.page.getByLabel(LOGIN.email).fill(email);
    await this.page.getByLabel('Password', { exact: true }).fill(password);
    await this.page.getByRole('button', { name: LOGIN.doLogIn, exact: true }).click();
    await this.enterOneTimeCode();
  }

  /** Signs in with a seeded end user: the password only, end users have no second factor (§7.4). */
  async signInWithPassword(email: string, password = 'trybun'): Promise<void> {
    await this.page.getByLabel(LOGIN.email).fill(email);
    await this.page.getByLabel('Password', { exact: true }).fill(password);
    await this.page.getByRole('button', { name: LOGIN.doLogIn, exact: true }).click();
    await expect(
      this.page.getByRole('button', { name: /^(Account menu|Menu konta)$/ }),
    ).toBeVisible();
  }

  /**
   * Keycloak accepts a one-time code only once, so a sign-in right after the previous one (a
   * repeated local run) waits for the next code.
   */
  private async enterOneTimeCode(): Promise<void> {
    const rejection = this.page.getByText('Invalid authenticator code.');
    // The application shell after the sign-in, in the language of the account (§13.1).
    const signedIn = this.page.getByRole('button', { name: /^(Account menu|Menu konta)$/ });
    await this.submitCode();
    await expect(signedIn.or(rejection)).toBeVisible();
    if (await rejection.isVisible()) {
      await this.page.waitForTimeout(TOTP_PERIOD_MS - (Date.now() % TOTP_PERIOD_MS));
      await this.submitCode();
    }
  }

  private async submitCode(): Promise<void> {
    await this.page.getByLabel('One-time code').fill(totp(SEEDED_OTP_SECRET));
    await this.page.getByRole('button', { name: LOGIN.doLogIn, exact: true }).click();
  }
}
