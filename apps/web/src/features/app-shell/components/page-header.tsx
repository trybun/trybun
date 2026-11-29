import { Heading } from '@trybun/ui/components/heading';
import { Text } from '@trybun/ui/components/text';
import type { ReactNode } from 'react';

/**
 * The top of a page (Rule 6): its heading, an optional line on what the page is for, and the
 * page's actions, beside the heading from the tablet width on and below it on phones – the layout
 * of the page headers of Primer and Atlassian. `headingLevel` is 2 where a layout above already
 * has the `h1` (the administration panel).
 */
export function PageHeader({
  title,
  description,
  actions,
  headingLevel = 1,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  headingLevel?: 1 | 2;
}) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <Heading level={headingLevel} className="break-words">
          {title}
        </Heading>
        {description !== undefined && <Text className="text-muted-foreground">{description}</Text>}
      </div>
      {actions}
    </div>
  );
}
