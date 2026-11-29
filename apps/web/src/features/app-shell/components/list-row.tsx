import { ListRow as UiListRow } from '@trybun/ui/components/list-row';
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
  className,
  children,
}: { size?: 'default' | 'reading'; className?: string; children: ReactNode } & (
  | { href: ComponentProps<typeof Link>['href']; compact?: never }
  | { href?: undefined; compact?: boolean }
)) {
  const shared = {
    ...(size === undefined ? {} : { size }),
    ...(className === undefined ? {} : { className }),
  };
  return href === undefined ? (
    <UiListRow {...shared} {...(compact === undefined ? {} : { compact })}>
      {children}
    </UiListRow>
  ) : (
    <UiListRow {...shared} render={<Link href={href} />}>
      {children}
    </UiListRow>
  );
}
