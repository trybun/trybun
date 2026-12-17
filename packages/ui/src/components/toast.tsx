'use client';

import {
  Toast as ToastPrimitive,
  type ToastManager as BaseToastManager,
} from '@base-ui/react/toast';
import { announce } from '@trybun/ui/lib/announce';
import { cn } from '@trybun/ui/lib/utils';

import { Button } from '@trybun/ui/components/button';
import { TABLET_MEDIA_QUERY, useMediaQuery } from '@trybun/ui/hooks/use-media-query';
import {
  XIcon,
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
  OctagonXIcon,
  Loader2Icon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { notifyToastQueued } from '@trybun/ui/lib/toast-queued';
import { clearShownUndoToast, setShownUndoToast } from '@trybun/ui/lib/undo-toast-state';
import { useEffect, type ReactNode } from 'react';

type ToastManager = BaseToastManager<object>;
type ToastOptions = Parameters<ToastManager['add']>[0];

/** The toasts added while no `Toaster` listens to their manager, and the listening toasters. */
interface ToastQueue {
  manager: ToastManager;
  toasters: number;
  pending: { options: ToastOptions & { id: string }; queuedAt: number }[];
  /** The undo toast on the screen or waiting for it, which the next toast closes. */
  undoToastId: string | undefined;
}

/** A toast still waiting for a toaster after this long belongs to a page that has none; dropped. */
const PENDING_TOAST_MAX_AGE_MS = 10_000;

/** The data of a toast added by `undoToast`, by which `ToastList` gives it its label and hint. */
interface UndoToastData {
  undo: true;
}

function isUndoToast(data: unknown): data is UndoToastData {
  return typeof data === 'object' && data !== null && 'undo' in data && data.undo === true;
}

/** By manager; keyed by `object`, as the `Toaster` receives a manager of any data type. */
const queues = new WeakMap<object, ToastQueue>();
let pendingIds = 0;

/**
 * A toast manager that keeps the toasts added before a `Toaster` listens and shows them when it
 * does. Base UI's manager only passes a toast to the toasters listening at that moment, and the
 * toaster of the app mounts after the first paint (`LazyToaster`): an action right after the page
 * appeared – on a slow phone, its confirmation with **Undo** – would otherwise lose its toast. A
 * toast kept for a toaster tells `toast-queued`, on which the region of the app mounts (#425).
 */
function createToastManager(): ToastManager {
  const manager = ToastPrimitive.createToastManager<object>();
  const queue: ToastQueue = { manager, toasters: 0, pending: [], undoToastId: undefined };
  const addToToaster = (options: ToastOptions): string => {
    if (queue.toasters > 0) {
      return manager.add(options);
    }
    pendingIds += 1;
    const id = options.id ?? `toast-pending-${pendingIds}`;
    queue.pending.push({ options: { ...options, id }, queuedAt: Date.now() });
    notifyToastQueued();
    return id;
  };
  const queued: ToastManager = {
    ...manager,
    // Every new toast closes the undo toast: a later change – also the other way back, such as
    // Unarchive – would leave its Undo stale (ADR 0025; Material's snackbar: "show until it's
    // either dismissed or another snackbar is shown").
    add: (options) => {
      // An `add` with the id of the undo toast updates it (Base UI): it stays.
      if (queue.undoToastId !== undefined && options.id !== queue.undoToastId) {
        queued.close(queue.undoToastId);
      }
      const id = addToToaster(options);
      queue.undoToastId = isUndoToast(options.data) ? id : undefined;
      if (queue.undoToastId !== undefined) {
        setShownUndoToast(id, () => queued.close(id));
      }
      return id;
    },
    close: (id) => {
      if (queue.undoToastId !== undefined && (id === undefined || id === queue.undoToastId)) {
        clearShownUndoToast(queue.undoToastId);
        queue.undoToastId = undefined;
      }
      queue.pending =
        id === undefined ? [] : queue.pending.filter((item) => item.options.id !== id);
      manager.close(id);
    },
    update: (id, updates) => {
      queue.pending = queue.pending.map((item) =>
        item.options.id === id
          ? {
              ...item,
              options: {
                ...item.options,
                ...(typeof updates === 'function'
                  ? updates(item.options as Parameters<typeof updates>[0])
                  : updates),
              },
            }
          : item,
      );
      manager.update(id, updates);
    },
    // A promise's toast is a new toast too.
    promise: (promise, options) => {
      if (queue.undoToastId !== undefined) {
        queued.close(queue.undoToastId);
      }
      return manager.promise(promise, options);
    },
  };
  queues.set(queued, queue);
  return queued;
}

const toast = createToastManager();

interface UndoToastOptions {
  /** What was changed, e.g. "Project archived". */
  title: string;
  description?: string;
  /** Performs the inverse change; the toast closes at once and never runs it twice. */
  onUndo: () => void;
}

/**
 * The confirmation of a reversible change with **Undo** (Rule 2, §18.5, ADR 0025). It stays until
 * Undo, Close or Escape, or until the next toast replaces it – never on a timer: a pause on
 * hover or focus never happens for a screen reader's browse mode, and Material 3, Carbon and React
 * Spectrum keep a toast with an action until the person acts (#719). Every change it undoes has a
 * way back without a timer too (WCAG 2.2.1). The label and a hint for screen readers come from the
 * toaster, so every Undo says the same.
 */
function undoToast({ title, description, onUndo }: UndoToastOptions): string {
  const id: string = toast.add({
    title,
    description,
    type: 'success',
    timeout: 0,
    data: { undo: true } satisfies UndoToastData,
    actionProps: { onClick: onUndo },
    // Close, Escape, a swipe and Undo close it through Base UI, not through `toast.close`: the
    // shown Undo is forgotten here as well.
    onClose: (): void => clearShownUndoToast(id),
  });
  return id;
}

/**
 * Says a change that the page shows in place – a row added or removed, a record unarchived –
 * without a toast, through the announcer of the page (`announce()`, §18.5, ADR 0030). The one API
 * for such a change; the change itself ends a stale Undo, in the query client of the application
 * (`undo-toast-state`, ADR 0030).
 */
function announceChange(message: string): void {
  announce(message);
}

function ToastProvider({ ...props }: ToastPrimitive.Provider.Props) {
  return <ToastPrimitive.Provider {...props} />;
}

function ToastPortal({ ...props }: ToastPrimitive.Portal.Props) {
  return <ToastPrimitive.Portal data-slot="toast-portal" {...props} />;
}

// Above the dialogs, drawers and popups (z-50): their portals come later in the document, so at the
// same layer the bottom sheet of a phone covers a toast added from it (#172). Below the tablet
// breakpoint, where overlays are bottom sheets, the toasts sit at the top below the header, so they
// never cover the actions of a sheet (#207); from the tablet breakpoint up, at the bottom right.
function ToastViewport({ className, ...props }: ToastPrimitive.Viewport.Props) {
  const t = useTranslations('ui');
  return (
    <ToastPrimitive.Viewport
      data-slot="toast-viewport"
      aria-label={t('toast.region')}
      className={cn(
        'pointer-events-none fixed inset-x-4 top-app-header z-60 mx-auto mt-4 w-auto max-w-sm focus-unmarked md:top-auto md:right-4 md:bottom-4 md:left-auto md:mx-0 md:w-full',
        className,
      )}
      {...props}
    />
  );
}

// `--stack` is the direction the stack grows in: down from the top on phones, up from the bottom
// from the tablet breakpoint up. Swiping towards the nearest edge dismisses a toast.
function Toast({ className, ...props }: ToastPrimitive.Root.Props) {
  const isSheet = !useMediaQuery(TABLET_MEDIA_QUERY);
  return (
    <ToastPrimitive.Root
      data-slot="toast"
      swipeDirection={isSheet ? ['up', 'right'] : ['down', 'right']}
      className={cn(
        'group/toast pointer-events-auto absolute top-0 right-0 z-[calc(1000-var(--toast-index))] w-full origin-top rounded-container border bg-popover text-popover-foreground shadow-overlay will-change-transform select-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden md:top-auto md:bottom-0 md:origin-bottom',
        '[--gap-bleed:calc(var(--gap)+1px)] [--gap:0.75rem] [--height:var(--toast-frontmost-height,var(--toast-height))] [--offset-y:calc((var(--toast-offset-y)+var(--toast-index)*var(--gap))*var(--stack)+var(--toast-swipe-movement-y))] [--peek:0.75rem] [--scale:calc(max(0,1-(var(--toast-index)*0.1)))] [--shrink:calc(1-var(--scale))] [--stack:1] md:[--stack:-1]',
        'h-(--height) [transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)+(var(--toast-index)*var(--peek)+var(--shrink)*var(--height))*var(--stack)))_scale(var(--scale))] [transition:transform_var(--transition-duration-stack)_var(--ease-emphasized),opacity_var(--transition-duration-stack),height_var(--transition-duration-default)]',
        "after:absolute after:bottom-full after:left-0 after:h-(--gap-bleed) after:w-full after:content-[''] md:after:top-full md:after:bottom-auto",
        'data-expanded:h-(--toast-height) data-expanded:[transform:translateX(var(--toast-swipe-movement-x))_translateY(var(--offset-y))]',
        'data-limited:opacity-0 data-starting-style:[transform:translateY(calc(var(--stack)*-150%))]',
        '[&[data-ending-style]:not([data-limited]):not([data-swipe-direction])]:[transform:translateY(calc(var(--stack)*-150%))]',
        'data-ending-style:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))]',
        'data-ending-style:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))]',
        'data-ending-style:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]',
        'data-ending-style:data-[swipe-direction=up]:[transform:translateY(calc(var(--toast-swipe-movement-y)-150%))]',
        'data-expanded:data-ending-style:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))]',
        'data-expanded:data-ending-style:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))]',
        'data-expanded:data-ending-style:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]',
        'data-expanded:data-ending-style:data-[swipe-direction=up]:[transform:translateY(calc(var(--toast-swipe-movement-y)-150%))]',
        className,
      )}
      {...props}
    />
  );
}

// The content keeps its own height, as in Base UI's demos: Base UI measures it to set the height of
// the toast, and a content that took that height (`h-full`) resized again within the same
// measurement, which the browser reports as a `ResizeObserver` loop (#730; Base UI removed it from
// its demos in mui/base-ui#5307). While the stack is collapsed, every toast has the height of the
// frontmost one, so the content of a taller toast behind it reaches below its toast: the clip cuts
// it at the toast's height, so it neither shows nor takes the taps meant for the page – the toast
// itself cannot hide its overflow, as that would clip the hover bridge of `::after`. A clip does not
// change the size Base UI measures.
function ToastContent({ className, ...props }: ToastPrimitive.Content.Props) {
  return (
    <ToastPrimitive.Content
      data-slot="toast-content"
      className={cn(
        'flex items-center gap-3 overflow-hidden p-4 transition-opacity duration-toast ease-emphasized not-data-expanded:[clip-path:inset(0_0_max(0px,calc(100%-var(--height)))_0)] data-behind:opacity-0 data-expanded:opacity-100',
        className,
      )}
      {...props}
    />
  );
}

function ToastTitle({ className, ...props }: ToastPrimitive.Title.Props) {
  return (
    <ToastPrimitive.Title
      data-slot="toast-title"
      className={cn('type-body-strong', className)}
      {...props}
    />
  );
}

function ToastDescription({ className, ...props }: ToastPrimitive.Description.Props) {
  return (
    <ToastPrimitive.Description
      data-slot="toast-description"
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  );
}

function ToastAction({
  className,
  render = <Button variant="outline" size="sm" />,
  ...props
}: ToastPrimitive.Action.Props) {
  return (
    <ToastPrimitive.Action
      data-slot="toast-action"
      render={render}
      className={cn('shrink-0', className)}
      {...props}
    />
  );
}

function ToastClose({
  className,
  children,
  render = <Button variant="ghost" size="icon-sm" />,
  ...props
}: ToastPrimitive.Close.Props) {
  const t = useTranslations('ui');
  return (
    <ToastPrimitive.Close
      data-slot="toast-close"
      aria-label={t('toast.close')}
      render={render}
      className={cn(
        "relative shrink-0 text-muted-foreground after:absolute after:-inset-2 after:content-[''] hover:text-foreground",
        className,
      )}
      {...props}
    >
      {children ?? <XIcon aria-hidden="true" />}
    </ToastPrimitive.Close>
  );
}

// The icon repeats the type of the toast, never the only cue: the title says it in words (§13.4).
function ToastIcon({ type }: { type: string | undefined }) {
  let icon: ReactNode = null;

  if (type === 'success') {
    icon = <CircleCheckIcon className="text-success" aria-hidden="true" />;
  }

  if (type === 'info') {
    icon = <InfoIcon className="text-info" aria-hidden="true" />;
  }

  if (type === 'warning') {
    icon = <TriangleAlertIcon className="text-warning" aria-hidden="true" />;
  }

  if (type === 'error') {
    icon = <OctagonXIcon className="text-destructive" aria-hidden="true" />;
  }

  if (type === 'loading') {
    icon = <Loader2Icon className="animate-spin" aria-hidden="true" />;
  }

  if (!icon) {
    return null;
  }

  return (
    <span
      data-slot="toast-icon"
      className="shrink-0 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-icon"
    >
      {icon}
    </span>
  );
}

// An undo toast gets its label, and a hint that its action is in the region of the notifications:
// a live region reads the text of a toast, never that it holds a button (O'Hara), and its region is
// reached with F6. Pressing the action – Undo, as a rule – closes its toast at once (the snackbar
// convention, like Sonner's default): the action is done, and a second press must not repeat it. Base UI leaves the
// toast open; while it closes, its button stays in place until the exit motion ends, so it is
// disabled for that time.
function ToastList() {
  const { toasts, close } = ToastPrimitive.useToastManager();
  const t = useTranslations('ui');

  return toasts.map((toastItem) => {
    const isUndo = isUndoToast(toastItem.data);
    return (
      <Toast key={toastItem.id} toast={toastItem}>
        <ToastContent>
          <ToastIcon type={toastItem.type} />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <ToastTitle />
            <ToastDescription />
            {isUndo && <span className="sr-only">{t('toast.undoHint')}</span>}
          </div>
          <ToastAction
            disabled={toastItem.transitionStatus === 'ending'}
            onClick={() => close(toastItem.id)}
          >
            {isUndo ? t('toast.undo') : undefined}
          </ToastAction>
          <ToastClose />
        </ToastContent>
      </Toast>
    );
  });
}

function Toaster({ children, toastManager = toast, ...props }: ToastPrimitive.Provider.Props) {
  // After the effect of the provider, which subscribes to the manager: a parent's effects run
  // after its children's.
  useEffect(() => {
    const queue = queues.get(toastManager);
    if (queue === undefined) {
      return;
    }
    queue.toasters += 1;
    const pending = queue.pending;
    queue.pending = [];
    const now = Date.now();
    for (const { options, queuedAt } of pending) {
      if (now - queuedAt <= PENDING_TOAST_MAX_AGE_MS) {
        queue.manager.add(options);
      }
    }
    return () => {
      queue.toasters -= 1;
    };
  }, [toastManager]);
  return (
    <ToastProvider toastManager={toastManager} {...props}>
      {children}
      <ToastPortal>
        <ToastViewport>
          <ToastList />
        </ToastViewport>
      </ToastPortal>
    </ToastProvider>
  );
}

const useToastManager = ToastPrimitive.useToastManager;

export {
  Toaster,
  announceChange,
  Toast,
  ToastAction,
  ToastClose,
  ToastContent,
  ToastDescription,
  ToastPortal,
  ToastProvider,
  ToastTitle,
  ToastViewport,
  createToastManager,
  toast,
  undoToast,
  useToastManager,
};
export type { UndoToastOptions };
