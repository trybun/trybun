import { Heading, type HeadingLevel } from '@trybun/ui/components/heading';
import { Text } from '@trybun/ui/components/text';
import { cn } from '@trybun/ui/lib/utils';
import type { ComponentProps, ReactNode } from 'react';

/**
 * A named region of a page (Rule 6): a heading, an optional description and the content, as the
 * card header of shadcn and the annotated section of Polaris. The heading names the region
 * (`aria-labelledby`), so `id` is required; `headingLevel` continues the outline of the page.
 */
export function Section({
  id,
  title,
  headingLevel = 2,
  description,
  children,
  className,
  ...props
}: {
  /** The id of the heading, unique on the page. */
  id: string;
  title: ReactNode;
  headingLevel?: Exclude<HeadingLevel, 1>;
  description?: ReactNode;
  children: ReactNode;
} & Omit<ComponentProps<'section'>, 'id' | 'title' | 'children'>) {
  return (
    <section aria-labelledby={id} className={cn('flex flex-col gap-4', className)} {...props}>
      <div className="flex flex-col gap-1">
        <Heading level={headingLevel} id={id}>
          {title}
        </Heading>
        {description ? <Text className="text-muted-foreground">{description}</Text> : null}
      </div>
      {children}
    </section>
  );
}
