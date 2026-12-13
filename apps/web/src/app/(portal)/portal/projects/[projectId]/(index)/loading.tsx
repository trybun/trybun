import {
  ListSkeleton,
  PageSkeleton,
  RecordHeaderSkeleton,
  SectionHeadingSkeleton,
} from '../../../../../../features/app-shell/components/page-skeleton.js';

/**
 * The home of a project in the portal loading: its name, then the section of its tickets – its
 * heading and rows (§18.5). A project that does not exist or is invisible answers a page load with
 * `200` and `noindex` (ADR 0022).
 */
export default function Loading() {
  return (
    <PageSkeleton width="readable">
      <RecordHeaderSkeleton />
      <div className="flex flex-col gap-3">
        <SectionHeadingSkeleton />
        <ListSkeleton reading rows={3} />
      </div>
    </PageSkeleton>
  );
}
