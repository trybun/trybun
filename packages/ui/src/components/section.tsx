import { Heading, type HeadingLevel } from '@trybun/ui/components/heading';
import { Text } from '@trybun/ui/components/text';
import { cn } from '@trybun/ui/lib/utils';
import type { ComponentProps, ReactNode } from 'react';

/**
 * A named region of a page: a heading, an optional description, optional actions and
 * the content, as the card header of shadcn (title, description, action) and the annotated
 * section of Polaris. The heading names the region (`aria-labelledby`), so `headingId` is required;
 * `headingLevel` continues the outline of the page. An `id` goes to the `section` itself, like its other props. Actions sit beside the heading and wrap
 * below it when the row is too narrow.
 */
function Section({
  headingId,
  title,
  headingLevel = 2,
  description,
  actions,
  children,
  className,
  ...props
}: {
  /** The id of the heading, unique on the page; it names the region. */
  headingId: string;
  title: ReactNode;
  headingLevel?: Exclude<HeadingLevel, 1>;
  description?: ReactNode;
  /** Controls for the whole section, e.g. a button that adds to its list. */
  actions?: ReactNode;
  children: ReactNode;
} & Omit<ComponentProps<'section'>, 'title' | 'children'>) {
  const heading = (
    <Heading level={headingLevel} id={headingId}>
      {title}
    </Heading>
  );
  return (
    <section
      data-slot="section"
      aria-labelledby={headingId}
      className={cn('flex flex-col gap-4', className)}
      {...props}
    >
      <div data-slot="section-header" className="flex flex-col gap-1">
        {actions ? (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            {heading}
            {actions}
          </div>
        ) : (
          heading
        )}
        {description ? <Text className="text-muted-foreground">{description}</Text> : null}
      </div>
      {children}
    </section>
  );
}

export { Section };
