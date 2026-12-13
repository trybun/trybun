import {
  DetailSkeleton,
  PageSkeleton,
} from '../../../../features/app-shell/components/page-skeleton.js';

/** A ticket of the team loading: the record with the panel of its fields (§18.5). A ticket that does not exist or is invisible answers a page load with `200` and `noindex` (ADR 0022). */
export default function Loading() {
  return (
    <PageSkeleton>
      <DetailSkeleton aside />
    </PageSkeleton>
  );
}
