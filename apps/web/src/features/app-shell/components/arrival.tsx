'use client';

import { Alert, AlertTitle } from '@trybun/ui/components/alert';
import { isFocusLost } from '@trybun/ui/lib/keep-focus-in-list';
import { moveFocusTo } from '@trybun/ui/lib/move-focus';
import { CircleCheckIcon } from 'lucide-react';
import { usePathname, useSearchParams } from 'next/navigation.js';
import { useEffect, useId, useRef, useSyncExternalStore } from 'react';
import { type Arrival as ArrivalOfPage, takeArrival } from '../arrival.js';

/** How long the arrival waits for the page's heading, past its loading skeleton. */
const HEADING_WAIT_MS = 10_000;

const SKELETON = '[data-slot="skeleton-group"]';

/** An arrival read from the storage, with the address it arrived at (the query included). */
type Taken = ArrivalOfPage & { location: string };

// The arrival read once, kept outside React until it is done: the banner until the address
// changes, the heading until it has the focus. A second run of the effect – React's Strict Mode –
// finds it here, as the storage has given it away; the server and the hydration render none.
let taken: Taken | null = null;
const listeners = new Set<() => void>();
// The banner goes with the shell that showed it; the remount of React's Strict Mode, at once,
// keeps it.
let pendingClear: number | undefined;

function keep(next: Taken | null) {
  if (taken !== next) {
    taken = next;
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
 * `PageHeader`, the ticket's title, an organization's name), never one of a loading skeleton,
 * which the page replaces. Only a marked heading: a page that reads its record in the browser shows
 * no heading for a moment, when the `h1` of its layout – "Administration" – is on the page and
 * would take the focus in its place (E2E of #787).
 */
function pageHeading(main: HTMLElement): HTMLElement | null {
  if (main.querySelector(SKELETON) !== null) {
    return null;
  }
  return main.querySelector<HTMLElement>('[data-page-heading]');
}

/**
 * Moves the focus to the heading of the page once it is on the page, past a loading skeleton, then
 * calls `done`. It starts in the next frame: a modal dialog that the navigation closed – New
 * organization – keeps the rest of the page `inert` until its own clean-up, and a focus moved into
 * an inert page is lost, as `ConfirmDialog` found (#786). A heading that comes later takes the
 * focus only where the person has not moved it meanwhile – it is still lost, or where it was when
 * the arrival started – and the wait ends after a while or when the person navigates on. Returns
 * the clean-up.
 */
function focusHeadingOnArrival(main: HTMLElement, done: () => void): () => void {
  let stop = () => {};
  const frame = window.requestAnimationFrame(() => {
    stop = focusHeadingNow(main, done);
  });
  return () => {
    window.cancelAnimationFrame(frame);
    stop();
  };
}

function focusHeadingNow(main: HTMLElement, done: () => void): () => void {
  const heading = pageHeading(main);
  if (heading !== null) {
    moveFocusTo(heading);
    done();
    return () => {};
  }
  const focusedOnArrival = document.activeElement;
  const observer = new MutationObserver(() => {
    const found = pageHeading(main);
    if (found === null) {
      return;
    }
    observer.disconnect();
    window.clearTimeout(timeout);
    if (isFocusLost() || document.activeElement === focusedOnArrival) {
      moveFocusTo(found);
    }
    done();
  });
  observer.observe(main, { childList: true, subtree: true });
  // Read by the observer only after this line: its callback runs in a later microtask.
  const timeout = window.setTimeout(() => {
    observer.disconnect();
    done();
  }, HEADING_WAIT_MS);
  return () => {
    observer.disconnect();
    window.clearTimeout(timeout);
  };
}

/**
 * What a page does once when the person arrives at it after an action (`setArrival`, §18 situation
 * map, questions 10 and 29), in `<main>` of the shell, before the page: the focus on the page's
 * heading (A5), or a banner of the outcome that takes the focus (A6) and stays until the address
 * changes, its query included – a new request, as GOV.UK's notification banner and the flash of
 * Rails and Django. The banner is a region named by its text, so the focus says what it is, and no
 * live region (ADR 0030). Next's route announcer says the page's title as well. It reads the query,
 * so the shell renders it in `Suspense`, which keeps the page itself static.
 */
export function Arrival() {
  const pathname = usePathname();
  const location = `${pathname}?${useSearchParams().toString()}`;
  const shown = useSyncExternalStore(
    subscribe,
    () => taken,
    () => null,
  );
  const bannerElement = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    window.clearTimeout(pendingClear);
    return () => {
      pendingClear = window.setTimeout(() => keep(null), 0);
    };
  }, []);

  useEffect(() => {
    const arrival = takeArrival(pathname);
    if (arrival !== null) {
      keep({ ...arrival, location });
    } else if (taken !== null && taken.location !== location) {
      // An earlier arrival goes with the change of address.
      keep(null);
    }
    if (taken?.kind !== 'heading') {
      return undefined;
    }
    const main = document.getElementById('main');
    if (main === null) {
      return undefined;
    }
    const heading = taken;
    return focusHeadingOnArrival(main, () => {
      if (taken === heading) {
        keep(null);
      }
    });
  }, [pathname, location]);

  const message =
    shown !== null && shown.kind === 'banner' && shown.location === location ? shown.message : null;

  // Each banner takes the focus once, when it appears – in the next frame, once a dialog the
  // navigation closed has left the page outside it no longer `inert` (as the heading above).
  useEffect(() => {
    const element = bannerElement.current;
    if (message === null || element === null) {
      return undefined;
    }
    const frame = window.requestAnimationFrame(() => moveFocusTo(element));
    return () => window.cancelAnimationFrame(frame);
  }, [message, shown]);

  if (message === null) {
    return null;
  }
  return (
    <Alert
      ref={bannerElement}
      variant="success"
      role="region"
      aria-labelledby={titleId}
      data-arrival-banner=""
      className="mb-6"
    >
      <CircleCheckIcon aria-hidden />
      <AlertTitle id={titleId}>{message}</AlertTitle>
    </Alert>
  );
}
