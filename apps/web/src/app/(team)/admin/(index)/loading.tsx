import { getTranslations } from 'next-intl/server';
import {
  ListSkeleton,
  PageSkeleton,
  PageSkeletonHeader,
} from '../../../../features/app-shell/components/page-skeleton.js';

/**
 * Getting started of the Administrator panel loading, under the panel's heading and navigation,
 * which the layout keeps: its heading, its progress and the cards of its items (§18.5).
 */
export default async function Loading() {
  const t = await getTranslations('administration');
  return (
    <PageSkeleton width="readable" className="gap-4">
      <PageSkeletonHeader title={t('gettingStarted')} headingLevel={2} pendingDescription />
      <ListSkeleton row="card" rows={6} />
    </PageSkeleton>
  );
}
