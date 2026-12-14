import {
  FormSkeleton,
  PageSkeleton,
  RecordHeaderSkeleton,
  TabsSkeleton,
} from '../../../../../features/app-shell/components/page-skeleton.js';

/**
 * The settings of a project loading: the back link, its name and the line under it, the tabs and
 * the general form (§18.5). A project that does not exist or is invisible answers a page load with
 * `200` and `noindex` (ADR 0022).
 */
export default function Loading() {
  return (
    <PageSkeleton width="readable">
      <RecordHeaderSkeleton before={1} after={1} />
      <div className="flex flex-col gap-6">
        <TabsSkeleton />
        <FormSkeleton fields={2} editor={false} />
      </div>
    </PageSkeleton>
  );
}
