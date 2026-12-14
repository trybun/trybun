import { Skeleton } from '@trybun/ui/components/skeleton';
import {
  FormSkeleton,
  PageSkeleton,
  RecordHeaderSkeleton,
  SectionHeadingSkeleton,
} from '../../../../../features/app-shell/components/page-skeleton.js';

/**
 * An organization loading, under the heading of the Administrator panel: the back link, its name,
 * its general form and the first of its sections, at the page's `gap-8` (§18.5). One that does not
 * exist answers a page load with `200` and `noindex` (ADR 0022).
 */
export default function Loading() {
  return (
    <PageSkeleton width="readable" className="gap-8">
      <RecordHeaderSkeleton before={1} headingLevel={2} />
      <FormSkeleton fields={1} editor={false} />
      <div className="flex flex-col gap-4">
        <SectionHeadingSkeleton />
        <Skeleton className="h-32 rounded-container" />
      </div>
    </PageSkeleton>
  );
}
