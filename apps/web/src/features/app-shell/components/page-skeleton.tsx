import { Heading } from '@trybun/ui/components/heading';
import { PageHeader } from '@trybun/ui/components/page-header';
import { Skeleton, SkeletonGroup, SkeletonText } from '@trybun/ui/components/skeleton';
import { cn } from '@trybun/ui/lib/utils';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { TEAM_TICKET_VIEW_LAYOUT } from '../../tickets/ticket-view-layout.js';

/**
 * The skeletons of a page while its route loads (§18.5, #719 step 3d decisions 7680735265): the
 * `loading.tsx` of a page that reads data on the server composes them in the shape of that page –
 * a header, then a list, a record or a form –, with the gaps of the page, so the shell stays and
 * the content keeps its place. They show after about 1 s, as one `SkeletonGroup` whose visually
 * hidden label says the page is loading; the shapes are decorative and actions get none (Carbon),
 * as they depend on the permissions the page has not read yet. Widths are fixed, as the server
 * renders them.
 */
export function PageSkeleton({
  width = 'full',
  className,
  children,
}: {
  /** The width of the page (§2.9): `full` for a list, `readable` (48 rem) for reading pages. */
  width?: 'full' | 'readable';
  /** The gap of the page, when it is not `gap-6`. */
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

/** The style of the line that stands in for a heading of this level. */
function titleVariant(headingLevel: 1 | 2) {
  return headingLevel === 1 ? 'title-page' : 'title-section';
}

/**
 * The header of the page with a fixed title: the page's own heading, which a screen reader can
 * read at once, under the `h1` of the Administrator panel at level `2`.
 *
 * - `description`: the page's fixed description under its title;
 * - `pendingDescription`: a line in place of a description the page reads (the progress of
 *   Getting started), as the header of a `Section` holds it;
 * - `actionReserved`: an invisible space of the height of a control where the page's action
 *   appears – beside the title on a wide screen, under it on a phone – for a page whose action
 *   every person who can open it gets, so the content below does not move when it comes. A
 *   space, not a shape: the action itself gets none.
 */
export function PageSkeletonHeader({
  title,
  description,
  pendingDescription = false,
  actionReserved = false,
  headingLevel = 1,
}: {
  title: ReactNode;
  description?: ReactNode;
  pendingDescription?: boolean;
  actionReserved?: boolean;
  headingLevel?: 1 | 2;
}) {
  if (pendingDescription) {
    return (
      <div className="flex flex-col gap-1">
        <Heading level={headingLevel}>{title}</Heading>
        <SkeletonText className="w-40" />
      </div>
    );
  }
  return (
    <PageHeader
      title={title}
      description={description}
      headingLevel={headingLevel}
      actions={
        actionReserved ? <div data-slot="action-space" aria-hidden className="h-control" /> : null
      }
    />
  );
}

/**
 * The header of a record, whose title is its name: the lines above the title (a back link, an
 * identifier), the title as a line in the style of its heading, and the lines under it (a status,
 * the creation, a fixed description).
 */
export function RecordHeaderSkeleton({
  before = 0,
  after = 0,
  headingLevel = 1,
  className,
}: {
  before?: number;
  after?: number;
  headingLevel?: 1 | 2;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {Array.from({ length: before }, (_, index) => (
        <SkeletonText key={`before-${index}`} className={index === 0 ? 'w-32' : 'w-48'} />
      ))}
      <SkeletonText variant={titleVariant(headingLevel)} className="w-3/4 md:w-1/2" />
      {Array.from({ length: after }, (_, index) => (
        <SkeletonText key={`after-${index}`} className="w-56" />
      ))}
    </div>
  );
}

/** The heading of a section whose title is not read at once (under a record's line): a line. */
export function SectionHeadingSkeleton({ headingLevel = 2 }: { headingLevel?: 1 | 2 }) {
  return <SkeletonText variant={titleVariant(headingLevel)} className="w-48" />;
}

/** A row of tabs (`Tabs`, `TabNav`): the labels on the line under the row. */
export function TabsSkeleton({ tabs = 3 }: { tabs?: number }) {
  return (
    <div className="flex h-control items-center gap-6 border-b border-border px-3">
      {Array.from({ length: tabs }, (_, index) => (
        <SkeletonText key={index} className="w-16" />
      ))}
    </div>
  );
}

/** A field: its label and its control. */
function FieldSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <SkeletonText className="w-24" />
      <Skeleton className="h-control rounded-control" />
    </div>
  );
}

