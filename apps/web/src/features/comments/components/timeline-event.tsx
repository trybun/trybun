import { Text } from '@trybun/ui/components/text';
import { Timestamp } from '@trybun/ui/components/timestamp';
import { loadMoreItem } from '@trybun/ui/lib/load-more-item';
import type { ReactNode } from 'react';

/**
 * An event in the timeline of a ticket (Rule 6): what happened and, below it in muted UI text,
 * when. The text is UI text in the team view and reading text in the portal (`reading`, 16 px).
 * `detail` stands before the time, e.g. the person who changed the status.
 */
export function TimelineEvent({
  at,
  reading = false,
  detail,
  loadMoreId,
  children,
}: {
  /** The moment of the event, an ISO 8601 date and time. */
  at: string;
  reading?: boolean;
  detail?: ReactNode;
  /** The ID of the event in the timeline: its text takes the focus as the first of a new page. */
  loadMoreId?: string;
  children: ReactNode;
}) {
  return (
    <li className="flex flex-col">
      <Text
        render={<span />}
        variant={reading ? 'body-reading' : 'body'}
        className="break-words"
        {...(loadMoreId === undefined ? {} : loadMoreItem(loadMoreId))}
      >
        {children}
      </Text>
      <Text render={<span />} className="text-muted-foreground">
        {detail !== undefined && (
          <>
            {detail}
            {' · '}
          </>
        )}
        <Timestamp value={at} />
      </Text>
    </li>
  );
}
