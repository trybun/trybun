import { getTranslations } from 'next-intl/server';
import { Notice } from '../../app-shell/components/notice.js';

/**
 * Shown by the sign-in page while no Administrator exists (§15.6): no account could pass the
 * Keycloak sign-in yet, so the page points to the setup link instead.
 */
export async function SetupPendingNotice() {
  const t = await getTranslations('signIn');
  return (
    <main className="mx-auto max-w-lg p-4 pt-12">
      <Notice title={t('notSetUpTitle')}>
        {t.rich('notSetUpText', {
          command: (chunks) => <code className="font-mono text-foreground">{chunks}</code>,
        })}
      </Notice>
    </main>
  );
}
