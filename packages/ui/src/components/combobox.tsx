'use client';

import { Combobox as ComboboxPrimitive } from '@base-ui/react/combobox';
import { useFormBusy } from '@trybun/ui/components/form';
import { PendingSpinner } from '@trybun/ui/components/pending-spinner';
import { opensUnlessBusy } from '@trybun/ui/lib/opens-unless-busy';
import { cn } from '@trybun/ui/lib/utils';
import { CheckIcon, ChevronDownIcon, SearchIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

/**
 * A searchable choice from a long list (shadcn/ui Combobox on Base UI): the input filters the
 * `items` of the root as the person types. Adapted from base-nova: 44 px input and items on touch
 * devices, 16 px text below the desktop breakpoint (§2.9), theme tokens only.
 *
 * Two layouts: `ComboboxInput` in the page with `ComboboxItem` (a single choice), or a button
 * (`ComboboxTrigger`) that opens `ComboboxContent` with `ComboboxPopupInput` on top and
 * `ComboboxCheckboxItem` rows – the picker of several values (`multiple`).
 *
 * In a form that is being sent its list does not open and its input is read-only (`Form`).
 */
function Combobox<Value, Multiple extends boolean | undefined = false>({
  readOnly,
  onOpenChange,
  ...props
}: ComboboxPrimitive.Root.Props<Value, Multiple>) {
  const isBusy = useFormBusy();
  return (
    <ComboboxPrimitive.Root
      readOnly={isBusy || readOnly}
      onOpenChange={opensUnlessBusy(isBusy, onOpenChange)}
      {...props}
    />
  );
}

/**
 * The input with a button that opens the list. Base UI keeps the button out of the tab order: the
 * keyboard opens the list from the input with the arrow keys.
 */
function ComboboxInput({
  className,
  pending = false,
  ...props
}: ComboboxPrimitive.Input.Props & {
  /**
   * A choice that saves on selection is being saved: a spinner beside the button of the list after
   * about 1 s (§18 situation map, A1). The input stays enabled and shows the new value.
   */
  pending?: boolean;
}) {
  const t = useTranslations('ui');
  const isBusy = useFormBusy();
  return (
    <div data-slot="combobox-input-group" className={cn('relative w-full', className)}>
      <ComboboxPrimitive.Input
        data-slot="combobox-input"
        data-busy={isBusy ? '' : undefined}
        data-pending={pending ? '' : undefined}
        className="h-control w-full min-w-0 rounded-control border border-input bg-transparent py-1 pr-control pl-3 text-base transition-colors placeholder:text-muted-foreground hover:border-input-hover focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive not-focus-visible:data-busy:border-input-unavailable data-pending:pr-control-pending xl:pointer-fine:pl-2.5 xl:pointer-fine:text-sm"
        {...props}
      />
      {pending && (
        <span className="pointer-events-none absolute inset-y-0 right-control flex items-center text-muted-foreground">
          <PendingSpinner slot="combobox-pending" delayed />
        </span>
      )}
      <ComboboxPrimitive.Trigger
        data-slot="combobox-trigger"
        className="absolute inset-y-0 right-0 flex w-control items-center justify-center rounded-r-control text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:pointer-events-none disabled:opacity-50"
      >
        <ChevronDownIcon aria-hidden className="pointer-events-none size-icon" />
        <span className="sr-only">{t('combobox.show')}</span>
      </ComboboxPrimitive.Trigger>
    </div>
  );
}

/**
 * The button that opens the list when the input sits in the popup (`ComboboxPopupInput`). Render
 * it as a `Button` (`render={<Button variant="outline" />}`); it gets the focus back on close.
 * Base UI gives it the `combobox` role, which takes no name from its content: pass an
 * `aria-label` that contains the visible text (WCAG 2.5.3), or `aria-labelledby`. The popup then
 * has the `dialog` role and needs a name too – `aria-label` on `ComboboxContent`.
 */
function ComboboxTrigger(props: ComboboxPrimitive.Trigger.Props) {
  return <ComboboxPrimitive.Trigger data-slot="combobox-trigger" {...props} />;
}

function ComboboxContent({
  className,
  side = 'bottom',
  sideOffset = 4,
  align = 'start',
  ...props
}: ComboboxPrimitive.Popup.Props &
  Pick<ComboboxPrimitive.Positioner.Props, 'side' | 'align' | 'sideOffset'>) {
  return (
    <ComboboxPrimitive.Portal>
      <ComboboxPrimitive.Positioner
        side={side}
        sideOffset={sideOffset}
        align={align}
        className="isolate z-50"
      >
        <ComboboxPrimitive.Popup
          data-slot="combobox-content"
          className={cn(
            'group/combobox-content relative max-h-(--available-height) w-(--anchor-width) max-w-(--available-width) origin-(--transform-origin) overflow-hidden rounded-container border border-border bg-popover text-popover-foreground shadow-overlay duration-fast data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
            className,
          )}
          {...props}
        />
      </ComboboxPrimitive.Positioner>
    </ComboboxPrimitive.Portal>
  );
}

/** The list of the matching items; it needs an accessible name (`aria-label`). */
function ComboboxList({ className, ...props }: ComboboxPrimitive.List.Props) {
  return (
    <ComboboxPrimitive.List
      data-slot="combobox-list"
      className={cn(
        'max-h-72 scroll-py-1 overflow-y-auto overscroll-contain p-1 data-empty:p-0',
        className,
      )}
      {...props}
    />
  );
}

function ComboboxItem({ className, children, ...props }: ComboboxPrimitive.Item.Props) {
  return (
    <ComboboxPrimitive.Item
      data-slot="combobox-item"
      className={cn(
        'relative flex min-h-menu-item w-full cursor-default items-center gap-2 rounded-inner py-1.5 pr-8 pl-2 text-sm select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:outline-hidden data-highlighted:-outline-offset-2 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
        className,
      )}
      {...props}
    >
      {children}
      <ComboboxPrimitive.ItemIndicator
        render={
          <span className="pointer-events-none absolute right-2 flex size-icon items-center justify-center" />
        }
      >
        <CheckIcon aria-hidden className="size-icon" />
      </ComboboxPrimitive.ItemIndicator>
    </ComboboxPrimitive.Item>
  );
}

/**
 * The search input at the top of `ComboboxContent`. Base UI moves the focus into it when the
 * popup opens with a mouse or the keyboard – on touch it focuses the popup instead, so the
 * on-screen keyboard does not cover the list until the person taps the input. It needs an
 * accessible name (`aria-label`). Unlike `ComboboxInput`, `className` goes to the input itself:
 * there is no button beside it.
 */
function ComboboxPopupInput({ className, ...props }: ComboboxPrimitive.Input.Props) {
  return (
    <div data-slot="combobox-popup-input-group" className="relative border-b border-border p-1">
      <SearchIcon
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-4 size-icon -translate-y-1/2 text-muted-foreground xl:pointer-fine:left-3.5"
      />
      <ComboboxPrimitive.Input
        data-slot="combobox-popup-input"
        className={cn(
          'h-control w-full min-w-0 rounded-inner border border-input bg-transparent py-1 pr-3 pl-9 text-base transition-colors placeholder:text-muted-foreground hover:border-input-hover focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 xl:pointer-fine:pl-8 xl:pointer-fine:text-sm',
          className,
        )}
        {...props}
      />
    </div>
  );
}

/**
 * An item of a multiple choice (`multiple` on the root): a checkbox-styled box before the label,
 * checked while the item is selected. The box is decorative – the list is `aria-multiselectable`
 * and every item carries `aria-selected`; the tick, not only the colour, shows the state. The box
 * follows `aria-selected`: the `data-selected` variant of shadcn's CSS wants `"true"`, Base UI
 * writes an empty attribute.
 */
function ComboboxCheckboxItem({ className, children, ...props }: ComboboxPrimitive.Item.Props) {
  return (
    <ComboboxPrimitive.Item
      data-slot="combobox-checkbox-item"
      className={cn(
        'group/combobox-checkbox-item relative flex min-h-menu-item w-full cursor-default items-center gap-2 rounded-inner px-2 py-1.5 text-sm select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:outline-hidden data-highlighted:-outline-offset-2 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
        className,
      )}
      {...props}
    >
      <span
        aria-hidden
        data-slot="combobox-checkbox-item-box"
        className="flex size-(--choice-size) shrink-0 items-center justify-center rounded-inner border border-input text-primary-foreground transition-colors group-aria-selected/combobox-checkbox-item:border-primary group-aria-selected/combobox-checkbox-item:bg-primary"
      >
        <ComboboxPrimitive.ItemIndicator>
          <CheckIcon className="size-icon-compact" />
        </ComboboxPrimitive.ItemIndicator>
      </span>
      {children}
    </ComboboxPrimitive.Item>
  );
}

/**
 * A polite live region in the popup for what the list cannot say itself: loading, "type to find
 * more". Keep it mounted and change only its children, so screen readers announce each change.
 * While empty it has no height but stays displayed: a region under `display: none` leaves the
 * accessibility tree, and Base UI asks never to hide it. An error with an action is a
 * `role="alert"` block beside it instead (story `PickerError`).
 */
function ComboboxStatus({ className, ...props }: ComboboxPrimitive.Status.Props) {
  return (
    <ComboboxPrimitive.Status
      data-slot="combobox-status"
      className={cn('px-2 py-3 text-center text-sm text-muted-foreground empty:p-0', className)}
      {...props}
    />
  );
}

/**
 * Shown instead of the list when no item matches the input. Base UI renders it as a polite live
 * region and fills it only while nothing matches; like `ComboboxStatus` it stays displayed while
 * empty, with no height, so its text is announced when it appears (no `empty:hidden`).
 */
function ComboboxEmpty({ className, ...props }: ComboboxPrimitive.Empty.Props) {
  return (
    <ComboboxPrimitive.Empty
      data-slot="combobox-empty"
      className={cn('px-2 py-3 text-center text-sm text-muted-foreground empty:p-0', className)}
      {...props}
    />
  );
}

export {
  Combobox,
  ComboboxInput,
  ComboboxTrigger,
  ComboboxContent,
  ComboboxPopupInput,
  ComboboxList,
  ComboboxItem,
  ComboboxCheckboxItem,
  ComboboxStatus,
  ComboboxEmpty,
};
