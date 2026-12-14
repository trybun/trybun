import { Notice } from '@trybun/ui/components/notice';
import { getTranslations } from 'next-intl/server';
import { SignOutButton } from './sign-out-button.js';

/**
 * Shown instead of the application shell when the API refuses the account of a valid sign-in
 * (`401`), e.g. after a deactivation whose Keycloak job has not run yet (§7.4): the person can only
 * sign out.
 */
export async function AccountDeactivatedNotice() {
  const t = await getTranslations('signIn');
  return (
    <main className="mx-auto max-w-lg p-4 pt-12">
      <Notice
        title={t('accountDeactivatedTitle')}
        action={
          <SignOutButton
            label={t('signOut')}
            pendingMessage={t('signingOut')}
            failedMessage={t('signOutFailed')}
          />
        }
      >
        {t('accountDeactivatedText')}
      </Notice>
    </main>
  );
}
