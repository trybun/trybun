import { Heading } from '@trybun/ui/components/heading';
import { Text } from '@trybun/ui/components/text';
import { cn } from '@trybun/ui/lib/utils';
import type { ComponentProps, ReactNode } from 'react';

/**
 * A page or an area that only tells the person something and offers what to do next (Rule 6): a
 * heading, the explanation and one action – the not-found and error pages, a refusal with `429`,
 * a deactivated account, an empty portal, the end of an invitation. `headingLevel` continues the
 * outline of the page around it. The explanation is reading text (16 px), as it is the content of
 * the page.
 */
export function Notice({
  title,
  headingLevel = 1,
  children,
  action,
  className,
  ...props
}: {
  title: ReactNode;
  headingLevel?: 1 | 2 | 3 | 4;
  children?: ReactNode;
  /** The next step: a button or a link styled as one. */
  action?: ReactNode;
} & Omit<ComponentProps<'div'>, 'title' | 'children'>) {
  return (
    <div className={cn('flex max-w-lg flex-col items-start gap-3', className)} {...props}>
      <Heading level={headingLevel}>{title}</Heading>
      {children !== undefined && (
        <Text variant="body-reading" className="text-muted-foreground">
          {children}
        </Text>
      )}
      {action}
    </div>
  );
}
