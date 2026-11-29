import { BackLink as UiBackLink } from '@trybun/ui/components/back-link';
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

/**
 * `BackLink` of `@trybun/ui` with the link of Next.js, bound here once (§18.6): the link above
 * the heading of a detail page to its parent page, `href`.
 */
export function BackLink({
  className,
  children,
  ...link
}: { children: ReactNode } & Omit<ComponentProps<typeof Link>, 'children'>) {
  return (
    <UiBackLink className={className} render={<Link {...link} />}>
      {children}
    </UiBackLink>
  );
}
