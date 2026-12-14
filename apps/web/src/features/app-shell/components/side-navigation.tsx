'use client';

import { Button } from '@trybun/ui/components/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@trybun/ui/components/tooltip';
import { DESKTOP_MEDIA_QUERY, useMediaQuery } from '@trybun/ui/hooks/use-media-query';
import { cn } from '@trybun/ui/lib/utils';
import { PanelLeftCloseIcon, PanelLeftOpenIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation.js';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { changeNavigationCollapsed } from '../change-navigation-collapsed.js';
import { isCurrentItem, type NavigationContext, navigationItemsFor } from '../navigation.js';

/**
 * The side navigation from the tablet width on (§2.9), collapsible to icons: collapsed by default
 * on tablets, expanded by default on desktop. Each breakpoint has its own state and CSS picks the
 * one that applies, so the server renders the right width at every width. The desktop choice is
 * remembered in this browser (`isDesktopCollapsed`, from the layout); the tablet state is not.
 * Collapsed, every icon shows its name in a tooltip on hover and keyboard focus; the `sr-only` label
 * stays its accessible name.
 */
export function SideNavigation({
  navigation,
  isDesktopCollapsed: isInitiallyDesktopCollapsed,
}: {
  navigation: NavigationContext;
  isDesktopCollapsed: boolean;
}) {
  const t = useTranslations('appShell');
  const pathname = usePathname();
  const [isTabletExpanded, setIsTabletExpanded] = useState(false);
  const [isDesktopCollapsed, setIsDesktopCollapsed] = useState(isInitiallyDesktopCollapsed);
  // The state of the breakpoint that applies. `false` on the server: a tooltip renders nothing
  // until it opens, so the value only has to be right by the first hover or focus.
  const isCollapsed = useMediaQuery(DESKTOP_MEDIA_QUERY) ? isDesktopCollapsed : !isTabletExpanded;
  function toggleDesktop() {
    const isCollapsed = !isDesktopCollapsed;
    setIsDesktopCollapsed(isCollapsed);
    // Only remembers the choice; the navigation works without it.
    changeNavigationCollapsed(isCollapsed).catch(() => undefined);
  }
  return (
    <nav
      aria-label={t('mainNavigation')}
      data-tour="app-shell-navigation"
      className={cn(
        'hidden shrink-0 border-r border-border bg-sidebar md:block',
        isTabletExpanded ? 'w-60' : 'w-16',
        isDesktopCollapsed ? 'xl:w-16' : 'xl:w-60',
      )}
    >
      <div className="sticky top-app-header flex flex-col gap-1 p-2">
        <NavigationToggle
          className="xl:hidden"
          isExpanded={isTabletExpanded}
          onToggle={() => setIsTabletExpanded(!isTabletExpanded)}
        />
        <NavigationToggle
          // With a mouse the button is 32 px: the margin centres its icon on the icons of the links.
          className="hidden xl:inline-flex xl:pointer-fine:ml-1.5"
          isExpanded={!isDesktopCollapsed}
          onToggle={toggleDesktop}
        />
        <TooltipProvider>
          <ul className="flex flex-col gap-1">
            {navigationItemsFor(navigation, 'wide').map((item) => {
              const { href, labelKey, icon } = item;
              const Icon = icon;
              const isCurrentPage = isCurrentItem(item, pathname);
              return (
                <li key={href}>
                  <Tooltip disabled={!isCollapsed}>
                    <TooltipTrigger
                      render={
                        <Link
                          href={href}
                          aria-current={isCurrentPage ? 'page' : undefined}
                          className={cn(
                            'flex min-h-nav-item items-center gap-3 rounded-control px-3 py-1.5 type-body-strong text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
                            isCurrentPage && 'bg-accent text-foreground',
                          )}
                        />
                      }
                    >
                      <Icon aria-hidden className="size-icon-nav shrink-0" />
                      <span
                        className={cn(
                          !isTabletExpanded && 'sr-only',
                          isDesktopCollapsed ? 'xl:sr-only' : 'xl:not-sr-only',
                        )}
                      >
                        {t(labelKey)}
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side="right">{t(labelKey)}</TooltipContent>
                  </Tooltip>
                </li>
              );
            })}
          </ul>
        </TooltipProvider>
      </div>
    </nav>
  );
}

/** The button that collapses or expands the side navigation at one breakpoint. */
function NavigationToggle({
  className,
  isExpanded,
  onToggle,
}: {
  className: string;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations('appShell');
  return (
    <Button
      variant="ghost"
      size="icon"
      className={className}
      aria-expanded={isExpanded}
      aria-label={isExpanded ? t('collapseNavigation') : t('expandNavigation')}
      onClick={onToggle}
    >
      {isExpanded ? <PanelLeftCloseIcon aria-hidden /> : <PanelLeftOpenIcon aria-hidden />}
    </Button>
  );
}
