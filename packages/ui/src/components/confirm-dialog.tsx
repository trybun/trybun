'use client';

import { Button } from '@trybun/ui/components/button';
import {
  AlertDialog,
  DialogCancel,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@trybun/ui/components/dialog';
import { FormError } from '@trybun/ui/components/field';
import { useOpenerFocus } from '@trybun/ui/hooks/use-opener-focus';
import { moveFocusTo } from '@trybun/ui/lib/move-focus';
import { type SuccessFocus, useSuccessFocus } from '@trybun/ui/hooks/use-success-focus';
import { useTranslations } from 'next-intl';
import { type ReactNode, type RefObject, useRef } from 'react';

/**
 * While the confirmed change is sent, the confirmation is pending (§18.5): what is under way is
 * said with `pendingMessage` ("Deleting…"), as on a pending `Button`. A confirmation that sends
 * nothing (discarding typed text) has neither.
 */
type PendingProps =
  | { isPending?: undefined; pendingMessage?: never }
  | { isPending: boolean; pendingMessage: string };

/**
 * A confirmation (§18 situation map, B2–B4 and C), open while it is rendered: an `alertdialog`
 * with the question, an optional explanation and content, and the two answers – no close button
 * in the corner – the focus first on Cancel (APG: the least destructive action). It does not close on an outside press, nor at all
 * while its change is sent (`isPending`): Cancel then takes no press but keeps the focus, and the
 * change is said with `pendingMessage` ("Deleting…"), as on a pending `Button`. A refusal shows
 * `error` inside, which takes the focus, and the dialog stays open; when the change can no longer
 * be made (`canRetry` false) it offers only Close. Closing it any way but with the confirming
 * button calls `onClose`. The texts come from the caller.
 */
function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel,
  isDestructive = false,
  isConfirmDisabled = false,
  children,
  error,
  canRetry = true,
  finalFocus,
  successFocus,
  onConfirm,
  onClose,
  ...pending
}: PendingProps & {
  title: string;
  description?: string;
  /** The verb and the object: "Delete comment", "Remove member" (§18 situation map, B). */
  confirmLabel: string;
  cancelLabel: string;
  isDestructive?: boolean;
  isConfirmDisabled?: boolean;
  /** Further content, e.g. the field of a typed confirmation. */
  children?: ReactNode;
  /** The refusal of the change, shown inside and focused (`FormError`). */
  error?: string;
  /** Whether the change can be tried again after `error`; otherwise only Close is offered. */
  canRetry?: boolean;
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
   * focus after a caller's own `focus()` would run. A function may also move the focus itself and
   * give `false`, e.g. to a text that is not focusable by itself (`moveFocusTo`).
   */
  successFocus?: SuccessFocus;
  onConfirm: (succeeded: () => void) => void;
  onClose: () => void;
}) {
  const t = useTranslations('ui');
  const openerFocus = useOpenerFocus();
  const success = useSuccessFocus(successFocus);
  const cancel = useRef<HTMLButtonElement>(null);
  const returnFocus = () => {
    const target = success.target();
    if (target instanceof HTMLElement) {
      // Base UI moves the focus before the rest of the page leaves `inert`, which an element that
      // appeared while the dialog was open – Unarchive after Archive – is still under: the place of
      // the outcome takes the focus once the dialog has closed.
      requestAnimationFrame(() => moveFocusTo(target));
      return false;
    }
    if (target === false) {
      return false;
    }
    return finalFocus === undefined ? openerFocus() : finalFocus.current;
  };
  const isFinal = error !== undefined && !canRetry;
  // The pending state of `Button`, under the names of a dialog's state.
  const confirmPending =
    pending.isPending === undefined
      ? {}
      : { pending: pending.isPending, pendingMessage: pending.pendingMessage };
  return (
    <AlertDialog
      defaultOpen
      isBusy={pending.isPending ?? false}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      {/* No close button in the corner: a confirmation closes through its answers or Escape, as
          the alert dialog of APG, Fluent and Spectrum (§18 situation map, question 27). */}
      <DialogContent initialFocus={cancel} finalFocus={returnFocus} showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description !== undefined && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
        {error !== undefined && <FormError>{error}</FormError>}
        <DialogFooter>
          <DialogCancel ref={cancel}>{isFinal ? t('close') : cancelLabel}</DialogCancel>
          {!isFinal && (
            <Button
              variant={isDestructive ? 'destructive' : 'default'}
              disabled={isConfirmDisabled}
              {...confirmPending}
              onClick={() => onConfirm(success.succeeded)}
            >
              {confirmLabel}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </AlertDialog>
  );
}

export { ConfirmDialog };
