import { SkeletonText } from '@trybun/ui/components/skeleton';
import { getTranslations } from 'next-intl/server';
import {
  PageSkeleton,
  PageSkeletonHeader,
} from '../../../../features/app-shell/components/page-skeleton.js';

/**
 * About of the Administrator panel loading, under the panel's heading and navigation: its heading
 * and the version and licence of its description list (§18.5).
 */
export default async function Loading() {
  const t = await getTranslations('administration');
  return (
    <PageSkeleton width="readable" className="gap-4">
      <PageSkeletonHeader title={t('about')} headingLevel={2} />
      <div className="flex flex-col gap-3">
        <SkeletonText className="w-1/2" />
        <SkeletonText className="w-1/2" />
      </div>
    </PageSkeleton>
  );
}
