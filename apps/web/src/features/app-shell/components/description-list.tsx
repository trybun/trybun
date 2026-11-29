import { cn } from '@trybun/ui/lib/utils';
import type { ComponentProps, ReactNode } from 'react';

/**
 * The facts of a record as terms with their values (Rule 6): a `dl` whose items are a `div` with
 * the `dt` and the `dd`, as HTML allows and the summary list of GOV.UK and the data list of Radix
 * do. The term is muted and the value has the colour of text, both UI text of one size, as in
 * Plane and Radix.
 *
 * - By default the term stands above its value on phones and beside it from the tablet width on.
 * - `layout="sidebar"` is for a panel beside the content: term and value side by side while the
 *   panel is below the content, and stacked once it is a narrow column (`lg`).
 */
export function DescriptionList({
  layout = 'columns',
  className,
  ...props
}: { layout?: 'columns' | 'sidebar' } & ComponentProps<'dl'>) {
  return (
    <dl
      data-layout={layout}
      className={cn(
        'group/description-list grid type-body',
        layout === 'columns'
          ? 'gap-y-3 md:grid-cols-[auto_minmax(0,1fr)] md:gap-x-6'
          : 'grid-cols-[minmax(0,10rem)_minmax(0,1fr)] items-center gap-x-4 gap-y-3 lg:grid-cols-1 lg:gap-y-1',
        className,
      )}
      {...props}
    />
  );
}

/** A term with its value; the value may be text, a link or a control. */
export function DescriptionItem({
  term,
  children,
  className,
  ...props
}: { term: ReactNode; children: ReactNode } & Omit<ComponentProps<'dd'>, 'children'>) {
  return (
    <div className="flex flex-col gap-0.5 group-data-[layout=sidebar]/description-list:contents md:contents lg:group-data-[layout=sidebar]/description-list:block lg:group-data-[layout=sidebar]/description-list:pb-2">
      <dt className="text-muted-foreground">{term}</dt>
      <dd className={cn('min-w-0 break-words', className)} {...props}>
        {children}
      </dd>
    </div>
  );
}
