import { getTranslations } from 'next-intl/server';
import {
  ListSkeleton,
  PageSkeleton,
  PageSkeletonHeader,
} from '../../../../features/app-shell/components/page-skeleton.js';

/** The Tickets page loading: its heading, its views, the bar of its filters and rows (§18.5). */
export default async function Loading() {
  const t = await getTranslations('tickets.list');
  return (
    <PageSkeleton className="gap-4">
      <PageSkeletonHeader title={t('title')} />
      <ListSkeleton controls="views" rows={8} />
    </PageSkeleton>
  );
}
