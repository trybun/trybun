'use client';

import { TabNav, TabNavLink } from '@trybun/ui/components/tab-nav';
import Link from 'next/link';
import { usePathname } from 'next/navigation.js';
import { useTranslations } from 'next-intl';

const SECTIONS = [
  { href: '/admin', labelKey: 'gettingStarted' },
  { href: '/admin/accounts', labelKey: 'accounts' },
  { href: '/admin/organizations', labelKey: 'organizations' },
  { href: '/admin/about', labelKey: 'about' },
] as const;

/**
 * The sections of the Administrator panel; later tasks add theirs (settings). They are pages, so
 * the bar is a `TabNav`, navigation that looks like tabs (§18.6). On a narrow screen it runs to
 * the edges of the page and scrolls sideways.
 */
export function AdministrationNavigation() {
  const t = useTranslations('administration');
  const pathname = usePathname();

  return (
    <div className="-mx-4">
      <TabNav aria-label={t('sections')} className="px-4">
        {SECTIONS.map(({ href, labelKey }) => {
          // A section stays marked on its nested pages, e.g. an organization.
          const isCurrentPage = pathname === href;
          const isCurrentSection = href !== '/admin' && pathname.startsWith(`${href}/`);
          return (
            <TabNavLink
              key={href}
              render={<Link href={href} />}
              current={isCurrentPage ? 'page' : isCurrentSection ? 'section' : undefined}
            >
              {t(labelKey)}
            </TabNavLink>
          );
        })}
      </TabNav>
    </div>
  );
}
