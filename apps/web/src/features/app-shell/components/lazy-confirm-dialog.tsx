'use client';

import type { ConfirmDialog as ConfirmDialogType } from '@trybun/ui/components/confirm-dialog';
import { type ComponentProps, lazy, Suspense, useState } from 'react';

import { useErrorMessage } from '../../../lib/errors/error-message.js';

// A confirmation opens only on request, so the dialog code loads then (§18.5).
const ConfirmDialog = lazy(() =>
  import('@trybun/ui/components/confirm-dialog').then((module) => ({
    default: module.ConfirmDialog,
  })),
);

type DialogProps = ComponentProps<typeof ConfirmDialogType>;

/**
 * The confirmation dialog of the application, loaded when it is first rendered (§18 situation map,
 * B2–B4). `onConfirm` makes the change; until it settles the dialog is pending and cannot be
 * closed. When it is done the dialog closes through `onClose`, with the focus on `successFocus`
 * where one is given; when it is refused the dialog stays open and shows why inside (C10) – after a
 * refusal that `isFinalError` names (the change can no longer be made) with only Close, and after
 * one that `isSaidError` names (said elsewhere already) without a message. A confirmation whose
 * change leaves the page (`leavesPage`) stays pending until the page has left (§18.5). A
 * confirmation that sends nothing – discarding typed text – gives no `pendingMessage`; its
 * `onConfirm` closes it, and `onClose` stays what it is: closing without the change.
 */
export function LazyConfirmDialog({
  onConfirm,
  isFinalError,
  isSaidError,
  leavesPage = false,
  pendingMessage,
  onClose,
  ...props
}: Omit<
  DialogProps,
  'isPending' | 'pendingMessage' | 'error' | 'canRetry' | 'onConfirm' | 'onClose'
> & {
  pendingMessage?: string;
  onConfirm: () => unknown;
  isFinalError?: (error: unknown) => boolean;
  isSaidError?: (error: unknown) => boolean;
  leavesPage?: boolean;
  onClose: () => void;
}) {
  const errorMessage = useErrorMessage();
  const [isPending, setIsPending] = useState(false);
  // Cleared before every try, so the same refusal again shows the message anew and focuses it.
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);
  const confirm = async (succeeded: () => void) => {
    if (pendingMessage === undefined) {
      onConfirm();
      return;
    }
    setFailure(null);
    setIsPending(true);
    try {
      await onConfirm();
    } catch (caught) {
      setIsPending(false);
      if (isSaidError?.(caught) !== true) {
        setFailure({ error: caught });
      }
      return;
    }
    if (leavesPage) {
      return;
    }
    succeeded();
    onClose();
  };
  const pending = pendingMessage === undefined ? {} : { isPending, pendingMessage };
  return (
    <Suspense>
      <ConfirmDialog
        {...props}
        {...pending}
        error={failure === null ? undefined : errorMessage(failure.error)}
        canRetry={failure === null || isFinalError?.(failure.error) !== true}
        onConfirm={(succeeded) => void confirm(succeeded)}
        onClose={onClose}
      />
    </Suspense>
  );
}
