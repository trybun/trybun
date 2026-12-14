'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { InvitationToAccept } from '@trybun/contracts/invitations';
import type { Language } from '@trybun/contracts/users';
import { Button } from '@trybun/ui/components/button';
import { ErrorText } from '@trybun/ui/components/error-text';
import { Separator } from '@trybun/ui/components/separator';
import { StatusText } from '@trybun/ui/components/status-text';
import { Text } from '@trybun/ui/components/text';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { isRateLimited } from '../../../lib/errors/api-error.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { RateLimitedAlert } from '../../app-shell/components/rate-limited-alert.js';
import { useLeavingAction } from '../../app-shell/use-leaving-action.js';
import type { IdentityProvider } from '../../sessions/keycloak-sign-in.js';
import { signInToContinue } from '../acceptance-sign-in.js';
import { clearPendingAcceptance } from '../acceptance-state.js';
import { useAcceptInvitation } from '../mutations.js';
import { invitationTokenVerificationQueryOptions } from '../queries.js';
import { InvitationMessage } from './invitation-message.js';
import { InvitationSummary } from './invitation-summary.js';
import { PasswordAcceptanceForm } from './password-acceptance-form.js';

/** The names of the providers, which are brands and not translated. */
const PROVIDER_NAMES: Record<IdentityProvider, string> = {
  github: 'GitHub',
  microsoft: 'Microsoft',
  google: 'Google',
};

/**
 * A link opened on the acceptance page (ADR 0009): checks the token, shows the invitation and the
 * ways to accept it – for a team member GitHub only; for an end user a password and the
 * configured Microsoft and Google providers; for a further link of an active account the sign-in
 * to that account. A used, expired, revoked or replaced link gets its message instead.
 */
export function InvitationOffer({
  token,
  language,
  endUserProviders,
}: {
  token: string;
  language: Language;
  endUserProviders: readonly IdentityProvider[];
}) {
  const t = useTranslations('invitations.acceptance');
  const errorMessage = useErrorMessage();
  const queryClient = useQueryClient();
  const verification = useQuery(invitationTokenVerificationQueryOptions(browserApiClient, token));

  if (isRateLimited(verification.error)) {
    // Only a temporary limit, never an invalid invitation (#433); `h2` under the `h1` of the page.
    // **Reload page** keeps the token in the fragment of the address.
    return <RateLimitedAlert error={verification.error} headingLevel={2} />;
  }
  if (verification.isError) {
    return (
      <InvitationMessage title={t('invalidTitle')}>
        {errorMessage(verification.error)}
      </InvitationMessage>
    );
  }
  if (verification.data === undefined) {
    return <StatusText reading>{t('checking')}</StatusText>;
  }
  const invitation = verification.data;
  return (
    <div className="flex flex-col gap-6">
      <InvitationSummary invitation={invitation} />
      <Separator />
      <AcceptanceMethods
        token={token}
        invitation={invitation}
        language={language}
        endUserProviders={endUserProviders}
        onTokenRejected={() =>
          void queryClient.invalidateQueries({
            queryKey: invitationTokenVerificationQueryOptions(browserApiClient, token).queryKey,
          })
        }
      />
    </div>
  );
}

function AcceptanceMethods({
  token,
  invitation,
  language,
  endUserProviders,
  onTokenRejected,
}: {
  token: string;
  invitation: InvitationToAccept;
  language: Language;
  endUserProviders: readonly IdentityProvider[];
  onTokenRejected: () => void;
}) {
  const t = useTranslations('invitations.acceptance');
  // The way the person chose: a provider, or the sign-in of the account (`undefined`).
  const [chosen, setChosen] = useState<IdentityProvider | undefined>(undefined);
  // The acceptance with a password, here so that each way of the offer disables the others while
  // it runs: the token is used once, and two ways at once would race for it (review of #767).
  const accept = useAcceptInvitation();
  const isAccepting = accept.isPending || accept.isSuccess;
  // The offer stays while the sign-in opens: the pressed button is pending with its label, the
  // other ways take no press, and a failure is said under them, so the person can try again
  // (#764). The choice is set when the press is taken, with the action itself.
  const redirect = useLeavingAction(async (provider: IdentityProvider | undefined) => {
    setChosen(provider);
    try {
      await signInToContinue(
        { step: 'accept', token, provider, signIns: 0 },
        {
          locale: language,
          // A provider creates the Keycloak user of a new account only from an invitation.
          isInvitation: invitation.accountState === 'invited',
          ...(provider === undefined ? { loginHint: invitation.email } : {}),
        },
      );
    } catch (error) {
      // The step kept for the return from the sign-in must not outlive a sign-in that never
      // opened, or a later visit of the page would continue it (review of #767).
      clearPendingAcceptance(window.sessionStorage);
      throw error;
    }
  });
  const isRedirecting = redirect.state === 'pending';
  /** The pending state of the button of `provider`, and the others disabled meanwhile. */
  const pendingOf = (provider: IdentityProvider | undefined) => ({
    pending: isRedirecting && chosen === provider,
    pendingMessage: t('redirecting'),
    disabled: (isRedirecting && chosen !== provider) || isAccepting,
  });
  const signIn = (provider: IdentityProvider | undefined) => {
    if (!isAccepting) {
      redirect.run(provider);
    }
  };
  const failure = redirect.state === 'failed' ? <ErrorText>{t('redirectFailed')}</ErrorText> : null;
  if (invitation.accountState === 'active') {
    // A further link of an existing account: only its own session accepts it (§7.4).
    return (
      <div className="flex flex-col gap-4">
        <Text variant="body-reading" className="text-muted-foreground">
          {t('activeIntro')}
        </Text>
        <Button
          className="w-full md:w-fit"
          {...pendingOf(undefined)}
          onClick={() => signIn(undefined)}
        >
          {t('signInToAccept')}
        </Button>
        {failure}
      </div>
    );
  }
  if (invitation.kind === 'team') {
    return (
      <div className="flex flex-col gap-4">
        <Text variant="body-reading" className="text-muted-foreground">
          {t('teamIntro')}
        </Text>
        <ProviderButton
          provider="github"
          {...pendingOf('github')}
          onClick={() => signIn('github')}
        />
        {failure}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <PasswordAcceptanceForm
        token={token}
        email={invitation.email}
        language={language}
        onTokenRejected={onTokenRejected}
        accept={accept}
        isOtherWayUnderWay={isRedirecting}
      />
      {endUserProviders.length > 0 && (
        <>
          <div className="flex items-center gap-3 type-body text-muted-foreground">
            <Separator className="flex-1" />
            {t('or')}
            <Separator className="flex-1" />
          </div>
          <div className="flex flex-col gap-2 md:flex-row">
            {endUserProviders.map((provider) => (
              <ProviderButton
                key={provider}
                provider={provider}
                {...pendingOf(provider)}
                onClick={() => signIn(provider)}
              />
            ))}
          </div>
          {failure}
        </>
      )}
    </div>
  );
}

function ProviderButton({
  provider,
  pending,
  pendingMessage,
  disabled,
  onClick,
}: {
  provider: IdentityProvider;
  pending: boolean;
  pendingMessage: string;
  disabled: boolean;
  onClick: () => void;
}) {
  const t = useTranslations('invitations.acceptance');
  return (
    <Button
      variant="outline"
      className="w-full md:w-fit"
      pending={pending}
      pendingMessage={pendingMessage}
      disabled={disabled}
      onClick={onClick}
    >
      {t('continueWith', { provider: PROVIDER_NAMES[provider] })}
    </Button>
  );
}
