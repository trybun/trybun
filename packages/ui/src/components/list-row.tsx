'use client';

import { useRender } from '@base-ui/react/use-render';
import { keepFocusInList } from '@trybun/ui/lib/keep-focus-in-list';
import { loadMoreItem } from '@trybun/ui/lib/load-more-item';
import { cn } from '@trybun/ui/lib/utils';
import { ChevronRightIcon } from 'lucide-react';
import { useCallback, type ComponentProps, type ReactElement, type ReactNode } from 'react';

/**
 * A list of records as cards, on the native `ul` and `li`, so a screen reader announces the list
 * and its length. `role="list"` keeps that in Safari with VoiceOver, which drops the list
 * semantics of a `ul` without bullets (Tailwind's Preflight, "Accessibility considerations"; Scott
 * O'Hara, "Lists and Safari"). The parts follow the `Item` of shadcn/ui (content, title,
 * description, actions). A row removed while it holds the focus gives the focus to the same
 * control of the next row, else of the row before, else to the heading of the list's section
 * (`keepFocusInList`, #775).
 */
function RowList({ className, ref, ...props }: ComponentProps<'ul'>) {
  const keepFocus = useCallback(
    (list: HTMLUListElement | null) => {
      if (typeof ref === 'function') {
        ref(list);
      } else if (ref !== null && ref !== undefined) {
        ref.current = list;
      }
      if (list === null) {
        return undefined;
      }
      const release = keepFocusInList(list);
      return () => {
        release();
        if (typeof ref === 'function') {
          ref(null);
        } else if (ref !== null && ref !== undefined) {
          ref.current = null;
        }
      };
    },
    [ref],
  );
  return (
    <ul
      ref={keepFocus}
      data-slot="row-list"
      role="list"
      className={cn('flex flex-col gap-2', className)}
      {...props}
    />
  );
}

/** The size of a row: UI text, or reading text in a roomier card. */
type RowSize = 'default' | 'reading';

const CARD_CLASS_NAME = cn(
  'group/list-row flex gap-3 rounded-container border border-border bg-card text-card-foreground',
);

/** The link of a row, around the content and a chevron. */
function RowLink({
  render,
  size,
  loadMoreId,
  className,
  children,
}: {
  render: ReactElement;
  size: RowSize;
  loadMoreId: string | undefined;
  className: string | undefined;
  children: ReactNode;
}) {
  return useRender({
    defaultTagName: 'a',
    render,
    props: {
      ...(loadMoreId === undefined ? {} : loadMoreItem(loadMoreId)),
      className: cn(
        CARD_CLASS_NAME,
        size === 'reading' ? 'min-h-20 p-4' : 'min-h-11 p-3',
        'items-center hover:bg-accent focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden',
        className,
      ),
      children: (
        <>
          {children}
          <ChevronRightIcon
            aria-hidden
            className={cn(
              'shrink-0 text-muted-foreground',
              size === 'reading' ? 'size-icon-nav' : 'size-icon',
            )}
          />
        </>
      ),
    },
    state: { slot: 'list-row', size },
  });
}

/**
 * One record of a `RowList`.
 *
 * - With `render` the whole card is one link to the record, with a chevron, as the rows of Plane
 *   and GitHub; it holds no other control. `render` is the link element – an `a`, or the link of a
 *   router, which an application binds once in a wrapper of its own.
 * - Without it the card holds the content and its `RowActions`, side by side from the tablet width
 *   on and stacked on phones.
 * - `compact` keeps a row without a link on one line on every width, for a short record with one
 *   action (a domain, a project of an organization).
 * - `size="reading"` is a row of reading text: a 16 px title in a roomier card (§2.9).
 * - `loadMoreId` is the ID of the record in a list read page by page: its link takes the focus
 *   as the first of a new page (`LoadMore`). A row without a link marks its `RowTitle` itself.
 *
 * The classes of the place win over those of the size (`className` is merged last). The size
 * reaches the title through `data-size`, not a context, so the row works in a Server Component.
 * `render` is an empty link element: its own children would replace the content and the chevron.
 */
function ListRow({
  render,
  size = 'default',
  compact = false,
  loadMoreId,
  className,
  children,
}: { size?: RowSize; className?: string; children: ReactNode } & (
  | { render: ReactElement; compact?: never; loadMoreId?: string }
  | { render?: undefined; compact?: boolean; loadMoreId?: never }
)) {
  if (render !== undefined) {
    return (
      <li data-slot="list-row-item">
        <RowLink render={render} size={size} loadMoreId={loadMoreId} className={className}>
          {children}
        </RowLink>
      </li>
    );
  }
  return (
    <li
      data-slot="list-row"
      data-size={size}
      className={cn(
        CARD_CLASS_NAME,
        size === 'reading' ? 'p-4' : 'p-3',
        compact ? 'min-h-11 items-center py-1.5' : 'flex-col md:flex-row md:items-center',
        className,
      )}
    >
      {children}
    </li>
  );
}

/** The text of a row: its title and description lines, taking the free width. */
function RowContent({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      data-slot="row-content"
      className={cn('flex min-w-0 flex-1 flex-col gap-1', className)}
      {...props}
    />
  );
}

/**
 * The name of the record: UI text, or reading text in a row of `size="reading"`. It is cut to one
 * line; `wrap` shows a long title in full, e.g. the title of a ticket. The text style follows the
 * size of the row and is not for the place to change: a `type-*` class in `className` does not
 * win over the one of a reading row.
 */
function RowTitle({
  wrap = false,
  className,
  ...props
}: { wrap?: boolean } & ComponentProps<'span'>) {
  return (
    <span
      data-slot="row-title"
      className={cn(
        wrap ? 'break-words' : 'truncate',
        'type-body-strong group-data-[size=reading]/list-row:type-body-reading-strong',
        className,
      )}
      {...props}
    />
  );
}

/** A secondary line of a row: an e-mail address, a role, a date. */
function RowDescription({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      data-slot="row-description"
      className={cn('type-body text-muted-foreground', className)}
      {...props}
    />
  );
}

/** The controls of a row without a link, e.g. a role select and **Remove**. */
function RowActions({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="row-actions" className={cn('flex gap-2', className)} {...props} />;
}

export { RowList, ListRow, RowContent, RowTitle, RowDescription, RowActions, type RowSize };
