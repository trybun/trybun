import { SkipLink } from '@trybun/ui/components/skip-link';
import { useTranslations } from 'next-intl';
import { type ReactNode, Suspense } from 'react';
import { type NavigationContext, PORTAL_HREF } from '../navigation.js';
import { type AppHeaderSlots, AppHeader } from './app-header.js';
import { Arrival } from './arrival.js';
import { BottomNavigation } from './bottom-navigation.js';
import { SideNavigation } from './side-navigation.js';

/**
 * The application shell (§2.9), mobile-first: header and bottom navigation on phones, side
 * navigation from the tablet width on (collapsible to icons; on desktop the layout passes the
 * choice this browser remembers as `isDesktopNavigationCollapsed`). The same shell serves the team
 * and the end-user portal (§5.7); `navigation` decides which destinations it offers – the global
 * actions of a team account (`allowedActions`, §18.3), or the portal's – and the layout passes it
 * from its prefetched data, so the navigation loads no API client before the first paint; `accountName` comes the
 * same way, for the button of the user menu.
 */
export function AppShell({
  children,
  navigation,
  isDesktopNavigationCollapsed,
  accountName,
  ...slots
}: AppHeaderSlots & {
  children: ReactNode;
  navigation: NavigationContext;
  isDesktopNavigationCollapsed: boolean;
  /** The display name or address of the signed-in account, from its prefetched data. */
  accountName: string | undefined;
}) {
  const t = useTranslations('appShell');
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink targetId="main">{t('skipToContent')}</SkipLink>
      <AppHeader
        {...slots}
        homeHref={navigation.shell === 'portal' ? PORTAL_HREF : '/'}
        accountName={accountName}
      />
      <div className="flex flex-1">
        <SideNavigation navigation={navigation} isDesktopCollapsed={isDesktopNavigationCollapsed} />
        {/* No `tabIndex`: the skip link gives it the focus only for a moment (ADR 0024, #762). */}
        <main
          id="main"
          className="min-w-0 flex-1 px-4 pt-6 pb-above-bottom-nav-6 focus-unmarked md:px-6 md:pb-6"
        >
          {/* It reads the query: in `Suspense`, so the page stays static (§18 situation map, 29). */}
          <Suspense fallback={null}>
            <Arrival />
          </Suspense>
          {children}
        </main>
      </div>
      <BottomNavigation navigation={navigation} />
    </div>
  );
}
