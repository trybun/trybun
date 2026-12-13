/**
 * The layout of the team's ticket view (§6.1): the record in a readable column and the panel of
 * its fields beside it on a wide screen, below its header on a narrow one. One source for the view
 * and for its skeleton while the route loads (ADR 0022), so the skeleton keeps matching the view
 * (Rule 6). A plain module, not a client one, as the skeleton renders on the server.
 */
export const TEAM_TICKET_VIEW_LAYOUT = {
  /** The article: one column, two from `lg` up. */
  grid: 'flex max-w-3xl flex-col gap-6 lg:grid lg:max-w-none lg:grid-cols-[minmax(0,48rem)_18rem] lg:items-start lg:gap-x-8',
  /** The header: identifier, title and creation line. */
  header: 'flex flex-col gap-2 lg:col-start-1',
  /** The panel of the fields, beside the header and the content. */
  aside: 'lg:col-start-2 lg:row-span-2 lg:row-start-1',
  /** The content under the header: description, attachments, activity. */
  content: 'flex flex-col gap-6 lg:col-start-1',
} as const;
