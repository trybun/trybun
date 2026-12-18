import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@trybun/ui/lib/utils';
import type * as React from 'react';

// An alert always carries a title or text; an icon passed as a child adds a second cue, so colour
// is never the only one (§13.4). A status alert is a message in the page, so it has the subtle fill
// of its status with its border and an icon in its status colour, and the text stays the text of the
// page – as Primer, Polaris, Atlassian's section message and Fluent's message bar do; a solid fill is
// for a message about the whole site. On the tint the error of a control keeps its colour and
// contrast (`ControlError` 5.77:1 on the warning tint, 4.93:1 dark); an action in it is the bordered
// `outline` button, as on the page – a `secondary` fill would vanish on the tint (1.00:1).
const alertVariants = cva(
  'relative grid w-full items-start gap-x-2.5 gap-y-0.5 rounded-container border px-3 py-2.5 text-sm has-[>svg]:grid-cols-[auto_1fr] [&>svg]:col-start-1 [&>svg]:row-span-2 [&>svg]:mt-0.5 [&>svg]:size-icon [&>svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'border-border bg-card text-card-foreground',
        info: 'border-info-border bg-info-subtle text-foreground [&>svg]:text-info-text',
        warning:
          'border-warning-border bg-warning-subtle text-foreground [&>svg]:text-warning-text',
        destructive:
          'border-destructive-border bg-destructive-subtle text-foreground [&>svg]:text-destructive-text',
        // The outcome of an action told on the page it led to (A6), as GOV.UK's green banner.
        success:
          'border-success-border bg-success-subtle text-foreground [&>svg]:text-success-text',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

/**
 * A banner of the page: no live region – a banner is said by the focus that moves into it, and a
 * warning that appears after a choice says its text through `announce()` (§18 situation map,
 * question 16). Its role is the caller's (`role="alert"` only for an error that must interrupt).
 */
function Alert({
  className,
  variant = 'default',
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof alertVariants>) {
  return (
    <div
      data-slot="alert"
      data-variant={variant}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}

function AlertTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-title"
      className={cn(
        'col-start-1 type-body-strong in-[[data-slot=alert]:has(>svg)]:col-start-2',
        className,
      )}
      {...props}
    />
  );
}

function AlertDescription({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-description"
      className={cn('col-start-1 text-sm in-[[data-slot=alert]:has(>svg)]:col-start-2', className)}
      {...props}
    />
  );
}

export { Alert, AlertTitle, AlertDescription, alertVariants };
