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
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';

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
  onConfirm: () => void;
  onClose: () => void;
}) {
  // The control that had the focus when the dialog opened: read before Base UI moves the focus into
  // the dialog, which it does after the layout effects of the commit.
  const opener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body) {
      opener.current = active;
    }
  }, []);
  const returnFocus =
    finalFocus ??
    (() => {
      const control = opener.current;
      if (control === null) {
        return true;
      }
      return control.isConnected ? control : false;
    });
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
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { ConfirmDialog };
