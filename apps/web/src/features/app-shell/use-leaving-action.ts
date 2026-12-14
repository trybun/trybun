'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { confirmLeaving, stopLeaving } from '../../lib/forms/use-unsaved-changes.js';

/** The state of an action of this page that leaves it, e.g. a sign-out or a redirect to sign in. */
export type LeavingState = 'idle' | 'pending' | 'failed';

/**
 * Runs an action that leaves the page by itself – a sign-out or a sign-in of Auth.js, which set
 * the address of the next page (§18.5 "A pending action", #425, #764).
 *
 * Typed text that would be lost is asked about first, in the page's own question (`confirmLeaving`
 * of the unsaved-changes guard): the browser's question after the action would let the person stay
 * on a page the action has already changed (review of #765).
 *
 * The state is `pending` from the confirmed press until the page has left – the promise of the
 * action settles when it has set the next address, while this page is still shown, so the state
 * stays `pending` after it –; a second press meanwhile does nothing. An action that rejects – the
 * network, an error page instead of the answer, a failed load of a module – makes the state
 * `failed`, so the control takes a press again, and calls `onFailed` once, for the place to say
 * so; a failure of the network is no error of the application, so nothing is reported. A page that
 * the browser shows again from its back-forward cache (`pageshow` with `persisted`) starts `idle`.
 */
export function useLeavingAction<Args extends unknown[]>(
  action: (...args: Args) => Promise<unknown>,
  { onFailed }: { onFailed?: () => void } = {},
): { state: LeavingState; run: (...args: Args) => void } {
  const [state, setState] = useState<LeavingState>('idle');
  // A press is under way: the state of the render may lag behind a double click.
  const isUnderWay = useRef(false);
  // The latest callbacks, so a press runs and reports through the ones of its render.
  const latest = useRef({ action, onFailed });
  useEffect(() => {
    latest.current = { action, onFailed };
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

  // The arguments of the press – e.g. the way of a sign-in – reach the action, which runs only when
  // the press is taken.
  const run = useCallback((...args: Args) => {
    if (isUnderWay.current) {
      return;
    }
    confirmLeaving(() => {
      isUnderWay.current = true;
      setState('pending');
      const { action: leave } = latest.current;
      void (async () => {
        try {
          await leave(...args);
        } catch {
          isUnderWay.current = false;
          stopLeaving();
          setState('failed');
          latest.current.onFailed?.();
        }
      })();
    });
  }, []);

  return { state, run };
}
