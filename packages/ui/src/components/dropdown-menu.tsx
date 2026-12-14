'use client';

import { Menu as MenuPrimitive } from '@base-ui/react/menu';
import { cn } from '@trybun/ui/lib/utils';
import { ChevronRightIcon, CheckIcon, LoaderCircleIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { PendingAnnouncement } from './pending-announcement.js';

function DropdownMenu({ ...props }: MenuPrimitive.Root.Props) {
  return <MenuPrimitive.Root data-slot="dropdown-menu" {...props} />;
}

function DropdownMenuPortal({ ...props }: MenuPrimitive.Portal.Props) {
  return <MenuPrimitive.Portal data-slot="dropdown-menu-portal" {...props} />;
}

function DropdownMenuTrigger({ ...props }: MenuPrimitive.Trigger.Props) {
  return <MenuPrimitive.Trigger data-slot="dropdown-menu-trigger" {...props} />;
}

function DropdownMenuContent({
  align = 'start',
  alignOffset = 0,
  side = 'bottom',
  sideOffset = 4,
  className,
  ...props
}: MenuPrimitive.Popup.Props &
  Pick<MenuPrimitive.Positioner.Props, 'align' | 'alignOffset' | 'side' | 'sideOffset'>) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner
        className="isolate z-50"
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
      >
        <MenuPrimitive.Popup
          data-slot="dropdown-menu-content"
          className={cn(
            'z-50 max-h-(--available-height) w-(--anchor-width) min-w-32 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-container border border-border bg-popover p-1 text-popover-foreground shadow-overlay duration-fast focus-unmarked data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:overflow-hidden data-closed:fade-out-0 data-closed:zoom-out-95',
            className,
          )}
          {...props}
        />
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  );
}

function DropdownMenuGroup({ ...props }: MenuPrimitive.Group.Props) {
  return <MenuPrimitive.Group data-slot="dropdown-menu-group" {...props} />;
}

function DropdownMenuLabel({
  className,
  inset,
  ...props
}: MenuPrimitive.GroupLabel.Props & {
  inset?: boolean;
}) {
  return (
    <MenuPrimitive.GroupLabel
      data-slot="dropdown-menu-label"
      data-inset={inset}
      className={cn(
        'px-1.5 py-1 text-xs font-medium text-muted-foreground data-inset:pl-7',
        className,
      )}
      {...props}
    />
  );
}

// Items have the height of the token `menu-item`: 44 px for touch, 32 px compact (§2.9).
// The look of every item, also of a link item.
const ITEM_CLASS_NAME = cn(
  "group/dropdown-menu-item relative flex min-h-menu-item cursor-default items-center gap-1.5 rounded-inner px-1.5 py-1.5 text-sm select-none focus:bg-accent focus:text-accent-foreground focus:outline-hidden focus:-outline-offset-2 not-data-[variant=destructive]:focus:**:text-accent-foreground data-highlighted:outline-hidden data-highlighted:-outline-offset-2 data-inset:pl-7 data-pending:opacity-80 data-[variant=destructive]:text-destructive data-[variant=destructive]:focus:bg-destructive-subtle data-[variant=destructive]:focus:text-destructive data-disabled:not-data-pending:pointer-events-none data-disabled:not-data-pending:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-icon data-[variant=destructive]:*:[svg]:text-destructive",
);

/**
 * The pending state of an item whose action leaves the page, e.g. **Sign out** (§18.5, #425): the
 * menu stays open (`closeOnClick={false}`), the item keeps its label, a spinner takes the place of
 * its icon and turns only without reduced motion, and it takes no press – Base UI's disabled item
 * stays focusable and `aria-disabled` – dimmed to the 80 % of every `aria-disabled` control
 * (ADR 0018), not the 50 % of a disabled item. `pendingMessage` is said by the announcer of the
 * page, as for a pending `Button`.
 */
type PendingItemProps =
  { pending?: undefined; pendingMessage?: never } | { pending: boolean; pendingMessage: string };

function DropdownMenuItem({
  className,
  inset,
  variant = 'default',
  pending,
  pendingMessage,
  disabled,
  children,
  ...props
}: MenuPrimitive.Item.Props & {
  inset?: boolean;
  variant?: 'default' | 'destructive';
} & PendingItemProps) {
  const isPending = pending === true;
  return (
    <MenuPrimitive.Item
      data-slot="dropdown-menu-item"
      data-inset={inset}
      data-variant={variant}
      data-pending={isPending ? '' : undefined}
      className={cn(
        ITEM_CLASS_NAME,
        'data-pending:[&>svg:not([data-slot=dropdown-menu-item-spinner])]:hidden',
        className,
      )}
      disabled={isPending ? true : disabled}
      {...props}
    >
      {isPending && (
        <LoaderCircleIcon
          data-slot="dropdown-menu-item-spinner"
          aria-hidden="true"
          className="motion-safe:animate-spin"
        />
      )}
      {children}
      {isPending && pendingMessage !== undefined && (
        <PendingAnnouncement message={pendingMessage} />
      )}
    </MenuPrimitive.Item>
  );
}

