import type { Page } from '@playwright/test';

/**
 * The sign-in sets the language of the account (§13.1), Polish for the demo accounts; the tests
 * read the texts in the language of the browser, so a fresh sign-in drops the language cookie and
 * loads the page again – as the stored states of `auth.setup.ts` keep none.
 */
export async function useLanguageOfBrowser(page: Page): Promise<void> {
  await page.context().clearCookies({ name: 'NEXT_LOCALE' });
  await page.reload();
}
