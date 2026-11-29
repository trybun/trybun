import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@trybun/ui/lib/utils';

/**
 * The facts of a record as terms with their values: a `dl` whose items are a `div` with the `dt`
 * and the `dd`, as HTML allows and the summary list of GOV.UK and the data list of Radix do. The
 * term is muted and the value has the colour of text, both UI text of one size, as in Plane and
 * Radix.
 *
 * The layout follows the width of the list itself, not of the window: where the list is at least
 * 20 rem wide the terms share a column, as wide as the longest of them (at least 7.5 rem, as the
 * data list of Radix, and at most 10 rem), with the values beside them; in a narrower list – a
 * side panel, a small phone – the term stands above its value. The same list is therefore right
 * below the content of a page and in a narrow column beside it. `className` and the other props
 * reach the `dl`.
 */
function DescriptionList({ className, ...props }: ComponentProps<'dl'>) {
  return (
    <div data-slot="description-list-container" className="@container/description-list">
      <dl
        data-slot="description-list"
        className={cn(
          'grid gap-x-4 gap-y-3 type-body @xs/description-list:grid-cols-[fit-content(10rem)_minmax(0,1fr)]',
          className,
        )}
        {...props}
      />
    </div>
  );
}

/**
 * A term with its value. `className` and the other props reach the `dd`, the value; the term and
 * the `div` that groups them have the style of the list.
 */
function DescriptionItem({
  term,
  className,
  children,
  ...props
}: { term: ReactNode } & ComponentProps<'dd'>) {
  return (
    <div
      data-slot="description-item"
      className="@xs/description-list:col-span-2 @xs/description-list:grid @xs/description-list:grid-cols-subgrid @xs/description-list:items-baseline"
    >
      <dt
        data-slot="description-term"
        className="text-muted-foreground @xs/description-list:min-w-30"
      >
        {term}
      </dt>
      <dd data-slot="description-value" className={cn('min-w-0 break-words', className)} {...props}>
        {children}
      </dd>
    </div>
  );
}

export { DescriptionList, DescriptionItem };