// An item that navigates: a link with the keyboard navigation of the menu. Pass the router's link
// component through `render` (§18.6).
function DropdownMenuLinkItem({
  className,
  inset,
  closeOnClick = true,
  ...props
}: MenuPrimitive.LinkItem.Props & {
  inset?: boolean;
}) {
  return (
    <MenuPrimitive.LinkItem
      data-slot="dropdown-menu-item"
      data-inset={inset}
      data-variant="default"
      closeOnClick={closeOnClick}
      className={cn(ITEM_CLASS_NAME, className)}
      {...props}
    />
  );
}

function DropdownMenuSub({ ...props }: MenuPrimitive.SubmenuRoot.Props) {
  return <MenuPrimitive.SubmenuRoot data-slot="dropdown-menu-sub" {...props} />;
}

function DropdownMenuSubTrigger({
  className,
  inset,
  children,
  ...props
}: MenuPrimitive.SubmenuTrigger.Props & {
  inset?: boolean;
}) {
  return (
    <MenuPrimitive.SubmenuTrigger
      data-slot="dropdown-menu-sub-trigger"
      data-inset={inset}
      className={cn(
        "flex min-h-menu-item cursor-default items-center gap-1.5 rounded-inner px-1.5 py-1.5 text-sm select-none focus:bg-accent focus:text-accent-foreground focus:outline-hidden focus:-outline-offset-2 not-data-[variant=destructive]:focus:**:text-accent-foreground data-highlighted:outline-hidden data-highlighted:-outline-offset-2 data-inset:pl-7 data-popup-open:bg-accent data-popup-open:text-accent-foreground data-open:bg-accent data-open:text-accent-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-icon",
        className,
      )}
      {...props}
    >
      {children}
      <ChevronRightIcon className="ml-auto" />
    </MenuPrimitive.SubmenuTrigger>
  );
}

function DropdownMenuSubContent({
  align = 'start',
  alignOffset = -3,
  side = 'right',
  sideOffset = 0,
  className,
  ...props
}: ComponentProps<typeof DropdownMenuContent>) {
  return (
    <DropdownMenuContent
      data-slot="dropdown-menu-sub-content"
      className={cn(
        'w-auto min-w-24 rounded-container border border-border bg-popover p-1 text-popover-foreground shadow-overlay duration-fast data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
        className,
      )}
      align={align}
      alignOffset={alignOffset}
      side={side}
      sideOffset={sideOffset}
      {...props}
    />
  );
}

function DropdownMenuCheckboxItem({
  className,
  children,
  checked,
  inset,
  ...props
}: MenuPrimitive.CheckboxItem.Props & {
  inset?: boolean;
}) {
  return (
    <MenuPrimitive.CheckboxItem
      data-slot="dropdown-menu-checkbox-item"
      data-inset={inset}
      className={cn(
        "relative flex min-h-menu-item cursor-default items-center gap-1.5 rounded-inner py-1.5 pr-8 pl-1.5 text-sm select-none focus:bg-accent focus:text-accent-foreground focus:outline-hidden focus:-outline-offset-2 focus:**:text-accent-foreground data-highlighted:outline-hidden data-highlighted:-outline-offset-2 data-inset:pl-7 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-icon",
        className,
      )}
      checked={checked}
      {...props}
    >
      <span
        className="pointer-events-none absolute right-2 flex items-center justify-center"
        data-slot="dropdown-menu-checkbox-item-indicator"
      >
        <MenuPrimitive.CheckboxItemIndicator>
          <CheckIcon />
        </MenuPrimitive.CheckboxItemIndicator>
      </span>
      {children}
    </MenuPrimitive.CheckboxItem>
  );
}

function DropdownMenuRadioGroup({ ...props }: MenuPrimitive.RadioGroup.Props) {
  return <MenuPrimitive.RadioGroup data-slot="dropdown-menu-radio-group" {...props} />;
}

function DropdownMenuRadioItem({
  className,
  children,
  inset,
  ...props
}: MenuPrimitive.RadioItem.Props & {
  inset?: boolean;
}) {
  return (
    <MenuPrimitive.RadioItem
      data-slot="dropdown-menu-radio-item"
      data-inset={inset}
      className={cn(
        "relative flex min-h-menu-item cursor-default items-center gap-1.5 rounded-inner py-1.5 pr-8 pl-1.5 text-sm select-none focus:bg-accent focus:text-accent-foreground focus:outline-hidden focus:-outline-offset-2 focus:**:text-accent-foreground data-highlighted:outline-hidden data-highlighted:-outline-offset-2 data-inset:pl-7 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-icon",
        className,
      )}
      {...props}
    >
      <span
        className="pointer-events-none absolute right-2 flex items-center justify-center"
        data-slot="dropdown-menu-radio-item-indicator"
      >
        <MenuPrimitive.RadioItemIndicator>
          <CheckIcon />
        </MenuPrimitive.RadioItemIndicator>
      </span>
      {children}
    </MenuPrimitive.RadioItem>
  );
}

function DropdownMenuSeparator({ className, ...props }: MenuPrimitive.Separator.Props) {
  return (
    <MenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      className={cn('-mx-1 my-1 h-px bg-border', className)}
      {...props}
    />
  );
}

function DropdownMenuShortcut({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      data-slot="dropdown-menu-shortcut"
      className={cn(
        'ml-auto text-xs tracking-widest text-muted-foreground group-focus/dropdown-menu-item:text-accent-foreground',
        className,
      )}
      {...props}
    />
  );
}

export {
  DropdownMenu,
  DropdownMenuPortal,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
};
