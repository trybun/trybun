import { expect, test } from '@playwright/test';
import { createEndUser } from './end-user-account.js';
import { ALL_LOCALES, messagesOf } from './locales.js';
import { firstLink, waitForEmail } from './mailpit.js';
import { KeycloakPage } from './pages/keycloak.page.js';

/**
 * The e-mails of Keycloak in Trybun's design system (change specification
 * 2026-12-05-keycloak-sign-in-theme.md, point 14): the password-reset e-mail of an account of its
 * own, read from Mailpit, in the language of the account. Its link leads to the new password page,
 * which `keycloak-theme.spec.ts` checks like the other sign-in pages.
 */
test.describe('the password-reset e-mail of Keycloak', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const locale of ALL_LOCALES) {
    test(`comes in Trybun's layout and texts (${locale})`, async ({ page, baseURL }) => {
      test.skip(
        test.info().project.name !== 'desktop',
        'The e-mail does not depend on the device.',
      );
      const email = await createEndUser(baseURL ?? '', { language: locale, label: 'reset-e-mail' });
      const since = new Date(Date.now() - 1000);
      const keycloak = new KeycloakPage(page);
      await keycloak.open();
      await keycloak.openPasswordReset();
      await keycloak.requestPasswordReset(email);

      const message = await waitForEmail(email, { since });
      const texts = messagesOf(locale).keycloak.email;
      expect(message.subject).toBe(texts.passwordResetSubject);
      expect(message.html).toContain(`<html lang="${locale}" dir="ltr"`);
      expect(message.html).toMatch(/border-top: 4px solid #[0-9a-f]{6};/);

      // The e-mail as a client shows it, on a phone: the mark loads, the footer names why it came,
      // and the long link (an action token) does not widen the e-mail.
      await page.setViewportSize({ width: 390, height: 800 });
      await page.setContent(message.html, { waitUntil: 'load' });
      const mark = page.getByRole('img', { name: 'Trybun' });
      await expect(mark).toBeVisible();
      expect(await mark.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(352);
      await expect(
        page.getByText(texts.emailFooterReason.replace('{0}', 'Trybun'), { exact: true }),
      ).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        390,
      );

      // The link opens the new password page of the same account.
      await keycloak.openPasswordUpdate(firstLink(message));
    });
  }
});
