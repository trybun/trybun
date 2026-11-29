'use client';

import { languageSchema } from '@trybun/contracts/users';
import { useLocale, useTranslations } from 'next-intl';
import { useLocationHash } from '../../../lib/browser/use-location-hash.js';
import type { IdentityProvider } from '../../sessions/keycloak-sign-in.js';
import { invitationTokenOf, readPendingAcceptance } from '../acceptance-state.js';
import { ContinueAcceptance } from './continue-acceptance.js';
import { InvitationMessage } from './invitation-message.js';
import { InvitationOffer } from './invitation-offer.js';
import { StatusText } from '../../app-shell/components/status-text.js';

/**
 * The acceptance page of an invitation (ADR 0009): a link opened with its token in the fragment
 * shows the invitation and the ways to accept it; back from a sign-in started here, the step kept
 * in the tab's `sessionStorage` continues the acceptance. Without either, the link is invalid.
 */
export function InvitationAcceptance({
  endUserProviders,
}: {
  /** The configured Microsoft and Google sign-ins of end users. */
  endUserProviders: readonly IdentityProvider[];
}) {
  const t = useTranslations('invitations.acceptance');
  const language = languageSchema.parse(useLocale());
  const hash = useLocationHash();
  if (hash === undefined) {
    return <StatusText reading>{t('checking')}</StatusText>;
  }
  const token = invitationTokenOf(hash);
  if (token !== undefined) {
    return (
      <InvitationOffer
        key={token}
        token={token}
        language={language}
        endUserProviders={endUserProviders}
      />
    );
  }
  const pending = readPendingAcceptance(window.sessionStorage);
  if (pending !== undefined) {
    return <ContinueAcceptance pending={pending} language={language} />;
  }
  return <InvitationMessage title={t('invalidTitle')}>{t('noToken')}</InvitationMessage>;
}
