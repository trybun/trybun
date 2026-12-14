/**
 * Whether a toast has waited for a toaster on this page: the signal on which the toast region of
 * the application mounts (`LazyToaster`, #425). It is a module of its own, without the code of the
 * toasts, so the shell can listen to it before any toast exists – the region and its code load
 * only for the first toast, and the first load of a page does not change.
 */
let hasQueued = false;
const listeners = new Set<() => void>();

/** Called by the toast manager of `toast.tsx` when it keeps a toast for a toaster to come. */
export function notifyToastQueued(): void {
  if (hasQueued) {
    return;
  }
  hasQueued = true;
  for (const listener of listeners) {
    listener();
  }
}

/** Whether a toast has waited for a toaster; once true, it stays true for the page. */
export function wasToastQueued(): boolean {
  return hasQueued;
}

/** Calls `listener` when the first toast waits for a toaster; returns how to stop. */
export function subscribeToToastQueued(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
