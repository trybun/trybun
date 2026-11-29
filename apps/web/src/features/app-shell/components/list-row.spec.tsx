import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ListRow, RowActions, RowContent, RowDescription, RowList, RowTitle } from './list-row.js';

describe('ListRow', () => {
  it('is a list item whose whole card links to the record, with a hidden chevron', () => {
    const html = renderToStaticMarkup(
      <RowList aria-label="Projects">
        <ListRow href="/projects/1/settings">
          <RowContent>
            <RowTitle>Support</RowTitle>
            <RowDescription>Project manager</RowDescription>
          </RowContent>
        </ListRow>
      </RowList>,
    );

    expect(html).toMatch(/^<ul class="[^"]*flex-col[^"]*" aria-label="Projects"><li><a /);
    expect(html).toContain('href="/projects/1/settings"');
    expect(html).toMatch(/<svg [^>]*aria-hidden="true"/);
    expect(html).toMatch(/<span class="[^"]*type-body-strong[^"]*">Support<\/span>/);
    expect(html).toMatch(/<span class="[^"]*text-muted-foreground[^"]*">Project manager<\/span>/);
    expect(html).toContain('hover:bg-accent');
  });

  it('holds the content and its actions without a link, stacked on phones', () => {
    const html = renderToStaticMarkup(
      <ListRow>
        <RowContent>
          <RowTitle>Anna Nowak</RowTitle>
        </RowContent>
        <RowActions>
          <button type="button">Remove</button>
        </RowActions>
      </ListRow>,
    );

    expect(html).toMatch(/^<li class="[^"]*flex-col[^"]*md:flex-row[^"]*">/);
    expect(html).not.toContain('<a ');
    expect(html).toContain('<button type="button">Remove</button></div></li>');
  });

  it('keeps a compact row on one line on every width', () => {
    const html = renderToStaticMarkup(
      <ListRow compact>
        <span>example.com</span>
      </ListRow>,
    );

    expect(html).toContain('py-1.5');
    expect(html).not.toContain('flex-col');
  });

  it('gives a row of the portal a 16 px title', () => {
    const html = renderToStaticMarkup(
      <ListRow href="/portal/projects/1" size="reading">
        <RowContent>
          <RowTitle>Support</RowTitle>
        </RowContent>
      </ListRow>,
    );

    expect(html).toMatch(/<span class="[^"]*type-body-reading[^"]*">Support<\/span>/);
    expect(html).toContain('min-h-20');
  });
});
