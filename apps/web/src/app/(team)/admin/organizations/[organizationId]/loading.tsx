import {
  DetailSkeleton,
  PageSkeleton,
} from '../../../../../features/app-shell/components/page-skeleton.js';

/** An organization loading, under the heading of the Administrator panel (§18.5). One that does not exist answers a page load with `200` and `noindex` (ADR 0022). */
export default function Loading() {
  return (
    <PageSkeleton>
      <DetailSkeleton headingLevel={2} />
    </PageSkeleton>
  );
}
