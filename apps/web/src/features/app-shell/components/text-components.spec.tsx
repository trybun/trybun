import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BackLink } from './back-link.js';
import { TextLink } from './text-link.js';
import { Timestamp } from './timestamp.js';

const NOW = new Date('2026-11-29T10:00:00Z');

function withIntl(node: ReactNode) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={{}} timeZone="UTC" now={NOW}>
      {node}
    </NextIntlClientProvider>,
  );
}

describe('BackLink', () => {
  it('links to the parent page by its name, with a hidden chevron', () => {
    const html = renderToStaticMarkup(<BackLink href="/projects">Projects</BackLink>);

    expect(html).toMatch(/^<a [^>]*href="\/projects"/);
    expect(html).toMatch(/<svg [^>]*aria-hidden="true"/);
    expect(html).toMatch(/<\/svg>Projects<\/a>$/);
    expect(html).toContain('min-h-11');
    expect(html).toContain('focus-visible:ring-2');
    expect(html).toContain('rounded-inner');
  });
});

describe('TextLink', () => {
  it('stands on its own line as UI text, underlined on hover', () => {
    const html = renderToStaticMarkup(<TextLink href="/help">How to</TextLink>);

    expect(html).toContain('type-body-strong');
    expect(html).toContain('hover:underline');
    expect(html).toContain('min-h-11');
    expect(html).toContain('focus-visible:ring-2');
    expect(html).toContain('rounded-inner');
  });

  it('is always underlined inside a sentence and keeps the size around it', () => {
    const html = renderToStaticMarkup(
      <TextLink href="/portal/tickets/SUP-1" inline>
        SUP-1
      </TextLink>,
    );

    expect(html).toMatch(/class="[^"]*\bunderline\b/);
    expect(html).not.toContain('hover:underline');
    expect(html).not.toContain('type-body');
  });
});

describe('Timestamp', () => {
  it('shows the date and the time with the machine-readable value', () => {
    const html = withIntl(
      <Timestamp value="2026-11-28T07:30:00Z" className="text-muted-foreground" />,
    );

    expect(html).toBe(
      '<time dateTime="2026-11-28T07:30:00Z" class="text-muted-foreground">Nov 28, 2026, 7:30 AM</time>',
    );
  });

  it('shows the distance from now with the date and the time as its title', () => {
    const html = withIntl(<Timestamp value="2026-11-29T08:00:00Z" relative />);

    expect(html).toBe(
      '<time dateTime="2026-11-29T08:00:00Z" title="Nov 29, 2026, 8:00 AM">2 hours ago</time>',
    );
  });

  it('keeps the text of a rich message that already says it', () => {
    const html = withIntl(
      <Timestamp value="2026-11-29T08:00:00Z" relative>
        earlier today
      </Timestamp>,
    );

    expect(html).toContain('>earlier today</time>');
    expect(html).not.toContain('2 hours ago');
  });
});
