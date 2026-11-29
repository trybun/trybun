import { useFormatter, useNow } from 'next-intl';
import type { ComponentProps, ReactNode } from 'react';

const ABSOLUTE = { dateStyle: 'medium', timeStyle: 'short' } as const;

/**
 * A moment shown to a person (Rule 6): a `time` element with the machine-readable value and the
 * date and time in the person's language and time zone.
 *
 * - By default it shows the date and the time ("29 Nov 2026, 07:30").
 * - `relative` shows the distance from now ("2 hours ago") and the date and time as its title, as
 *   Primer's `RelativeTime`; the text depends on the clock, so a hydration mismatch is expected.
 *   `children` replaces the text, e.g. the chunk of a rich message that already says it.
 *
 * It has no look of its own: it takes the style of the text around it or `className`.
 */
export function Timestamp({
  value,
  relative = false,
  children,
  ...props
}: {
  /** An ISO 8601 date and time, as the API returns it. */
  value: string;
  relative?: boolean;
  children?: ReactNode;
} & Omit<ComponentProps<'time'>, 'dateTime' | 'children'>) {
  const format = useFormatter();
  const now = useNow();
  const date = new Date(value);
  if (!relative) {
    return (
      <time dateTime={value} {...props}>
        {children ?? format.dateTime(date, ABSOLUTE)}
      </time>
    );
  }
  return (
    <time
      dateTime={value}
      title={format.dateTime(date, ABSOLUTE)}
      suppressHydrationWarning
      {...props}
    >
      {children ?? format.relativeTime(date, now)}
    </time>
  );
}
