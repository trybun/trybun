import { getTranslations } from 'next-intl/server';
import {
  ListSkeleton,
  PageSkeleton,
  PageSkeletonHeader,
} from '../../../../../features/app-shell/components/page-skeleton.js';

/**
 * The Organizations page loading: its header with the space of New organization, the Active /
 * Archived tabs and rows (§18.5).
 */
export default async function Loading() {
  const t = await getTranslations('organizations');
  return (
    <PageSkeleton>
      <PageSkeletonHeader
        title={t('title')}
        description={t('description')}
        headingLevel={2}
        actionReserved
      />
      <ListSkeleton controls="tabs" />
    </PageSkeleton>
  );
}
