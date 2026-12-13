import {
  ListSkeleton,
  PageSkeleton,
  PageSkeletonHeader,
} from '../../../../features/app-shell/components/page-skeleton.js';

/** My tickets of the portal loading: its heading – which may name a project – and rows (§18.5). */
export default function Loading() {
  return (
    <PageSkeleton width="readable">
      <PageSkeletonHeader />
      <ListSkeleton reading rows={4} />
    </PageSkeleton>
  );
}
