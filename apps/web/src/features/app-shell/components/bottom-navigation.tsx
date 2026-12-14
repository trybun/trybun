'use client';

import { cn } from '@trybun/ui/lib/utils';
import Link from 'next/link';
import { usePathname } from 'next/navigation.js';
import { useTranslations } from 'next-intl';
import { isCurrentItem, type NavigationContext, navigationItemsFor } from '../navigation.js';

/** The bottom navigation of phones (§2.9), above the home indicator. */
export function BottomNavigation({ navigation }: { navigation: NavigationContext }) {
  const t = useTranslations('appShell');
  const pathname = usePathname();
  return (
    <nav
      aria-label={t('mainNavigation')}
      data-slot="bottom-navigation"
      data-tour="app-shell-navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background pb-safe-offset-0 md:hidden"
    >
      <ul className="flex">
        {navigationItemsFor(navigation, 'phone').map((item) => {
          const { href, labelKey, icon } = item;
          const Icon = icon;
          const isCurrentPage = isCurrentItem(item, pathname);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={isCurrentPage ? 'page' : undefined}
                className={cn(
                  'flex min-h-bottom-nav flex-col items-center justify-center gap-0.5 type-caption text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden focus-visible:-outline-offset-2 focus-visible:ring-inset',
                  isCurrentPage && 'text-foreground',
                )}
              >
                <Icon aria-hidden className="size-icon-bar" />
                {t(labelKey)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
