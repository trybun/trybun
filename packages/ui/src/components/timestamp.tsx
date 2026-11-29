import { useFormatter, useNow } from 'next-intl';
import type { ComponentProps, ReactNode } from 'react';

/** The date and time of a moment, also for one inside a translated sentence (`format.dateTime`). */
const DATE_TIME = { dateStyle: 'medium', timeStyle: 'short' } as const;
/** The day alone, for a moment whose time does not matter (a join date, an expiry). */
const DATE = { dateStyle: 'medium' } as const;

/**
 * A moment shown to a person: a `time` element with the machine-readable value and the
 * date and time in the person's language and time zone.
 *
 * - By default it shows the date and the time ("29 Nov 2026, 07:30").
 * - `relative` shows the distance from now ("2 hours ago") and the date and time as its title, as
 *   Primer's `RelativeTime`; the text depends on the clock, so a hydration mismatch is expected.
 *   `children` replaces the text, e.g. the chunk of a rich message that already says it.
 *
 * It has no look of its own: it takes the style of the text around it or `className`.
 */
function Timestamp({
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
        {children ?? format.dateTime(date, DATE_TIME)}
      </time>
    );
  }
  return (
    <time
      dateTime={value}
      title={format.dateTime(date, DATE_TIME)}
      suppressHydrationWarning
      {...props}
    >
      {children ?? format.relativeTime(date, now)}
    </time>
  );
}

export { Timestamp, DATE_TIME, DATE };
