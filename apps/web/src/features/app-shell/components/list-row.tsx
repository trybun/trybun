import { ListRow as UiListRow, type RowSize } from '@trybun/ui/components/list-row';
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

export {
  RowActions,
  RowContent,
  RowDescription,
  RowList,
  RowTitle,
} from '@trybun/ui/components/list-row';

/**
 * `ListRow` of `@trybun/ui` with the link of Next.js, bound here once (§18.6): with `href` the
 * whole card is a link to the record; without it the card holds the content and its actions.
 */
export function ListRow({
  href,
  size,
  compact,
  loadMoreId,
  className,
  children,
}: { size?: RowSize; className?: string; children: ReactNode } & (
  | { href: ComponentProps<typeof Link>['href']; compact?: never; loadMoreId?: string }
  | { href?: undefined; compact?: boolean; loadMoreId?: never }
)) {
  return href === undefined ? (
    <UiListRow size={size} compact={compact} className={className}>
      {children}
    </UiListRow>
  ) : (
    <UiListRow
      size={size}
      loadMoreId={loadMoreId}
      className={className}
      render={<Link href={href} />}
    >
      {children}
    </UiListRow>
  );
}
