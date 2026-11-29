import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EditedMark } from './edited-mark.js';
import { TimelineEvent } from './timeline-event.js';

const MESSAGES = { comments: { edited: 'edited', showHistory: 'Show the history of changes' } };

function withIntl(node: ReactNode) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={MESSAGES} timeZone="UTC">
      {node}
    </NextIntlClientProvider>,
  );
}

describe('EditedMark', () => {
  it('is muted UI text for a reader without the history', () => {
    const html = withIntl(<EditedMark />);

    expect(html).toMatch(
      /^<span [^>]*class="type-body text-muted-foreground"[^>]*>edited<\/span>$/,
    );
  });

  it('is a button named after the history for a reader who may open it', () => {
    const html = withIntl(<EditedMark onShowHistory={() => undefined} />);

    expect(html).toMatch(/^<button type="button"[^>]*aria-label="Show the history of changes"/);
    expect(html).toContain('>edited</button>');
    expect(html).toContain('min-h-11');
    expect(html).toContain('focus-visible:ring-2');
  });
});

describe('TimelineEvent', () => {
  it('shows what happened as UI text and when below it, muted', () => {
    const html = withIntl(
      <TimelineEvent at="2026-11-28T07:30:00Z">Anna opened the ticket</TimelineEvent>,
    );

    expect(html).toMatch(
      /^<li class="flex flex-col"><span [^>]*class="type-body break-words"[^>]*>Anna opened the ticket<\/span>/,
    );
    expect(html).toMatch(
      /<span [^>]*class="type-body text-muted-foreground"[^>]*><time dateTime="2026-11-28T07:30:00Z">Nov 28, 2026, 7:30\sAM<\/time><\/span><\/li>$/,
    );
  });

  it('shows reading text in the portal and a detail before the time', () => {
    const html = withIntl(
      <TimelineEvent at="2026-11-28T07:30:00Z" reading detail="Marek Manager">
        Status changed to Closed
      </TimelineEvent>,
    );

    expect(html).toMatch(/class="type-body-reading break-words"[^>]*>Status changed to Closed</);
    expect(html).toContain('Marek Manager · <time');
  });
});
