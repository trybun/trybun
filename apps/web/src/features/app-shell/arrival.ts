/**
 * The arrival after an action that navigates (§18 situation map, question 29): what the page the
 * person arrives at does once – the focus on its heading after a creation (A5), or a banner that
 * takes the focus after a deletion that left the page (A6).
 *
 * The action writes a one-time record for the target's pathname in `sessionStorage` before it
 * navigates, as GitLab's `visitUrlWithAlerts` keeps its alerts; `Arrival` of the shell reads it
 * once on that pathname. It outlives the full page load `router.push` becomes after a deploy, and it
 * is gone on reload, on Back and in a new tab, as the flash of Rails, Django and Remix and GOV.UK's
 * banner, removed "when the user moves to a new page". A record for another pathname – a navigation
 * that went elsewhere – is dropped.
 */
export type ArrivalRecord = { kind: 'heading' } | { kind: 'banner'; message: string };

/** An arrival on the page it was written for. */
export type Arrival = ArrivalRecord & { pathname: string };

const STORAGE_KEY = 'trybun.arrival';

/** The pathname of `href`, a path or a URL, as `usePathname()` gives it. */
function pathnameOf(href: string): string {
  return new URL(href, window.location.origin).pathname;
}

/**
 * Writes what the page at `href` does when the person arrives, before the action navigates there.
 * Storage that refuses the record (a private mode, a quota) leaves the arrival out, as a page
 * reached in any other way: the navigation itself is never stopped.
 */
export function setArrival(href: string, record: ArrivalRecord) {
  const arrival: Arrival = { ...record, pathname: pathnameOf(href) };
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(arrival));
  } catch {
    // The page arrives without its arrival.
  }
}

function isArrival(value: unknown): value is Arrival {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const { kind, pathname, message } = value as Record<string, unknown>;
  return (
    typeof pathname === 'string' &&
    (kind === 'heading' || (kind === 'banner' && typeof message === 'string'))
  );
}

/**
 * Reads the record once: it is removed whatever it holds, and returned only on the pathname it was
 * written for.
 */
export function takeArrival(pathname: string): Arrival | null {
  let stored: string | null;
  try {
    stored = window.sessionStorage.getItem(STORAGE_KEY);
    if (stored === null) {
      return null;
    }
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    return null;
  }
  let arrival: unknown;
  try {
    arrival = JSON.parse(stored);
  } catch {
    return null;
  }
  return isArrival(arrival) && arrival.pathname === pathname ? arrival : null;
}
