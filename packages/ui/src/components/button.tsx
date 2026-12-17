import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@trybun/ui/lib/utils';
import { PendingAnnouncement } from './pending-announcement.js';
import { PendingSpinner, type PendingProps } from './pending-spinner.js';

// Touch targets are 44 px (§2.9); the compact sizes apply only on desktop with a precise pointer.
// A button that keeps the focus but takes no press (`aria-disabled`: pending, or Show more while
// its list is read) is dimmed to 80 %, where the label of every variant keeps a contrast of
// 4.5:1 – 4.59:1 at the least, destructive on the dark theme (ADR 0018) –, and shows no hover or
// press: Base UI cancels the press, and the pointer still reaches the button, so a click keeps the
// focus on it.
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-control border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all select-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden not-aria-disabled:active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-disabled:opacity-80 aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive forced-colors:transition-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-icon",
  {
    variants: {
      variant: {
        // The ring has the colour of the fill; the offset keeps a gap between them.
        default:
          'bg-primary text-primary-foreground not-aria-disabled:hover:bg-primary-hover focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        outline:
          'border-border bg-transparent text-foreground not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-foreground aria-expanded:bg-accent-active aria-expanded:text-foreground',
        secondary:
          'bg-secondary text-secondary-foreground not-aria-disabled:hover:bg-accent aria-expanded:bg-secondary aria-expanded:text-secondary-foreground',
        ghost:
          'not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-foreground aria-expanded:bg-accent-active aria-expanded:text-foreground',
        // The opener of a confirmation in the Danger zone (§18 situation map, question 23; Primer's
        // danger): red text and border on the neutral background, filled on hover. Its text keeps
        // 4.5:1 on every surface of both themes, also dimmed – 4.63:1 at the least (light, muted).
        danger:
          'border-destructive-border bg-transparent text-destructive-text not-aria-disabled:hover:border-transparent not-aria-disabled:hover:bg-destructive not-aria-disabled:hover:text-destructive-foreground aria-expanded:bg-destructive-subtle',
        destructive:
          'bg-destructive text-destructive-foreground not-aria-disabled:hover:bg-destructive-hover focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        link: 'text-link underline-offset-4 not-aria-disabled:hover:underline',
      },
      size: {
        default:
          'h-control gap-1.5 px-3 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 xl:pointer-fine:px-2.5 xl:pointer-fine:has-data-[icon=inline-end]:pr-2 xl:pointer-fine:has-data-[icon=inline-start]:pl-2',
        sm: "h-control-sm gap-1 px-2.5 text-xs has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-icon-compact",
        lg: 'h-11 gap-1.5 px-3 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 xl:pointer-fine:h-9',
        icon: 'size-control',
        'icon-sm': 'size-control-sm',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

/**
 * The pending state of a button whose action is under way (Primer's loading Button, §18.5).
 * `pendingMessage` is what the announcer of the page says when the button becomes pending, e.g.
 * "Saving…": the label stays as it is, as the changed name of a focused button is not announced
 * reliably (Primer, Base UI); `null` where the place announces itself (`PendingProps`).
 */

/**
 * A pending button keeps its label; a spinner takes the place of its icon, or stands before the
 * label when it has none (Primer's guidance – its code hides such a label, which the maintainer
 * rejected, #719). It is `aria-disabled`, not `disabled`, so it keeps the focus (HTML Standard) and
 * takes no press – Base UI cancels the click, which also stops the implicit submission of its
 * form by Enter. It is dimmed to 80 %, as every `aria-disabled` button (above). The spinner turns
 * only without reduced motion, as the spinner of an uploading attachment.
 */
function Button({
  className,
  variant = 'default',
  size = 'default',
  pending,
  pendingMessage,
  disabled,
  focusableWhenDisabled,
  children,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants> & PendingProps) {
  const isPending = pending === true;
  return (
    <ButtonPrimitive
      data-slot="button"
      data-pending={isPending ? '' : undefined}
      className={cn(
        buttonVariants({ variant, size }),
        // The spinner replaces the icon; it moves to the end when the only icon stands there.
        'has-[>svg[data-icon=inline-end]]:not-has-[>svg[data-icon=inline-start]]:[&>[data-slot=button-spinner]]:order-last data-pending:[&>svg:not([data-slot=button-spinner])]:hidden',
        className,
      )}
      // Without the pending state both reach Base UI as they came, also from a trigger that renders
      // the button (`render`).
      disabled={isPending ? true : disabled}
      focusableWhenDisabled={isPending ? true : focusableWhenDisabled}
      {...props}
    >
      {isPending && <PendingSpinner slot="button-spinner" />}
      {children}
      {isPending && typeof pendingMessage === 'string' && (
        <PendingAnnouncement message={pendingMessage} />
      )}
    </ButtonPrimitive>
  );
}

export { Button, buttonVariants };
