'use client';

import { Button } from '@trybun/ui/components/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@trybun/ui/components/dialog';
import { useOpenerFocus } from '@trybun/ui/hooks/use-opener-focus';
import { type ReactNode, type RefObject, useRef } from 'react';

/**
 * While the confirmed change is made, the confirmation is pending (§18.5): what is under way is
 * said with `pendingMessage` ("Deleting…"), as on a pending `Button`.
 */
type PendingProps =
  | { isPending?: undefined; pendingMessage?: never }
  | { isPending: boolean; pendingMessage: string };

/**
 * A confirmation of a change that cannot be undone with Undo, open while it is rendered: the
 * question, an optional explanation and content, and the two answers. Closing it any way but
 * with the confirming button calls `onClose`. The texts come from the caller.
 */
function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel,
  isDestructive = false,
  isConfirmDisabled = false,
  children,
  finalFocus,
  successFocus,
  onConfirm,
  onClose,
  ...pending
}: PendingProps & {
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel: string;
  isDestructive?: boolean;
  isConfirmDisabled?: boolean;
  /** Further content, e.g. the field of a typed confirmation. */
  children?: ReactNode;
  /**
   * Where the focus goes when the dialog closes, when its trigger may be gone by then (e.g. the
   * Delete button of a deleted item). By default it returns to the control that opened the dialog;
   * when that control has left the page (its row was removed), the dialog leaves the focus to the
   * page – `RowList` gives it a place (#775) – instead of Base UI's fallback to an older element.
   */
  finalFocus?: RefObject<HTMLElement | null>;
  /**
   * Where the focus goes when the dialog closes after its confirmed change succeeded, when the
   * outcome lives in another control than the opener – e.g. the field of an inline add form that
   * goes on (§18 situation map, the focus table). The caller says the success by calling the
   * `succeeded` that `onConfirm` receives, before it closes the dialog; Cancel, Escape and a
   * failure still return to the opener. The dialog sets it as it closes, as Base UI moves the
   * focus after a caller's own `focus()` would run.
   */
  successFocus?: RefObject<HTMLElement | null>;
  onConfirm: (succeeded: () => void) => void;
  onClose: () => void;
}) {
  const openerFocus = useOpenerFocus();
  const hasSucceeded = useRef(false);
  const returnFocus = () => {
    const success = hasSucceeded.current ? successFocus?.current : null;
    if (success !== null && success !== undefined && success.isConnected) {
      return success;
    }
    return finalFocus === undefined ? openerFocus() : finalFocus.current;
  };
  // The pending state of `Button`, under the names of a dialog's state.
  const confirmPending =
    pending.isPending === undefined
      ? {}
      : { pending: pending.isPending, pendingMessage: pending.pendingMessage };
  return (
    <Dialog
      defaultOpen
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent finalFocus={returnFocus}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description !== undefined && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>{cancelLabel}</DialogClose>
          <Button
            variant={isDestructive ? 'destructive' : 'default'}
            disabled={isConfirmDisabled}
            {...confirmPending}
            onClick={() =>
              onConfirm(() => {
                hasSucceeded.current = true;
              })
            }
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { ConfirmDialog };
