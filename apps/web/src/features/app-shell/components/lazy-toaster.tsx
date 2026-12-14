'use client';

import { subscribeToToastQueued, wasToastQueued } from '@trybun/ui/lib/toast-queued';
import { lazy, Suspense, useSyncExternalStore } from 'react';

// The toast region mounts only for the first toast of the page (§18.5); its code is loaded lazily,
// often already by the part that adds the toast (the account menu). The `toast` manager of
// `@trybun/ui` keeps a toast added before the region listens, and shows it once it has mounted.
const Toaster = lazy(() =>
  import('@trybun/ui/components/toast').then((module) => ({ default: module.Toaster })),
);

/**
 * The region of the toasts of every page of the shell, e.g. "Project archived" with Undo or a failed
 * sign-out (§18.5, #425), rendered once by `AccountShell`. It mounts when the first toast waits for
 * it, never on the server or during hydration: mounted there, its work in the hydration of a page
 * that answers `notFound()` after its skeleton made React report the boundary of the not-found
 * page as an error (React error 419, found in the E2E tests of #425).
 */
export function LazyToaster() {
  const isNeeded = useSyncExternalStore(subscribeToToastQueued, wasToastQueued, () => false);
  return isNeeded ? (
    <Suspense>
      <Toaster />
    </Suspense>
  ) : null;
}
