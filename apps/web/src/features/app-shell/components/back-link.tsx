import { cn } from '@trybun/ui/lib/utils';
import { ChevronLeftIcon } from 'lucide-react';
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

/**
 * The link above the heading of a detail page back to the page it belongs to (Rule 6), as the
 * back link of GOV.UK and the parent link of Primer's page header: a real link to the parent
 * page, `href`, whose name is the label ("Projects"), never a history step. It is 44 px high on
 * touch and compact with a fine pointer on wide screens (§2.9).
 */
export function BackLink({
  href,
  children,
  className,
  ...props
}: {
  href: ComponentProps<typeof Link>['href'];
  /** The name of the parent page. */
  children: ReactNode;
} & Omit<ComponentProps<typeof Link>, 'href' | 'children'>) {
  return (
    <Link
      href={href}
      className={cn(
        'flex min-h-11 w-fit items-center gap-1 rounded-inner type-body-strong text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none xl:pointer-fine:min-h-0',
        className,
      )}
      {...props}
    >
      <ChevronLeftIcon aria-hidden className="size-4" />
      {children}
    </Link>
  );
}
