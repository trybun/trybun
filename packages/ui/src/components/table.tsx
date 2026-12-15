'use client';

import { useRender } from '@base-ui/react/use-render';
import { useKeepFocusInList } from '@trybun/ui/hooks/use-keep-focus-in-list';
import { cn } from '@trybun/ui/lib/utils';
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from 'lucide-react';
import {
  createContext,
  use,
  useLayoutEffect,
  useRef,
  type ComponentProps,
  type RefObject,
} from 'react';
import { Button } from '@trybun/ui/components/button';

// A presentational table (§18.6): the feature renders rows and wires sorting and selection (e.g.
// TanStack Table) itself. The container scrolls sideways, so a wide table never widens the page
// on a 360 px phone (§2.9). It is the size container `table`, whose width the label limit of
// `table-label-share-*` divides among the narrow columns; a container on the `<table>` itself
// would be ignored (CSS Containment: no size containment of a table box).
function Table({ className, ...props }: ComponentProps<'table'>) {
  const containerRef = useRef<HTMLDivElement>(null);
  useLabelReserve(containerRef);
  return (
    <div
      ref={containerRef}
      data-slot="table-container"
      className="@container/table relative w-full overflow-x-auto"
    >
      <table
        data-slot="table"
        className={cn('w-full caption-bottom text-sm', className)}
        {...props}
      />
    </div>
  );
}

/**
 * The width of a column outside the label shares (§18.6), measured on its header: `width` – the
 * rendered width of a column that keeps its content on one line (a checkbox, an identifier);
 * `min-width` – the narrowest width of the full-width column.
 */
type TableLabelReserve = 'width' | 'min-width';

/**
 * Measures the reserved width of the label shares (`table-label-share-*`): the sum of the header
 * cells with `labelReserve`, set as `--table-label-reserved` on the table. A fixed reserve cannot
 * know the width of an identifier – a project key of up to ten characters – or of a text with the
 * spacing of WCAG 1.4.12, and the table then overflowed; no CSS in current browsers lets the limit
 * of one column follow the rendered width of another, so the table measures it. The value is a
 * measured length, not a style: the class `table-label-reserved-<n>` is the reserve on the server
 * and before the first measurement. A hidden column adds nothing; the measurement follows the
 * size of the measured headers and of the container.
 */
function useLabelReserve(containerRef: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const container = containerRef.current;
    const table = container?.querySelector<HTMLTableElement>(':scope > table');
    const heads = table?.tHead?.rows[0]
      ? [...table.tHead.rows[0].cells].filter((cell) => cell.dataset.labelReserve)
      : [];
    if (!container || !table || heads.length === 0) return;
    let written = '';
    const measure = () => {
      let reserved = 0;
      for (const head of heads) {
        if (head.getClientRects().length === 0) continue;
        reserved +=
          head.dataset.labelReserve === 'min-width'
            ? parseFloat(getComputedStyle(head).minWidth) || 0
            : head.getBoundingClientRect().width;
      }
      const value = `${Math.ceil(reserved)}px`;
      if (value === written) return;
      written = value;
      table.style.setProperty('--table-label-reserved', value);
    };
    measure();
    // Without `ResizeObserver` (jsdom) the first measurement stays, as in `ScrollFade`.
    if (typeof ResizeObserver === 'undefined') return;
    // The new reserve resizes the observed headers; written in the observer's own callback, that
    // resize would be observed again in the same frame, and the browser reports a loop with
    // undelivered notifications (#730). The measurement waits for the next frame instead, once
    // for all the sizes that changed, and writes only a changed reserve.
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    observer.observe(container);
    for (const head of heads) {
      if (head.dataset.labelReserve === 'width') observer.observe(head);
    }
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  });
}

function TableHeader({ className, ...props }: ComponentProps<'thead'>) {
  return (
    <thead
      data-slot="table-header"
      className={cn('bg-sunken [&_tr]:border-b', className)}
      {...props}
    />
  );
}

// A row of the body is at least the row token high (`h-row`: 40 px compact, 44 px with touch,
// design-system foundations, Density and sizing); the height of a table row is a minimum, so a
// row whose labels wrap grows with them and nothing is clipped (WCAG 1.4.12). The selector of the
// body outranks a class on a row, so a table that needs other rows overrides it on `TableBody`
// (`[&>tr]:h-auto`), not on a `TableRow`.
/**
 * The rows of a table. A row removed while it holds the focus gives the focus to the same control
 * of the next row, else of the row before, else to the heading (`keepFocusInList`, §18.5, #775).
 */
function TableBody({ className, ref, ...props }: ComponentProps<'tbody'>) {
  const body = useRef<HTMLTableSectionElement>(null);
  useKeepFocusInList(body);
  return useRender({
    defaultTagName: 'tbody',
    ref: ref === undefined ? body : [ref, body],
    props: {
      'data-slot': 'table-body',
      className: cn('[&_tr:last-child]:border-0 [&>tr]:h-row', className),
      ...props,
    },
  });
}

function TableFooter({ className, ...props }: ComponentProps<'tfoot'>) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn('border-t bg-sunken font-medium [&>tr]:last:border-b-0', className)}
      {...props}
    />
  );
}

// A selected row has `data-state="selected"`; its checkbox is the cue besides the colour.
function TableRow({ className, ...props }: ComponentProps<'tr'>) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        'border-b transition-colors hover:bg-accent has-aria-expanded:bg-accent-active data-[state=selected]:bg-selected',
        className,
      )}
      {...props}
    />
  );
}

