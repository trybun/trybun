import { SkeletonText } from '@trybun/ui/components/skeleton';
import { getTranslations } from 'next-intl/server';
import {
  PageSkeleton,
  PageSkeletonHeader,
} from '../../../../features/app-shell/components/page-skeleton.js';

/** About of the Administrator panel loading, under the panel's heading and navigation (§18.5). */
export default async function Loading() {
  const t = await getTranslations('administration');
  return (
    <PageSkeleton width="readable">
      <PageSkeletonHeader title={t('about')} headingLevel={2} />
      <SkeletonText lines={4} />
    </PageSkeleton>
  );
}
