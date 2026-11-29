import 'server-only';
import { getTranslations } from 'next-intl/server';
import { requireSession } from '../../../lib/auth/session.js';
import { getEnv } from '../../../lib/env/env.js';
import { PageHeader } from '../../app-shell/components/page-header.js';
import { AccountSettingsForm } from './account-settings-form.js';

/**
 * The Account settings page (§13.1): the language and the time zone of the signed-in person, at
 * `/settings` for the team and `/portal/settings` for end users (Q17). The account comes from the
 * query the application shell prefetched.
 */
export async function AccountSettingsPage() {
  await requireSession();
  const t = await getTranslations('users.settings');
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title={t('title')} description={t('description')} />
      <AccountSettingsForm systemTimeZone={getEnv().defaultTimeZone} />
    </div>
  );
}
