'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { StatusText } from '@trybun/ui/components/status-text';
import { useFocusWhenShown } from '@trybun/ui/hooks/use-focus-when-shown';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useLocationHash } from '../../../lib/browser/use-location-hash.js';
import { ApiError, isRateLimited } from '../../../lib/errors/api-error.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { QueryErrorAlert } from '../../app-shell/components/query-error-alert.js';
import { RateLimitedAlert } from '../../app-shell/components/rate-limited-alert.js';
import { setupQueryOptions, setupTokenVerificationQueryOptions } from '../queries.js';
import { setupTokenOf } from '../setup-link.js';
import { AdministratorForm } from './administrator-form.js';
import { SetupMessage } from './setup-message.js';

/** The token of the setup link, in the fragment of the address; `undefined` on the server. */
function useSetupToken(): string | undefined {
  const hash = useLocationHash();
  return hash === undefined ? undefined : setupTokenOf(hash);
}

/**
 * The first-run wizard (§15.6): checks the token of the setup link, then shows the one-step form
 * that creates the first Administrator; a used, expired or unknown token, or a system that is set
 * up, gets its message instead. Its own creation completes the setup too, so the success message
 * wins over the completed status until the page is reloaded. What replaces the form after its
 * submission – the success, or the message of a token refused meanwhile – takes the focus (§18
 * situation map, A7); a message shown when the page opens does not, as nothing was submitted.
 */
export function SetupWizard() {
  const t = useTranslations('setup');
  const errorMessage = useErrorMessage();
  const queryClient = useQueryClient();
  const token = useSetupToken();
  const [isCreated, setIsCreated] = useState(false);
  const { request: focusOutcome, target: outcome } = useFocusWhenShown<HTMLElement>();
  const setup = useQuery(setupQueryOptions(browserApiClient));
  const verification = useQuery({
    ...setupTokenVerificationQueryOptions(browserApiClient, token ?? ''),
    enabled: token !== undefined && token !== '' && setup.data?.status === 'available',
  });

  if (isCreated) {
    return (
      <SetupMessage ref={outcome} title={t('doneTitle')} signIn>
        {t('doneText')}
      </SetupMessage>
    );
  }
  const isCompleted =
    setup.data?.status === 'completed' ||
    (verification.error instanceof ApiError && verification.error.code === 'setup.completed');
  if (isCompleted) {
    return <SetupMessage ref={outcome} title={t('completedTitle')} signIn />;
  }
  if (setup.isError && setup.data === undefined) {
    // Without the status the token is never checked: the failure is shown instead of the check
    // (#433), a refusal with the wait – the status and the check share one limit (§14.4). A
    // failed refetch keeps the status read before, and the form with what was typed.
    return (
      <QueryErrorAlert error={setup.error} message={errorMessage(setup.error)} headingLevel={2} />
    );
  }
  if (isRateLimited(verification.error)) {
    // Only a temporary limit, never an invalid link (#433); `h2` under the `h1` of the page, as
    // the setup messages. **Reload page** keeps the token in the fragment of the address.
    return <RateLimitedAlert ref={outcome} error={verification.error} headingLevel={2} />;
  }
  if (token === '' || verification.isError) {
    return (
      <SetupMessage ref={outcome} title={t('invalidTitle')}>
        {t.rich('invalidText', {
          command: (chunks) => <code className="font-mono text-foreground">{chunks}</code>,
        })}
      </SetupMessage>
    );
  }
  if (verification.data === undefined || token === undefined) {
    return <StatusText reading>{t('checking')}</StatusText>;
  }
  return (
    <AdministratorForm
      token={token}
      setup={verification.data}
      onCreated={() => {
        setIsCreated(true);
        focusOutcome();
      }}
      onTokenRejected={() => {
        // The message comes with the status read again: the focus is asked for once the reading
        // has ended, so no request is left waiting for a message that never comes.
        void queryClient.invalidateQueries({ queryKey: ['setup'] }).then(focusOutcome);
      }}
    />
  );
}
