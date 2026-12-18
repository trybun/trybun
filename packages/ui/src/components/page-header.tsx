import { Heading } from '@trybun/ui/components/heading';
import { Text } from '@trybun/ui/components/text';
import { cn } from '@trybun/ui/lib/utils';
import type { ComponentProps, ReactNode } from 'react';

/**
 * The top of a page: its heading, an optional badge beside it (the key of a project), an
 * optional line on what the page is for, and the page's actions – beside the heading from the
 * tablet width on and below it on phones, the layout of the page headers of Primer and Atlassian.
 * `headingLevel` is 2 where a layout above already has the `h1`; `headingId` names the heading,
 * e.g. as the target of the focus. The heading is marked `data-page-heading`: the heading of the
 * page, which takes the focus when a person arrives after an action (`Arrival` of `apps/web`), also
 * under the `h1` of a layout. On a page of reading text the description is reading text,
 * 16 px.
 */
function PageHeader({
  title,
  badge,
  description,
  actions,
  headingLevel = 1,
  headingId,
  reading = false,
  className,
  ...props
}: {
  title: ReactNode;
  badge?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  headingLevel?: 1 | 2;
  /** The id of the heading, e.g. for the focus of a list it names. */
  headingId?: string;
  reading?: boolean;
} & Omit<ComponentProps<'div'>, 'title' | 'children'>) {
  const heading = (
    <Heading level={headingLevel} id={headingId} data-page-heading="" className="break-words">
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
