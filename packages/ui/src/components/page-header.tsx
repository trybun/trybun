import { Heading } from '@trybun/ui/components/heading';
import { Text } from '@trybun/ui/components/text';
import { cn } from '@trybun/ui/lib/utils';
import type { ComponentProps, ReactNode } from 'react';

/**
 * The top of a page: its heading, an optional badge beside it (the key of a project), an
 * optional line on what the page is for, and the page's actions – beside the heading from the
 * tablet width on and below it on phones, the layout of the page headers of Primer and Atlassian.
 * `headingLevel` is 2 where a layout above already has the `h1`. On a page of reading text the
 * description is reading text, 16 px.
 */
function PageHeader({
  title,
  badge,
  description,
  actions,
  headingLevel = 1,
  reading = false,
  className,
  ...props
}: {
  title: ReactNode;
  badge?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  headingLevel?: 1 | 2;
  reading?: boolean;
} & Omit<ComponentProps<'div'>, 'title' | 'children'>) {
  const heading = (
    <Heading level={headingLevel} className="break-words">
      {title}
    </Heading>
  );
  return (
    <div
      data-slot="page-header"
      className={cn(
        'flex flex-col gap-4 md:flex-row md:justify-between',
        // A heading alone centres its actions; a description keeps them at its first line.
        description ? 'md:items-start' : 'md:items-center',
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-col gap-1">
        {badge ? (
          <div className="flex flex-wrap items-center gap-3">
            {heading}
            {badge}
          </div>
        ) : (
          heading
        )}
        {description ? (
          <Text variant={reading ? 'body-reading' : 'body'} className="text-muted-foreground">
            {description}
          </Text>
        ) : null}
      </div>
      {actions}
    </div>
  );
}

export { PageHeader };
