import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@trybun/ui/lib/utils';

// A badge always carries text (or an icon with text): colour alone never conveys a state (§13.4).
const badgeVariants = cva(
  'group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive forced-colors:transition-none [&>svg]:pointer-events-none [&>svg]:size-icon-badge!',
  {
    variants: {
      variant: {
        // The ring has the colour of the fill; the offset keeps a gap between them.
        default:
          'bg-primary text-primary-foreground focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background [a]:hover:bg-primary-hover',
        secondary: 'bg-secondary text-secondary-foreground [a]:hover:bg-accent',
        destructive: 'bg-destructive text-destructive-foreground [a]:hover:bg-destructive-hover',
        success: 'bg-success text-success-foreground [a]:hover:bg-success-hover',
        warning: 'bg-warning text-warning-foreground [a]:hover:bg-warning-hover',
        info: 'bg-info text-info-foreground [a]:hover:bg-info-hover',
        // The subtle tones of the status quartets (fill, text, decorative border): the text has
        // 6.7:1 or more on its fill, so an icon in the text colour also passes 3:1. Statuses use
        // them, so that several badges in a row stay calm (#719).
        'neutral-subtle': 'border-border bg-secondary text-secondary-foreground',
        'info-subtle': 'border-info-border bg-info-subtle text-info-text',
        'warning-subtle': 'border-warning-border bg-warning-subtle text-warning-text',
        'success-subtle': 'border-success-border bg-success-subtle text-success-text',
        'destructive-subtle':
          'border-destructive-border bg-destructive-subtle text-destructive-text',
        outline:
          'border-border text-foreground [a]:hover:bg-accent [a]:hover:text-muted-foreground',
        ghost: 'hover:bg-accent hover:text-muted-foreground',
        link: 'text-link underline-offset-4 hover:underline',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

function Badge({
  className,
  variant = 'default',
  render,
  ...props
}: useRender.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: 'span',
    props: mergeProps<'span'>(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props,
    ),
    render,
    state: {
      slot: 'badge',
      variant,
    },
  });
}

export { Badge, badgeVariants };
