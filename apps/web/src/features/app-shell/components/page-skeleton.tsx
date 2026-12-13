import { PageHeader } from '@trybun/ui/components/page-header';
import { Skeleton, SkeletonGroup, SkeletonText } from '@trybun/ui/components/skeleton';
import { cn } from '@trybun/ui/lib/utils';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

/**
 * The skeletons of a page while its route loads (§18.5, #719 step 3d decisions 7680735265): the
 * `loading.tsx` of a page that reads data on the server composes them in the shape of that page –
 * a header, then a list, a record or a form –, so the shell stays and the content keeps its place.
 * They show after about 1 s, as one `SkeletonGroup` whose visually hidden label says the page is
 * loading; the shapes are decorative and actions get none (Carbon), as they depend on the
 * permissions the page has not read yet. Widths are fixed, as the server renders them.
 */
export function PageSkeleton({
  width = 'full',
  className,
  children,
}: {
  /** The width of the page (§2.9): `full` for a list, `readable` (48 rem) for reading pages. */
  width?: 'full' | 'readable';
  className?: string;
  children: ReactNode;
}) {
  const t = useTranslations('appShell');
  return (
    <SkeletonGroup
      label={t('loadingPage')}
      className={cn('flex flex-col gap-6', width === 'readable' && 'max-w-3xl', className)}
    >
      {children}
    </SkeletonGroup>
  );
}

/**
 * The header of the page: the page's own `PageHeader` when its title is a fixed text, which a
 * screen reader can then read at once, or a line in the style of that heading when the title is
 * the name of a record. `headingLevel` continues the outline as the page does: `2` under the `h1`
 * of the Administrator panel.
 */
export function PageSkeletonHeader({
  title,
  description,
  headingLevel = 1,
}: {
  title?: ReactNode;
  /** The page's fixed description under its title, which takes its place too. */
  description?: ReactNode;
  headingLevel?: 1 | 2;
}) {
  if (title !== undefined) {
    return <PageHeader title={title} description={description} headingLevel={headingLevel} />;
  }
  return (
    <SkeletonText
      variant={headingLevel === 1 ? 'title-page' : 'title-section'}
      className="w-2/3 md:w-1/3"
    />
  );
}

/**
 * A list: optionally the bar of its tabs or filters, then its rows at the height of a `ListRow`
 * (`reading` for the portal).
 */
export function ListSkeleton({
  rows = 6,
  reading = false,
  controls = false,
}: {
  rows?: number;
  reading?: boolean;
  /** Whether the list has a bar of tabs or filters above its rows. */
  controls?: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      {controls && (
        <div className="flex gap-2">
          <Skeleton className="h-control w-24 rounded-control" />
          <Skeleton className="h-control w-24 rounded-control" />
          <Skeleton className="h-control w-32 rounded-control" />
        </div>
      )}
      <div className="flex flex-col gap-2">
        {Array.from({ length: rows }, (_, index) => (
          <Skeleton key={index} className={cn('rounded-container', reading ? 'h-20' : 'h-11')} />
        ))}
      </div>
    </div>
  );
}

/**
 * A record: the line above its title (an identifier, a back link), its title as a line in the
 * style of the page heading, its text and a section; `aside` adds the panel of its fields, beside
 * the content on a wide screen, as the team's ticket view has it.
 */
export function DetailSkeleton({
  aside = false,
  reading = false,
  headingLevel = 1,
}: {
  aside?: boolean;
  reading?: boolean;
  headingLevel?: 1 | 2;
}) {
  return (
    <div
      className={cn(
        'flex max-w-3xl flex-col gap-6',
        aside &&
          'lg:grid lg:max-w-none lg:grid-cols-[minmax(0,48rem)_18rem] lg:items-start lg:gap-x-8',
      )}
    >
      <div className="flex flex-col gap-2 lg:col-start-1">
        <SkeletonText variant="body" className="w-32" />
        <SkeletonText
          variant={headingLevel === 1 ? 'title-page' : 'title-section'}
          className="w-3/4"
        />
      </div>
      {aside && (
        <Skeleton className="h-64 rounded-container lg:col-start-2 lg:row-span-2 lg:row-start-1" />
      )}
      <div className="flex flex-col gap-6 lg:col-start-1">
        <SkeletonText variant={reading ? 'body-reading' : 'body'} lines={4} />
        <Skeleton className="h-32 rounded-container" />
      </div>
    </div>
  );
}

/** A form: its fields, each a label and a control, then the larger box of a text editor. */
export function FormSkeleton({ fields = 3, editor = true }: { fields?: number; editor?: boolean }) {
  return (
    <div className="flex flex-col gap-6">
      {Array.from({ length: fields }, (_, index) => (
        <div key={index} className="flex flex-col gap-2">
          <SkeletonText variant="body" className="w-24" />
          <Skeleton className="h-control rounded-control" />
        </div>
      ))}
      {editor && (
        <div className="flex flex-col gap-2">
          <SkeletonText variant="body" className="w-24" />
          <Skeleton className="h-48 rounded-control" />
        </div>
      )}
    </div>
  );
}
