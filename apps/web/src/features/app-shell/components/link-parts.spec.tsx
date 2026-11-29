import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BackLink } from './back-link.js';
import { ListRow, RowContent, RowList, RowTitle } from './list-row.js';
import { TextLink } from './text-link.js';

// The parts are of `@trybun/ui`, where their stories prove the look; these wrappers bind the link
// of Next.js, so here only that binding is proved.
describe('ListRow of the application', () => {
  it('makes the card the link of Next.js to the record when it has an address', () => {
    const html = renderToStaticMarkup(
      <RowList>
        <ListRow href="/projects/p1" size="reading" className="border-l-warning">
          <RowContent>
            <RowTitle>Customer portal</RowTitle>
          </RowContent>
        </ListRow>
      </RowList>,
    );

    expect(html).toMatch(/^<ul [^>]*role="list"/);
    expect(html).toMatch(/<li [^>]*><a [^>]*href="\/projects\/p1"/);
    // The classes of the place and the size reach the card, which is the link.
    expect(html).toMatch(/<a [^>]*class="[^"]*border-l-warning[^"]*"/);
    expect(html).toMatch(/<a [^>]*data-size="reading"/);
    expect(html).toMatch(/<svg [^>]*aria-hidden="true"/);
  });

  it('is a plain list item without an address, compact when asked', () => {
    const html = renderToStaticMarkup(
      <ListRow compact className="border-l-warning">
        <RowContent>
          <RowTitle>acme.com</RowTitle>
        </RowContent>
      </ListRow>,
    );

    expect(html).toMatch(/^<li [^>]*class="[^"]*border-l-warning[^"]*"/);
    expect(html).not.toContain('<a');
    expect(html).not.toContain('<svg');
    expect(html).toContain('min-h-11');
  });
});

describe('TextLink of the application', () => {
  it('is the link of Next.js with the look of the library and the props of the link', () => {
    const html = renderToStaticMarkup(
      <TextLink
        href="/help/tickets"
        inline
        className="mt-2"
        aria-describedby="hint"
        prefetch={false}
      >
        the help page
      </TextLink>,
    );

    expect(html).toMatch(/^<a [^>]*href="\/help\/tickets"/);
    expect(html).toContain('data-slot="text-link"');
    expect(html).toContain('aria-describedby="hint"');
    expect(html).toMatch(/class="[^"]*\bunderline\b[^"]*\bmt-2\b/);
    expect(html).toContain('>the help page</a>');
  });

  it('renders an external address as a plain link', () => {
    const html = renderToStaticMarkup(
      <TextLink href="https://example.com/licence" target="_blank" rel="noreferrer">
        Licence
      </TextLink>,
    );

    expect(html).toMatch(/^<a [^>]*href="https:\/\/example\.com\/licence"/);
    expect(html).toContain('target="_blank"');
  });
});

describe('BackLink of the application', () => {
  it('is the link of Next.js to the parent page, named by its label', () => {
    const html = renderToStaticMarkup(<BackLink href="/projects">Projects</BackLink>);

    expect(html).toMatch(/^<a [^>]*href="\/projects"/);
    expect(html).toContain('data-slot="back-link"');
    expect(html).toMatch(/<svg [^>]*aria-hidden="true"/);
    expect(html).toMatch(/<\/svg>Projects<\/a>$/);
  });
});
