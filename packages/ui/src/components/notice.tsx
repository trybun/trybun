import { Heading, type HeadingLevel } from '@trybun/ui/components/heading';
import { Text } from '@trybun/ui/components/text';
import { cn } from '@trybun/ui/lib/utils';
import type { ComponentProps, ReactNode } from 'react';

/**
 * A page or an area that only tells the person something and offers what to do next: a
 * heading, the explanation and one action – the not-found and error pages, a refusal with `429`,
 * a deactivated account, an empty portal, the end of an invitation or of the setup wizard.
 * `headingLevel` continues the outline of the page around it. The explanation is reading text
 * (16 px), as it is the content of the page. `as="section"` with `headingId` and
 * `aria-labelledby` makes it a named region.
 */
function Notice({
  title,
  headingLevel = 1,
  headingId,
  as = 'div',
  children,
  action,
  className,
  ...props
}: {
  title: ReactNode;
  headingLevel?: HeadingLevel;
  headingId?: string;
  as?: 'div' | 'section';
  children?: ReactNode;
  /** The next step: a button or a link styled as one. */
  action?: ReactNode;
} & Omit<ComponentProps<'div'>, 'title' | 'children'>) {
  const Element = as;
  return (
    <Element className={cn('flex max-w-lg flex-col items-start gap-3', className)} {...props}>
      <Heading level={headingLevel} id={headingId}>
        {title}
      </Heading>
      {children ? (
        <Text variant="body-reading" className="text-muted-foreground">
          {children}
        </Text>
      ) : null}
      {action}
    </Element>
  );
}

export { Notice };
