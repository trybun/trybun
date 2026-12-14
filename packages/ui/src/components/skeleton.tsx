import { cn } from '@trybun/ui/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps, ReactNode } from 'react';

/**
 * A shape of a page still loading (§18.2, #719 step 3d decisions 7680735265): a muted box in the
 * place of content that is on its way – a row, a field, a panel. Shapes are decorative
 * (`aria-hidden`): the one text a screen reader needs is the label of their `SkeletonGroup`. They
 * pulse only without reduced motion, twice, so they are still within 5 s of their appearance
 * (WCAG 2.2.2); forced colours, which remove backgrounds, keep them as an outline. The radius is
 * the one of a text line; a row or a panel takes the radius of its role through `className`.
 */
function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      aria-hidden
      data-slot="skeleton"
      className={cn('rounded-inner bg-accent motion-safe:animate-skeleton-pulse', className)}
      {...props}
    />
  );
}

// The text styles of `Heading` and `Text`, which a line of text stands in for.
const skeletonTextVariants = cva('', {
  variants: {
    variant: {
      'title-page': 'type-title-page',
      'title-section': 'type-title-section',
      'title-group': 'type-title-group',
      'body-reading': 'type-body-reading',
      body: 'type-body',
      caption: 'type-caption',
    },
  },
  defaultVariants: {
    variant: 'body',
  },
});

/**
 * Lines of text still loading, in the text style they stand in for: each line is as high as the
 * font and keeps half of the leading above and below it (Primer's `SkeletonText`), so it takes the
 * height of the real line and nothing moves when the text arrives. A sibling of `Skeleton`, not a
 * prop of it: a box is sized by its place, a line by a text style. The lines fill the width of the
 * element (`className`); the last of several ends early, as a paragraph does. Widths are fixed,
 * never random, as the server renders them.
 */
function SkeletonText({
  variant,
  lines = 1,
  className,
  ...props
}: { lines?: number } & VariantProps<typeof skeletonTextVariants> &
  Omit<ComponentProps<'div'>, 'children'>) {
  return (
    // A flex column: the margins of the lines add up instead of collapsing, as lines of text do.
    <div data-slot="skeleton-text" className={cn('flex flex-col', className)} {...props}>
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton
          key={index}
          className={cn(
            skeletonTextVariants({ variant }),
            'skeleton-line',
            lines > 1 && index === lines - 1 && 'w-2/3',
          )}
        />
      ))}
    </div>
  );
}

/**
 * The shapes of one loading view, revealed together after about 1 s, as anything that loads
 * faster needs no sign (NN/g): CSS alone delays it, so the server's HTML holds it back before any
 * script runs. `label` – "Loading the page…" – is the one text of the group, visually hidden and
 * static: a screen reader finds it where the content will be, without a live region, as the new
 * page's title is announced by the router and its content is no status message (WCAG 4.1.3).
 */
function SkeletonGroup({
  label,
  className,
  children,
  ...props
}: { label: ReactNode } & ComponentProps<'div'>) {
  return (
    <div data-slot="skeleton-group" className={cn('animate-skeleton-reveal', className)} {...props}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export { Skeleton, SkeletonGroup, SkeletonText };
