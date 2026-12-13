import {
  DetailSkeleton,
  PageSkeleton,
} from '../../../../../../features/app-shell/components/page-skeleton.js';

/**
 * A ticket of the portal loading: the back link and its identifier line, its title and the line of
 * its status (§18.5). A ticket that does not exist or is invisible answers a page load with `200`
 * and `noindex`, and a lower-case identifier is redirected in the browser (ADR 0022).
 */
export default function Loading() {
  return (
    <PageSkeleton width="readable">
      <DetailSkeleton reading before={2} after={1} />
    </PageSkeleton>
  );
}
