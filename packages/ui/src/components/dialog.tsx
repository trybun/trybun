'use client';

import { AlertDialog as AlertDialogPrimitive } from '@base-ui/react/alert-dialog';
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { cn } from '@trybun/ui/lib/utils';
import { XIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { createContext, use } from 'react';
import type * as React from 'react';

import { Button } from '@trybun/ui/components/button';

// Whether the change a dialog sent is still on its way: then it cannot be closed (§18 situation
// map, question 22).
const DialogBusyContext = createContext(false);

/**
 * While `isBusy` – the change the dialog sent is on its way – the dialog cannot be closed: Cancel
 * and the close button take no press but keep the focus (`aria-disabled`, as the controls next to
 * a pending action, §18.5), and Escape and an outside press are ignored. So a failure always has
 * the dialog to show it in, and no Cancel pretends to stop a request that is already sent (§18
 * situation map, question 22).
 */
function closesUnlessBusy<Details extends { cancel: () => void }>(
  isBusy: boolean,
  onOpenChange: ((open: boolean, details: Details) => void) | undefined,
) {
  return (open: boolean, details: Details) => {
    if (!open && isBusy) {
      details.cancel();
      return;
    }
    onOpenChange?.(open, details);
  };
}

function Dialog({
  isBusy = false,
  onOpenChange,
  ...props
}: DialogPrimitive.Root.Props & { isBusy?: boolean }) {
  return (
    <DialogBusyContext value={isBusy}>
      <DialogPrimitive.Root
        data-slot="dialog"
        onOpenChange={closesUnlessBusy(isBusy, onOpenChange)}
        {...props}
      />
    </DialogBusyContext>
  );
}

/**
 * A dialog that asks to confirm an action (`role="alertdialog"`, APG): it does not close on an
 * outside press. The parts are those of `Dialog`.
 */
function AlertDialog({
  isBusy = false,
  onOpenChange,
  ...props
}: AlertDialogPrimitive.Root.Props & { isBusy?: boolean }) {
  return (
    <DialogBusyContext value={isBusy}>
      <AlertDialogPrimitive.Root
        data-slot="alert-dialog"
        onOpenChange={closesUnlessBusy(isBusy, onOpenChange)}
        {...props}
      />
    </DialogBusyContext>
  );
}

function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

/**
 * The button that closes a dialog without its action – Cancel, Keep editing, Close. While the
 * dialog is busy it takes no press and keeps the focus; it stays the same element, so a focus on it
 * is not lost when the change ends.
 */
function DialogCancel({
  className,
  children,
  ref,
}: {
  className?: string;
  children: React.ReactNode;
  ref?: React.Ref<HTMLButtonElement>;
}) {
  const isBusy = use(DialogBusyContext);
  return (
    <DialogPrimitive.Close
      data-slot="dialog-cancel"
      ref={ref}
      render={
        <Button
          type="button"
          variant="outline"
          className={className}
          disabled={isBusy}
          focusableWhenDisabled
        />
      }
    >
      {children}
    </DialogPrimitive.Close>
  );
}

function DialogOverlay({ className, ...props }: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn(
        'fixed inset-0 isolate z-50 bg-overlay duration-fast supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0',
        className,
      )}
      {...props}
    />
  );
}

// A bottom sheet on phones, a centered dialog from tablets on (§2.9).
function DialogContent({
  className,
  children,
  showCloseButton = true,
  ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean;
}) {
  const t = useTranslations('ui');
  const isBusy = use(DialogBusyContext);
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn(
          'fixed inset-x-0 bottom-0 z-50 grid max-h-dvh w-full gap-4 overflow-y-auto rounded-t-dialog border border-border bg-popover p-4 pb-safe-offset-4 text-sm text-popover-foreground shadow-modal duration-fast focus-unmarked md:inset-x-auto md:top-1/2 md:bottom-auto md:left-1/2 md:max-w-sm md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-dialog md:p-4 data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-bottom-10 md:data-open:slide-in-from-bottom-0 md:data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:slide-out-to-bottom-10 md:data-closed:slide-out-to-bottom-0 md:data-closed:zoom-out-95',
          className,
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            render={
              <Button
                variant="ghost"
                className="absolute top-2 right-2"
                size="icon-sm"
                disabled={isBusy}
                focusableWhenDisabled
              />
            }
          >
            <XIcon />
            <span className="sr-only">{t('close')}</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-header"
      className={cn('flex flex-col gap-2 pr-10', className)}
      {...props}
    />
  );
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<'div'> & {
  showCloseButton?: boolean;
}) {
  const t = useTranslations('ui');
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        '-mx-4 -mb-4 flex flex-col-reverse gap-2 border-t bg-sunken p-4 md:flex-row md:justify-end md:rounded-b-dialog',
        className,
      )}
      {...props}
    >
      {children}
      {showCloseButton && <DialogCancel>{t('close')}</DialogCancel>}
    </div>
  );
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      // A long word – e.g. an e-mail address – wraps instead of widening the dialog past the phone.
      className={cn('type-title-group wrap-anywhere', className)}
      {...props}
    />
  );
}

function DialogDescription({ className, ...props }: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        'text-sm text-muted-foreground *:[a]:text-link *:[a]:underline *:[a]:underline-offset-3',
        className,
      )}
      {...props}
    />
  );
}

export {
  AlertDialog,
  Dialog,
  DialogCancel,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
