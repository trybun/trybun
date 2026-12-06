import { expect, type Locator, type Page } from '@playwright/test';

/**
 * The names of the controls and notices of the Keycloak sign-in pages in both languages of the
 * catalogues, from the messages of Keycloak 26.8.2 (`theme/base/login/messages`), which the theme
 * `trybun` does not override. A Keycloak update that changes one fails the test that uses it.
 */
const TEXT = {
  username: /^(Username or email|Nazwa użytkownika lub e-mail)$/,
  password: /^(Password|Hasło)$/,
  oneTimeCode: /^(One-time code|Kod jednorazowy)$/,
  signIn: /^(Sign In|Logowanie)$/,
  submit: /^(Submit|Zatwierdź)$/,
  forgotPassword: /^(Forgot Password\?|Nie pamiętasz hasła\?)$/,
  emailSent:
    /You should receive an email shortly with further instructions\.|Powinieneś otrzymywać wkrótce pocztę z dalszymi instrukcjami\./,
} as const;

/**
 * The Keycloak sign-in pages the design-system checks reach (`keycloak-theme.spec.ts`), in either
 * language. `SignInPage` signs the seeded accounts in; this one only opens the pages.
 */
export class KeycloakPage {
  constructor(private readonly page: Page) {}

  private get username(): Locator {
    return this.page.getByRole('textbox', { name: TEXT.username });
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
    await expect(this.page.getByRole('button', { name: TEXT.submit })).toBeVisible();
  }

  /** The notice that the e-mail is on its way, which Keycloak shows for any account. */
  async requestPasswordReset(email: string): Promise<void> {
    await this.username.fill(email);
    await this.page.getByRole('button', { name: TEXT.submit }).click();
    await expect(this.page.getByText(TEXT.emailSent)).toBeVisible();
  }

  /** The one-time code page after the password of an account with a second factor. */
  async submitPassword(email: string, password: string): Promise<void> {
    await this.username.fill(email);
    await this.password.fill(password);
    await this.signIn.click();
    await expect(this.page.getByRole('textbox', { name: TEXT.oneTimeCode })).toBeVisible();
  }
}
