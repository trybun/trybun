import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BackLink } from './back-link.js';
import { TextLink } from './text-link.js';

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
