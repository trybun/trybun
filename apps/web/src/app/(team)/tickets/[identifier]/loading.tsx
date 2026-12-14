import {
  DetailSkeleton,
  PageSkeleton,
} from '../../../../features/app-shell/components/page-skeleton.js';

/**
 * A ticket of the team loading: its identifier, title and creation line, and the panel of its
 * fields (§18.5). A ticket that does not exist or is invisible answers a page load with `200` and
 * `noindex`, and a lower-case identifier is redirected in the browser (ADR 0022).
 */
export default function Loading() {
  return (
    <PageSkeleton>
      <DetailSkeleton aside after={1} />
    </PageSkeleton>
  );
}
