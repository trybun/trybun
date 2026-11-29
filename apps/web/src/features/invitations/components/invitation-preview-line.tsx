'use client';

import type { InvitationPreview } from '@trybun/contracts/invitations';
import { Text } from '@trybun/ui/components/text';
import { useTranslations } from 'next-intl';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { QueryErrorAlert } from '../../app-shell/components/query-error-alert.js';
import { StatusText } from '../../app-shell/components/status-text.js';

/**
 * The line under an invitation form that says what sending will do, as the API decides it (§7.4):
 * an invitation link, perhaps joining the organization of the address's domain (§7.3), the
 * access granted directly, or the reason of a refusal. A refused check (`429`) says when to try
 * again without **Reload page**, which would close the dialog and drop the form: the next change
 * of the form checks again (#433); `h3` under the title of the dialog.
 */
export function InvitationPreviewLine({
  preview,
  error,
  isChecking,
}: {
  preview: InvitationPreview | undefined;
  error: Error | null;
  isChecking: boolean;
}) {
  const t = useTranslations('invitations.preview');
  const errorMessage = useErrorMessage();
  if (error !== null) {
    return (
      <QueryErrorAlert
        error={error}
        message={errorMessage(error)}
        headingLevel={3}
        offersReload={false}
      />
    );
  }
  if (isChecking) {
    return <StatusText>{t('checking')}</StatusText>;
  }
  if (preview === undefined) {
    return null;
  }
  return (
    <Text role="status" variant="body-strong">
      {preview.outcome === 'grant'
        ? t('grant')
        : preview.organization === null
          ? t('invite')
          : t('join', { name: preview.organization.name })}
    </Text>
  );
}