/**
 * A list and what stands above its rows:
 *
 * - `tabs`: the Active / Archived tabs, with the `gap-2` of `Tabs` and the `pt-4` of their content
 *   above the rows;
 * - `filters`: the search and the filters of a list, as fields, side by side from `md` up;
 * - `views`: the views of the ticket list (tabs from `md` up, a select on a phone) and the bar of
 *   its filters.
 *
 * Its rows are those of a `ListRow` (`reading` for the portal), or `card`s (Getting started).
 */
export function ListSkeleton({
  rows = 6,
  reading = false,
  controls,
  row = 'row',
}: {
  rows?: number;
  reading?: boolean;
  controls?: 'tabs' | 'filters' | 'views';
  row?: 'row' | 'card';
}) {
  const list = (
    <div className={cn('flex flex-col', row === 'card' ? 'gap-3' : 'gap-2')}>
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton
          key={index}
          className={cn('rounded-container', row === 'card' ? 'h-28' : reading ? 'h-20' : 'h-11')}
        />
      ))}
    </div>
  );
  if (controls === 'tabs') {
    return (
      <div className="flex flex-col gap-6">
        <TabsSkeleton tabs={2} />
        {list}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {controls === 'filters' && (
        <div className="flex flex-col gap-3 md:flex-row">
          <FieldSkeleton className="md:flex-1" />
          <FieldSkeleton className="md:w-44" />
          <FieldSkeleton className="md:w-44" />
        </div>
      )}
      {controls === 'views' && (
        <>
          <Skeleton className="h-control rounded-control md:hidden" />
          <div className="hidden md:block">
            <TabsSkeleton tabs={4} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-control w-28 rounded-control" />
            <Skeleton className="h-control w-28 rounded-control" />
          </div>
        </>
      )}
      {list}
    </div>
  );
}

/**
 * A record: its header (`RecordHeaderSkeleton`, with `before` and `after` lines around its
 * title), its text and a section; `aside` adds the panel of its fields, beside the content on a
 * wide screen, in the layout of the team's ticket view (`TEAM_TICKET_VIEW_LAYOUT`).
 */
export function DetailSkeleton({
  aside = false,
  reading = false,
  headingLevel = 1,
  before = 1,
  after = 0,
}: {
  aside?: boolean;
  reading?: boolean;
  headingLevel?: 1 | 2;
  before?: number;
  after?: number;
}) {
  const content = (
    <>
      <SkeletonText variant={reading ? 'body-reading' : 'body'} lines={4} />
      <Skeleton className="h-32 rounded-container" />
    </>
  );
  if (aside) {
    return (
      <div className={TEAM_TICKET_VIEW_LAYOUT.grid}>
        <RecordHeaderSkeleton
          before={before}
          after={after}
          headingLevel={headingLevel}
          className={TEAM_TICKET_VIEW_LAYOUT.header}
        />
        <div className={TEAM_TICKET_VIEW_LAYOUT.aside}>
          <Skeleton className="h-64 rounded-container" />
        </div>
        <div className={TEAM_TICKET_VIEW_LAYOUT.content}>{content}</div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <RecordHeaderSkeleton before={before} after={after} headingLevel={headingLevel} />
      {content}
    </div>
  );
}

/**
 * A form: `fields` fields, each a label and a control, then the larger box of a text editor
 * (`editor`), then `fieldsAfter` more fields.
 */
export function FormSkeleton({
  fields = 3,
  editor = true,
  fieldsAfter = 0,
}: {
  fields?: number;
  editor?: boolean;
  fieldsAfter?: number;
}) {
  return (
    <div className="flex flex-col gap-6">
      {Array.from({ length: fields }, (_, index) => (
        <FieldSkeleton key={`field-${index}`} />
      ))}
      {editor && (
        <div className="flex flex-col gap-2">
          <SkeletonText className="w-24" />
          <Skeleton className="h-48 rounded-control" />
        </div>
      )}
      {Array.from({ length: fieldsAfter }, (_, index) => (
        <FieldSkeleton key={`after-${index}`} />
      ))}
    </div>
  );
}
