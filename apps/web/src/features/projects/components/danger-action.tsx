import { Heading } from '@trybun/ui/components/heading';
import { Text } from '@trybun/ui/components/text';
import type { ReactNode } from 'react';

/**
 * One action of a Danger zone (§7.3) – of a project or an organization: its title and what it does,
 * with the button beside it from the tablet width on. `headingLevel` continues the outline of the
 * page around it.
 */
export function DangerAction({
  title,
  description,
  headingLevel,
  children,
}: {
  title: string;
  description: string;
  headingLevel: 3 | 4;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-container border border-border p-4 md:flex-row md:items-center">
      <div className="flex flex-1 flex-col gap-1">
        <Heading level={headingLevel}>{title}</Heading>
        <Text className="text-muted-foreground">{description}</Text>
      </div>
      {children}
    </div>
  );
}
