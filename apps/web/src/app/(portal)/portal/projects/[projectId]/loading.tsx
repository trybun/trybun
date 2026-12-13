import {
  ListSkeleton,
  PageSkeleton,
  PageSkeletonHeader,
} from '../../../../../features/app-shell/components/page-skeleton.js';

/** The home of a project in the portal loading: its name and its tickets (§18.5). A project that does not exist or is invisible answers a page load with `200` and `noindex` (ADR 0022). */
export default function Loading() {
  return (
    <PageSkeleton width="readable">
      <PageSkeletonHeader />
      <ListSkeleton reading rows={3} />
    </PageSkeleton>
  );
}
