import Link from 'next/link';
import type { ReactNode } from 'react';
import { Brand } from './brand.js';
import { LazyUserMenu } from './lazy-user-menu.js';

/** The slots of the header actions; each draws its icon with `APP_HEADER_ICON_CLASS_NAME` (`app-header-icon.ts`). */
export interface AppHeaderSlots {
  /** **New ticket** of the team (S1-10 Q7); the portal passes none. */
  newTicket?: ReactNode;
  /** The search button that opens the command palette (§8.4, S2-05). */
  search?: ReactNode;
  /** The help menu: the help page of the current view and its product tours (§2.3, §2.4). */
  help?: ReactNode;
  /** The notification bell (§6.6). */
  notifications?: ReactNode;
}

/** The header of the application shell: brand, the slots of the header actions and the user menu. */
export function AppHeader({
  newTicket,
  search,
  help,
  notifications,
  homeHref = '/',
  accountName,
}: AppHeaderSlots & {
  /** Where the brand leads: the home of the team, or the portal root of end users (§5.7). */
  homeHref?: string;
  /** The display name or address of the signed-in account, for the button of the user menu. */
  accountName: string | undefined;
}) {
  return (
    <header
      data-slot="app-header"
      className="sticky top-0 z-40 flex h-app-header items-center gap-1 border-b border-border bg-background px-2 md:px-4"
    >
      <Link
        href={homeHref}
        className="flex min-h-11 items-center gap-2 rounded-control px-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
      >
        <Brand wordmarkClassName="sr-only md:not-sr-only" />
      </Link>
      <div className="ml-auto flex items-center gap-1">
        {newTicket}
        {search}
        {help}
        {notifications}
        <LazyUserMenu accountName={accountName} />
      </div>
    </header>
  );
}
