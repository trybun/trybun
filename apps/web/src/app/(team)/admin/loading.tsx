import { getTranslations } from 'next-intl/server';
import {
  ListSkeleton,
  PageSkeleton,
  PageSkeletonHeader,
} from '../../../features/app-shell/components/page-skeleton.js';

/** Getting started of the Administrator panel loading, under the panel's heading and navigation, which the layout keeps (§18.5). */
export default async function Loading() {
  const t = await getTranslations('administration');
  return (
    <PageSkeleton width="readable">
      <PageSkeletonHeader title={t('gettingStarted')} headingLevel={2} />
      <ListSkeleton rows={5} />
    </PageSkeleton>
  );
}
