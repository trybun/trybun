'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { buttonVariants } from '@trybun/ui/components/button';
import { Empty } from '@trybun/ui/components/empty';
import type { HeadingLevel } from '@trybun/ui/components/heading';
import { cn } from '@trybun/ui/lib/utils';
import { FolderKanbanIcon } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { myTicketsQueryOptions } from '../../tickets/queries.js';
import { myTicketsHref } from '../hrefs.js';

/**
 * The portal root of an end user without an active project (§5.7): one `Empty` for the page the
 * server renders and for the list the browser reads after a failed prefetch, so the two never
 * differ (#719 step 3c), with **My tickets** when the person has tickets, e.g. in archived
 * projects. The server prefetches the first ticket; the browser reads it on the other path.
 */
export function EmptyPortalRoot({ headingLevel }: { headingLevel: HeadingLevel }) {
  const t = useTranslations('portal.root');
  const tickets = useInfiniteQuery(myTicketsQueryOptions(browserApiClient, { limit: 1 }));
  const hasTickets = (tickets.data?.pages[0]?.items.length ?? 0) > 0;
  return (
    <Empty
      icon={FolderKanbanIcon}
      title={t('emptyTitle')}
      headingLevel={headingLevel}
      reading
      action={
        hasTickets && (
          <Link
            href={myTicketsHref()}
            className={cn(buttonVariants({ variant: 'outline' }), 'w-full md:w-fit')}
          >
            {t('myTickets')}
          </Link>
        )
      }
    >
      {t('emptyDescription')}
    </Empty>
  );
}
