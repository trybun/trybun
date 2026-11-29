import { Text } from '@trybun/ui/components/text';
import type { ReactNode } from 'react';
import { Timestamp } from '../../app-shell/components/timestamp.js';

/**
 * An event in the timeline of a ticket (Rule 6): what happened and, below it in muted UI text,
 * when. The text is UI text in the team view and reading text in the portal (`reading`, 16 px).
 * `detail` stands before the time, e.g. the person who changed the status.
 */
export function TimelineEvent({
  at,
  reading = false,
  detail,
  children,
}: {
  /** The moment of the event, an ISO 8601 date and time. */
  at: string;
  reading?: boolean;
  detail?: ReactNode;
  children: ReactNode;
}) {
  return (
    <li className="flex flex-col">
      <Text render={<span />} variant={reading ? 'body-reading' : 'body'} className="break-words">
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
