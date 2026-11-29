import { cn } from '@trybun/ui/lib/utils';
import { ChevronRightIcon } from 'lucide-react';
import Link from 'next/link';
import { createContext, use, type ComponentProps, type ReactNode } from 'react';

/**
 * A list of records as cards (Rule 6), on the native `ul` and `li`, so a screen reader announces
 * the list and its length. `role="list"` keeps that in Safari with VoiceOver, which drops the list
 * semantics of a `ul` without bullets (Tailwind's Preflight, "Accessibility considerations"; Scott
 * O'Hara, "Lists and Safari"). The parts follow the `Item` of shadcn/ui (content, title,
 * description, actions).
 */
export function RowList({ className, ...props }: ComponentProps<'ul'>) {
  return <ul role="list" className={cn('flex flex-col gap-2', className)} {...props} />;
}

type RowSize = 'default' | 'reading';
const RowSizeContext = createContext<RowSize>('default');

const CARD_CLASS_NAME = cn(
  'flex gap-3 rounded-container border border-border bg-card text-card-foreground',
);

/**
 * One record of a `RowList`.
 *
 * - With `href` the whole card is one link to the record, with a chevron, as the rows of Plane and
 *   GitHub; it holds no other control.
 * - Without it the card holds the content and its `RowActions`, side by side from the tablet width
 *   on and stacked on phones.
 * - `compact` keeps a row without `href` on one line on every width, for a short record with one
 *   action (a domain, a project of an organization).
 * - `size="reading"` is a row of the customer portal: a 16 px title in a roomier card (§2.9).
 */
export function ListRow({
  href,
  size = 'default',
  compact = false,
  className,
  children,
}: { size?: RowSize; className?: string; children: ReactNode } & (
  | { href: ComponentProps<typeof Link>['href']; compact?: never }
  | { href?: undefined; compact?: boolean }
)) {
  const paddingClassName = cn(size === 'reading' ? 'p-4' : 'p-3');
  return (
    <RowSizeContext value={size}>
      {href === undefined ? (
        <li
          className={cn(
            CARD_CLASS_NAME,
            paddingClassName,
            compact ? 'min-h-11 items-center py-1.5' : 'flex-col md:flex-row md:items-center',
            className,
          )}
        >
          {children}
        </li>
      ) : (
        <li>
          <Link
            href={href}
            className={cn(
              CARD_CLASS_NAME,
              paddingClassName,
              size === 'reading' ? 'min-h-20' : 'min-h-11',
              'items-center hover:bg-accent focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none',
              className,
            )}
          >
            {children}
            <ChevronRightIcon
              aria-hidden
              className={cn(
                'shrink-0 text-muted-foreground',
                size === 'reading' ? 'size-5' : 'size-4',
              )}
            />
          </Link>
        </li>
      )}
    </RowSizeContext>
  );
}

/** The text of a row: its title and description lines, taking the free width. */
export function RowContent({ className, ...props }: ComponentProps<'span'>) {
  return <span className={cn('flex min-w-0 flex-1 flex-col gap-1', className)} {...props} />;
}

/**
 * The name of the record: UI text in the team view, reading text in the portal. It is cut to one
 * line; `wrap` shows a long title in full, e.g. the title of a ticket.
 */
export function RowTitle({
  wrap = false,
  className,
  ...props
}: { wrap?: boolean } & ComponentProps<'span'>) {
  const size = use(RowSizeContext);
  return (
    <span
      className={cn(
        wrap ? 'break-words' : 'truncate',
        size === 'reading' ? 'type-body-reading-strong' : 'type-body-strong',
        className,
      )}
      {...props}
    />
  );
}

/** A secondary line of a row: an e-mail address, a role, a date. */
export function RowDescription({ className, ...props }: ComponentProps<'span'>) {
  return <span className={cn('type-body text-muted-foreground', className)} {...props} />;
}

/** The controls of a row without `href`, e.g. a role select and **Remove**. */
export function RowActions({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('flex gap-2', className)} {...props} />;
}
