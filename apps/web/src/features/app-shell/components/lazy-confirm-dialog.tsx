'use client';

import type { ConfirmDialog as ConfirmDialogType } from '@trybun/ui/components/confirm-dialog';
import { type ComponentProps, lazy, Suspense, useState } from 'react';

import { useHeldRefresh } from '../../../lib/confirmation/use-held-refresh.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { isNoLongerPossible } from '../../../lib/errors/no-longer-possible.js';

// A confirmation opens only on request, so the dialog code loads then (§18.5).
const ConfirmDialog = lazy(() =>
  import('@trybun/ui/components/confirm-dialog').then((module) => ({
    default: module.ConfirmDialog,
  })),
);

type DialogProps = ComponentProps<typeof ConfirmDialogType>;

/** The frames a confirmation waits for the place of its outcome: about half a second. */
const OUTCOME_FRAMES = 30;

/** Resolves once the element of `successFocus` is on the page, or after `OUTCOME_FRAMES`. */
async function outcomeShown(successFocus: DialogProps['successFocus']): Promise<void> {
  if (successFocus === undefined) {
    return;
  }
  for (let frame = 0; frame < OUTCOME_FRAMES; frame += 1) {
    const target = typeof successFocus === 'function' ? successFocus() : successFocus.current;
    if (target === false || target?.isConnected === true) {
      return;
    }
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
}

/**
 * The confirmation dialog of the application, loaded when it is first rendered (§18 situation map,
 * B2–B4). `onConfirm` makes the change; until it settles the dialog is pending and cannot be
 * closed. When it is done the dialog closes through `onClose`, with the focus on `successFocus`
 * where one is given; when it is refused the dialog stays open and shows why inside (C10) – after a
 * refusal no retry can overcome (`isNoLongerPossible`: the thing is gone, decided or archived
 * meanwhile, question 26) with only Close, and after one that `isSaidError` names (said elsewhere
 * already) without a message. While it is open, a mutation does not read the page again after such
 * a refusal (`refreshUnlessConfirming`), which would take the dialog away with its row; the dialog
 * reads the page again when it closes. A confirmation whose
 * change leaves the page (`leavesPage`) stays pending until the page has left (§18.5). A
 * confirmation that sends nothing – discarding typed text – gives no `pendingMessage`; its
 * `onConfirm` closes it, and `onClose` stays what it is: closing without the change.
 */
export function LazyConfirmDialog({
  onConfirm,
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
  isSaidError?: (error: unknown) => boolean;
  leavesPage?: boolean;
  onClose: () => void;
}) {
  const errorMessage = useErrorMessage();
  const released = useHeldRefresh();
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
    // The place of the outcome may show only once the page has rendered the change – Unarchive in
    // the banner after Archive: the confirmation stays pending until it is there, or a few frames
    // have passed, so the focus can go to it as the dialog closes (§18 situation map, C).
    await outcomeShown(props.successFocus);
    succeeded();
    onClose();
  };
  const pending = pendingMessage === undefined ? {} : { isPending, pendingMessage };
  const isFinal = failure !== null && isNoLongerPossible(failure.error);
  const close = () => {
    released(failure?.error);
    onClose();
  };
  return (
    <Suspense>
      <ConfirmDialog
        {...props}
        {...pending}
        error={failure === null ? undefined : errorMessage(failure.error)}
        canRetry={!isFinal}
        onConfirm={(succeeded) => void confirm(succeeded)}
        onClose={close}
      />
    </Suspense>
  );
}
