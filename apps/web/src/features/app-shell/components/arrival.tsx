'use client';

import { Alert, AlertTitle } from '@trybun/ui/components/alert';
import { moveFocusTo } from '@trybun/ui/lib/move-focus';
import { CircleCheckIcon } from 'lucide-react';
import { usePathname } from 'next/navigation.js';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { type Arrival as ArrivalOfPage, takeArrival } from '../arrival.js';

/** How long the arrival waits for the page's heading, past its loading skeleton. */
const HEADING_WAIT_MS = 10_000;

const SKELETON = '[data-slot="skeleton-group"]';

// The banner shown, until the next navigation: a store outside React, so the record read once in
// an effect is shown by a render, and the server and the hydration render none.
let banner: ArrivalOfPage | null = null;
const listeners = new Set<() => void>();
// The banner goes with the shell that showed it; the remount of React's Strict Mode, at once,
// keeps it.
let pendingClear: number | undefined;

function showBanner(next: ArrivalOfPage | null) {
  if (banner !== next) {
    banner = next;
    for (const listener of listeners) {
      listener();
    }
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * The heading of the page that arrived: the one its header marks (`data-page-heading` of
 * `PageHeader`, the ticket's title, an organization's name – also under the `h1` of a layout), else
 * the page's `h1` (a notice in place of the page); never one of a loading skeleton, which the page
 * replaces.
 */
function pageHeading(main: HTMLElement): HTMLElement | null {
  if (main.querySelector(SKELETON) !== null) {
    return null;
  }
  return (
    main.querySelector<HTMLElement>('[data-page-heading]') ?? main.querySelector<HTMLElement>('h1')
  );
}

/**
 * Moves the focus to the heading of the page once it is on the page, past a loading skeleton, and
 * gives up after a while or when the person navigates on. Returns the clean-up.
 */
function focusHeadingOnArrival(main: HTMLElement): () => void {
  const heading = pageHeading(main);
  if (heading !== null) {
    moveFocusTo(heading);
    return () => {};
  }
  const observer = new MutationObserver(() => {
    const found = pageHeading(main);
    if (found !== null) {
      observer.disconnect();
      window.clearTimeout(timeout);
      moveFocusTo(found);
    }
  });
  observer.observe(main, { childList: true, subtree: true });
  // Read by the observer only after this line: its callback runs in a later microtask.
  const timeout = window.setTimeout(() => observer.disconnect(), HEADING_WAIT_MS);
  return () => {
    observer.disconnect();
    window.clearTimeout(timeout);
  };
}

/**
 * What a page does once when the person arrives at it after an action (`setArrival`, §18 situation
 * map, questions 10 and 29), in `<main>` of the shell, before the page: the focus on the page's
 * heading (A5), or a banner of the outcome that takes the focus (A6) and stays until the next
 * navigation, as GOV.UK's notification banner – without a live region, as the focus says it (ADR
 * 0030). Next's route announcer says the page's title as well.
 */
export function Arrival() {
  const pathname = usePathname();
  const shown = useSyncExternalStore(
    subscribe,
    () => banner,
    () => null,
  );
  const bannerElement = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.clearTimeout(pendingClear);
    return () => {
      pendingClear = window.setTimeout(() => showBanner(null), 0);
    };
  }, []);

  useEffect(() => {
    const arrival = takeArrival(pathname);
    if (arrival?.kind === 'banner') {
      showBanner(arrival);
      return undefined;
    }
    // A banner of an earlier page goes with the navigation; a second run of the effect on the same
    // page keeps it.
    if (banner !== null && banner.pathname !== pathname) {
      showBanner(null);
    }
    if (arrival?.kind === 'heading') {
      const main = document.getElementById('main');
      return main === null ? undefined : focusHeadingOnArrival(main);
    }
    return undefined;
  }, [pathname]);

  const message =
    shown !== null && shown.kind === 'banner' && shown.pathname === pathname ? shown.message : null;

  // Each banner takes the focus once, when it appears.
  useEffect(() => {
    if (message !== null && bannerElement.current !== null) {
      moveFocusTo(bannerElement.current);
    }
  }, [message, shown]);

  if (message === null) {
    return null;
  }
  return (
    <Alert ref={bannerElement} variant="success" data-arrival-banner="" className="mb-6">
      <CircleCheckIcon aria-hidden />
      <AlertTitle>{message}</AlertTitle>
    </Alert>
  );
}
