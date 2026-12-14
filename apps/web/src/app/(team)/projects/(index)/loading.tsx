import { getTranslations } from 'next-intl/server';
import {
  ListSkeleton,
  PageSkeleton,
  PageSkeletonHeader,
} from '../../../../features/app-shell/components/page-skeleton.js';

/**
 * The Projects page loading: its header, the Active / Archived tabs and rows (§18.5). No space for
 * New project, which only the Administrator gets.
 */
export default async function Loading() {
  const t = await getTranslations('projects');
  return (
    <PageSkeleton>
      <PageSkeletonHeader title={t('title')} />
      <ListSkeleton controls="tabs" />
    </PageSkeleton>
  );
}
