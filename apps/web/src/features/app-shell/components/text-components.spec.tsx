import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BackLink } from './back-link.js';
import { EmptyText } from '@trybun/ui/components/empty-text';
import { Section } from '@trybun/ui/components/section';
import { StatusText } from '@trybun/ui/components/status-text';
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

describe('EmptyText', () => {
  it('renders UI text in the muted colour', () => {
    const html = renderToStaticMarkup(<EmptyText>No projects yet.</EmptyText>);

    expect(html).toMatch(/^<p [^>]*class="[^"]*type-body[^"]*text-muted-foreground[^"]*">/);
    expect(html).toContain('No projects yet.</p>');
  });
});

describe('StatusText', () => {
  it('is a polite status in muted UI text', () => {
    const html = renderToStaticMarkup(<StatusText>Checking the link…</StatusText>);

    expect(html).toMatch(/^<p [^>]*role="status"/);
    expect(html).toContain('data-variant="body"');
    expect(html).toContain('text-muted-foreground');
    expect(html).toContain('Checking the link…</p>');
  });

  it('is reading text on a page of reading text', () => {
    const html = renderToStaticMarkup(<StatusText reading>Redirecting…</StatusText>);

    expect(html).toContain('data-variant="body-reading"');
  });
});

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

describe('Section', () => {
  it('is a region named by its heading, with the description as muted UI text', () => {
    const html = renderToStaticMarkup(
      <Section id="members-title" title="Members" description="People of the project.">
        <ul />
      </Section>,
    );

    expect(html).toMatch(/^<section aria-labelledby="members-title"/);
    expect(html).toMatch(/<h2 data-slot="heading"[^>]*id="members-title"[^>]*>Members<\/h2>/);
    expect(html).toMatch(/<p [^>]*text-muted-foreground[^>]*>People of the project\.<\/p>/);
    expect(html).toContain('<ul></ul></section>');
  });

  it('continues the outline at level 3 and renders no empty description', () => {
    const html = renderToStaticMarkup(
      <Section id="danger-title" title="Danger zone" headingLevel={3} data-tour="danger">
        <div />
      </Section>,
    );

    expect(html).toContain('data-tour="danger"');
    expect(html).toMatch(/<h3 [^>]*>Danger zone<\/h3>/);
    expect(html).not.toContain('<p');
  });

  it('puts the actions beside the heading and renders none that is false', () => {
    const withAction = renderToStaticMarkup(
      <Section id="members-title" title="Members" actions={<button type="button">Add</button>}>
        <ul />
      </Section>,
    );
    const withoutAction = renderToStaticMarkup(
      <Section id="members-title" title="Members" actions={false}>
        <ul />
      </Section>,
    );

    expect(withAction).toMatch(
      /<div class="[^"]*justify-between[^"]*"><h2 [^>]*>Members<\/h2><button/,
    );
    expect(withoutAction).not.toContain('justify-between');
  });
});
