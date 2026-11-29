import { Heading } from '@trybun/ui/components/heading';
import { Text } from '@trybun/ui/components/text';
import { cn } from '@trybun/ui/lib/utils';
import type { ComponentProps, ReactNode } from 'react';

/**
 * One action that cannot be undone, in a zone of such actions: its title and what it does, with
 * the button beside it from the tablet width on and below it on phones. `headingLevel` continues
 * the outline of the page around it.
 */
function DangerAction({
  title,
  description,
  headingLevel,
  children,
  className,
  ...props
}: {
  title: string;
  description: string;
  headingLevel: 3 | 4;
  children: ReactNode;
} & Omit<ComponentProps<'div'>, 'title' | 'children'>) {
  return (
    <div
      data-slot="danger-action"
      className={cn(
        'flex flex-col gap-3 rounded-container border border-border p-4 md:flex-row md:items-center',
        className,
      )}
      {...props}
    >
      <div className="flex flex-1 flex-col gap-1">
        <Heading level={headingLevel}>{title}</Heading>
        <Text className="text-muted-foreground">{description}</Text>
      </div>
      {children}
    </div>
  );
}

export { DangerAction };
