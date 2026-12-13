import { Heading, type HeadingLevel } from '@trybun/ui/components/heading';
import { Text } from '@trybun/ui/components/text';
import { cn } from '@trybun/ui/lib/utils';
import type { LucideIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

/**
 * An empty list or view (§18.2, #719 step 3c decisions 7675261533, ADR 0021): in place of the
 * whole list – a table with its column headers –, centred in its area, without a frame, at the
 * compact size of Primer's Blankslate. It has three uses, told apart by its texts and its action:
 *
 * - **first use**: the state as its heading ("No projects"), a sentence on what appears here and
 *   why, and the create action of the page – with its label – only when the person may create;
 * - **no results** of filters or a search: a heading that names the object, a sentence that
 *   suggests a change, and **Clear filters**, which resets the view – never **Create**;
 * - **informational**, e.g. an empty Archived tab: the state and where its items come from, no
 *   action.
 *
 * `icon` is decorative – the text says everything – and is the object's icon of the navigation,
 * or the search icon for no results. The heading is a real one (`headingLevel` continues the
 * outline of the page) at the size of a group heading. `reading` sets the description in reading
 * text, for the portal (§2.9). It is no live region: a change of a list's results is said by its
 * status near the filters (WCAG 4.1.3), and the empty state of a page's first load needs no
 * announcement. A small empty section inside a page keeps `EmptyText`.
 */
function Empty({
  icon,
  title,
  headingLevel,
  headingId,
  reading = false,
  action,
  children,
  className,
  ...props
}: {
  /** The decorative icon of the object, or of a search for no results. */
  icon?: LucideIcon;
  title: ReactNode;
  headingLevel: HeadingLevel;
  headingId?: string;
  /** The description as reading text (16 px), for the portal. */
  reading?: boolean;
  /** One way on: the create action, **Clear filters**, or a link. */
  action?: ReactNode;
  children?: ReactNode;
} & Omit<ComponentProps<'div'>, 'title' | 'children'>) {
  const Icon = icon;
  return (
    <div
      data-slot="empty"
      className={cn('flex flex-col items-center gap-3 p-4 text-center', className)}
      {...props}
    >
      {Icon !== undefined && (
        <div
          data-slot="empty-icon"
          className="flex size-10 items-center justify-center rounded-container bg-muted text-muted-foreground"
        >
          <Icon aria-hidden className="size-icon-nav" />
        </div>
      )}
      <div className="flex flex-col items-center gap-1">
        <Heading level={headingLevel} variant="group" id={headingId}>
          {title}
        </Heading>
        {children !== undefined && (
          <Text
            variant={reading ? 'body-reading' : 'body'}
            className="max-w-sm text-balance text-muted-foreground"
          >
            {children}
          </Text>
        )}
      </div>
      {action}
    </div>
  );
}

export { Empty };
