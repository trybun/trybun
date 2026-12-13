import {
  DetailSkeleton,
  PageSkeleton,
} from '../../../../../features/app-shell/components/page-skeleton.js';

/** The settings of a project loading (§18.5). A project that does not exist or is invisible answers a page load with `200` and `noindex` (ADR 0022). */
export default function Loading() {
  return (
    <PageSkeleton width="readable">
      <DetailSkeleton />
    </PageSkeleton>
  );
}
