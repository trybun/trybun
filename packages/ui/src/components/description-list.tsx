import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@trybun/ui/lib/utils';

/**
 * The facts of a record as terms with their values: a `dl` whose items are a `div` with the `dt`
 * and the `dd`, as HTML allows and the summary list of GOV.UK and the data list of Radix do. The
 * term is muted and the value has the colour of text, both UI text of one size, as in Plane and
 * Radix.
 *
 * The layout follows the width of the list itself, not of the window: the term stands beside its
 * value, in a column of its own, where the list is at least 20 rem wide, and above it in a
 * narrower one – a side panel, a small phone. The same list is therefore right below the content
 * of a page and in a narrow column beside it.
 */
function DescriptionList({ className, ...props }: ComponentProps<'dl'>) {
  return (
    <dl
      data-slot="description-list"
      className={cn('@container/description-list flex flex-col gap-3 type-body', className)}
      {...props}
    />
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
      className="@xs/description-list:grid @xs/description-list:grid-cols-[minmax(0,10rem)_minmax(0,1fr)] @xs/description-list:items-baseline @xs/description-list:gap-x-4"
    >
      <dt data-slot="description-term" className="text-muted-foreground">
        {term}
      </dt>
      <dd data-slot="description-value" className={cn('min-w-0 break-words', className)} {...props}>
        {children}
      </dd>
    </div>
  );
}

export { DescriptionList, DescriptionItem };
