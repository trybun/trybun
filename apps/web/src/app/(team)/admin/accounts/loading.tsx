import { getTranslations } from 'next-intl/server';
import {
  ListSkeleton,
  PageSkeleton,
  PageSkeletonHeader,
} from '../../../../features/app-shell/components/page-skeleton.js';

/**
 * The Accounts page loading: its header with the space of Invite, its search and filters, and rows
 * (§18.5).
 */
export default async function Loading() {
  const t = await getTranslations('users.accounts');
  return (
    <PageSkeleton>
      <PageSkeletonHeader
        title={t('title')}
        description={t('description')}
        headingLevel={2}
        actionReserved
      />
      <ListSkeleton controls="filters" />
    </PageSkeleton>
  );
}