/** The `aria-sort` values of a sortable column header. */
type TableSortDirection = 'ascending' | 'descending' | 'none';

const TableSortContext = createContext<TableSortDirection>('none');

// The hit area of a checkbox ends 4 px before a sort button in the next header, so a press on the
// edge of the button sorts (WCAG 2.5.8 target size, §2.9, #658). On phones and tablets the cell is
// 44 px high and 48 px wide: the 44 px hit area starts at its left edge and the wider right padding
// leaves the 4 px. Compact on desktop with a precise pointer, where the 8 px padding keeps the
// 24 px hit area 4 px clear.
const CHECKBOX_CELL_CLASS_NAME = cn(
  '[&:has([role=checkbox])]:h-11 [&:has([role=checkbox])]:w-12 [&:has([role=checkbox])]:pr-4.5 [&:has([role=checkbox])]:pl-3.5 xl:pointer-fine:[&:has([role=checkbox])]:h-auto xl:pointer-fine:[&:has([role=checkbox])]:w-auto xl:pointer-fine:[&:has([role=checkbox])]:px-2',
);

/**
 * A column header (`th scope="col"`). With `sortDirection` the column is sortable: the header
 * carries `aria-sort` and a `TableSortButton` inside it shows the direction. With `labelReserve`
 * the column is outside the label shares of the table and its width is measured (§18.6).
 */
function TableHead({
  className,
  sortDirection,
  labelReserve,
  children,
  ...props
}: ComponentProps<'th'> & {
  sortDirection?: TableSortDirection;
  labelReserve?: TableLabelReserve;
}) {
  return (
    <th
      data-slot="table-head"
      data-label-reserve={labelReserve}
      scope="col"
      aria-sort={sortDirection}
      className={cn(
        'h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground',
        CHECKBOX_CELL_CLASS_NAME,
        className,
      )}
      {...props}
    >
      {sortDirection ? (
        <TableSortContext value={sortDirection}>{children}</TableSortContext>
      ) : (
        children
      )}
    </th>
  );
}

const SORT_ICONS = {
  ascending: ArrowUpIcon,
  descending: ArrowDownIcon,
  none: ArrowUpDownIcon,
} as const;

/**
 * The button of a sortable column header, inside a `TableHead` with `sortDirection`. Its
 * accessible name is the column name; the direction is announced through `aria-sort`. In the
 * label limit of the table (`table-label-share-*`) its label wraps and the button grows with its
 * lines, keeping its touch target – 44 px, compact on a desktop with a precise pointer (§2.9).
 */
function TableSortButton({ className, children, ...props }: ComponentProps<typeof Button>) {
  const direction = use(TableSortContext);
  const Icon = SORT_ICONS[direction];
  return (
    <Button
      data-slot="table-sort-button"
      data-direction={direction}
      variant="ghost"
      size="sm"
      className={cn(
        // In forced colours the outline is inside the button: the table scrolls sideways and
        // would cut off an outline around a button of its first row (§13.4). Only the colours
        // change smoothly: the width follows the label share of the table, which a transition of
        // every property would animate for 150 ms on each resize of the table (#581).
        '-mx-2 h-auto min-h-control-sm px-2 py-1 text-left type-body-strong transition-colors focus-visible:-outline-offset-2',
        className,
      )}
      {...props}
    >
      {children}
      <Icon
        aria-hidden
        data-icon="inline-end"
        className={cn(direction === 'none' && 'text-muted-foreground')}
      />
    </Button>
  );
}

function TableCell({ className, ...props }: ComponentProps<'td'>) {
  return (
    <td
      data-slot="table-cell"
      className={cn('p-2 align-middle whitespace-nowrap', CHECKBOX_CELL_CLASS_NAME, className)}
      {...props}
    />
  );
}

/**
 * The header cell of a row (`th scope="row"`): the cell that names the record, e.g. the name of an
 * account, so a screen reader announces it with every other cell of the row.
 */
function TableRowHeader({ className, ...props }: ComponentProps<'th'>) {
  return (
    <th
      data-slot="table-row-header"
      scope="row"
      className={cn('p-2 text-left align-middle type-body-strong whitespace-nowrap', className)}
      {...props}
    />
  );
}

/**
 * The label of a cell or a header that cannot be sorted in a narrow column: in the label limit of
 * the table (`table-label-share-*`) it is at most the limit wide and wraps; elsewhere it is plain
 * text.
 */
function TableCellLabel({ className, ...props }: ComponentProps<'span'>) {
  return <span data-slot="table-cell-label" className={className} {...props} />;
}

/**
 * The name of the table, which a screen reader announces with it. `visuallyHidden` keeps it for
 * assistive technologies only, for a table under a heading that already names it on the screen.
 */
function TableCaption({
  className,
  visuallyHidden = false,
  ...props
}: ComponentProps<'caption'> & { visuallyHidden?: boolean }) {
  return (
    <caption
      data-slot="table-caption"
      className={cn(visuallyHidden ? 'sr-only' : 'mt-4 type-body text-muted-foreground', className)}
      {...props}
    />
  );
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableRowHeader,
  TableCellLabel,
  TableCaption,
  TableSortButton,
  type TableLabelReserve,
  type TableSortDirection,
};
