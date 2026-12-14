'use client';

import { Button } from '@trybun/ui/components/button';
import { Text } from '@trybun/ui/components/text';
import type { ComponentProps } from 'react';
import { useSignOut } from '../use-sign-out.js';

/**
 * Ends the web session and the Keycloak session, then returns to the start page. The main button
 * by default; `outline` where signing out is a secondary action, e.g. beside **Reload page** over
 * the rate limit (#384). Its texts come from the server component that renders it.
 *
 * From the press until the page has left it is a pending `Button` – the label stays, a spinner,
 * no second press – and the announcer of the page says `pendingMessage` ("Signing out…", #425). A
 * sign-out that fails is said by an alert under the button, which takes a press again.
 */
export function SignOutButton({
  label,
  pendingMessage,
  failedMessage,
  variant,
}: {
  label: string;
  pendingMessage: string;
  failedMessage: string;
  variant?: ComponentProps<typeof Button>['variant'];
}) {
  const { state, signOut } = useSignOut();
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        variant={variant}
        pending={state === 'pending'}
        pendingMessage={pendingMessage}
        onClick={signOut}
      >
        {label}
      </Button>
      {state === 'failed' && (
        <Text role="alert" className="text-destructive">
          {failedMessage}
        </Text>
      )}
    </div>
  );
}
