'use client';

import { type LeavingState, useLeavingAction } from '../app-shell/use-leaving-action.js';

/** The state of a sign-out started from this page. */
export type SignOutState = LeavingState;

/** Ends the web session and the Keycloak session, then leaves the page (§7.4). */
async function signOutOfSession(): Promise<void> {
  // Auth.js is loaded only on the press: every byte the shell requests before its first paint
  // counts towards the simulated LCP of §2.9 (#72).
  const { signOut } = await import('next-auth/react');
  await signOut({ callbackUrl: '/' });
}

/**
 * Signs out through Auth.js: pending from the confirmed press until the page has left, `failed`
 * with `onFailed` once when it fails, asking about unsaved text first (`useLeavingAction`, #425).
 */
export function useSignOut({ onFailed }: { onFailed?: () => void } = {}): {
  state: SignOutState;
  signOut: () => void;
} {
  const { state, run } = useLeavingAction(signOutOfSession, { onFailed });
  return { state, signOut: run };
}
