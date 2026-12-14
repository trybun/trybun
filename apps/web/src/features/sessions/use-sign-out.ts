'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { confirmLeaving, stopLeaving } from '../../lib/forms/use-unsaved-changes.js';

/** The state of a sign-out started from this page. */
export type SignOutState = 'idle' | 'pending' | 'failed';

/**
 * Signs out through Auth.js, which is loaded only on the press: every byte the shell requests
 * before its first paint counts towards the simulated LCP of §2.9 (#72). The sign-out ends the web
 * session and the Keycloak session, then leaves the page (§7.4).
 *
 * Typed text that would be lost is asked about first, in the page's own question (`confirmLeaving`
 * of the unsaved-changes guard): the browser's question after the session has ended would let the
 * person stay on a page without it (review of #765).
 *
 * The state is `pending` from the confirmed press – before Auth.js has loaded – until the page has
 * left: the promise of `signOut` settles when it has set the address of the next page, while this
 * one is still shown, so the state stays `pending` after it (§18.5 "A pending action", #425). A
 * second press while pending does nothing. A sign-out that fails – the network, an error page
 * instead of the answer of Auth.js, a failed load of its module – makes the state `failed`, so the
 * control takes a press again, and calls `onFailed` once, for the place to say so; a failure of
 * the network is no error of the application, so nothing is reported. A page that the browser
 * shows again from its back-forward cache after the sign-out (`pageshow` with `persisted`) starts
 * `idle`.
 */
export function useSignOut({ onFailed }: { onFailed?: () => void } = {}): {
  state: SignOutState;
  signOut: () => void;
} {
  const [state, setState] = useState<SignOutState>('idle');
  // A press is under way: the state of the render may lag behind a double click.
  const isUnderWay = useRef(false);
  // The latest callback, so a press reports through the one of its render.
  const failed = useRef(onFailed);
  useEffect(() => {
    failed.current = onFailed;
  });

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        isUnderWay.current = false;
        stopLeaving();
        setState('idle');
      }
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  const signOut = useCallback(() => {
    if (isUnderWay.current) {
      return;
    }
    confirmLeaving(() => {
      isUnderWay.current = true;
      setState('pending');
      void (async () => {
        try {
          const { signOut: signOutOfAuthJs } = await import('next-auth/react');
          await signOutOfAuthJs({ callbackUrl: '/' });
        } catch {
          isUnderWay.current = false;
          stopLeaving();
          setState('failed');
          failed.current?.();
        }
      })();
    });
  }, []);

  return { state, signOut };
}
