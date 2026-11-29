import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';
import { cn } from '@trybun/ui/lib/utils';

// The level is the place in the document outline (WCAG 1.3.1); the variant is the look, so a
// dialog title can be an h2 that looks like a group heading.
const headingVariants = cva('text-foreground', {
  variants: {
    variant: {
      page: 'type-title-page',
      section: 'type-title-section',
      group: 'type-title-group',
    },
  },
});

/** The levels a heading of the applications uses; deeper levels mean the page needs splitting. */
type HeadingLevel = 1 | 2 | 3 | 4;
type HeadingVariant = NonNullable<VariantProps<typeof headingVariants>['variant']>;

const DEFAULT_VARIANT: Record<HeadingLevel, HeadingVariant> = {
  1: 'page',
  2: 'section',
  3: 'group',
  4: 'group',
};

function Heading({
  level,
  variant,
  className,
  ...props
}: React.ComponentProps<'h1'> & { level: HeadingLevel; variant?: HeadingVariant }) {
  const Tag = `h${level}` as const;
  return (
    <Tag
      data-slot="heading"
      className={cn(headingVariants({ variant: variant ?? DEFAULT_VARIANT[level] }), className)}
      {...props}
    />
  );
}

export { Heading, type HeadingLevel, headingVariants };
