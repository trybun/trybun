import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DescriptionItem, DescriptionList } from './description-list.js';

describe('DescriptionList', () => {
  it('is a description list whose items group a term with its value', () => {
    const html = renderToStaticMarkup(
      <DescriptionList>
        <DescriptionItem term="Version">0.5.0</DescriptionItem>
        <DescriptionItem term="License" data-testid="license">
          AGPL
        </DescriptionItem>
      </DescriptionList>,
    );

    // Only a `div` may group a `dt` with its `dd` inside a `dl` (HTML Standard).
    expect(html).toMatch(
      /^<dl [^>]*><div [^>]*><dt [^>]*>Version<\/dt><dd [^>]*>0\.5\.0<\/dd><\/div>/,
    );
    expect(html).toMatch(
      /<dt [^>]*>License<\/dt><dd [^>]*data-testid="license"[^>]*>AGPL<\/dd><\/div><\/dl>$/,
    );
    expect(html).not.toContain('role=');
  });

  it('is UI text with a muted term, stacked on phones and side by side from the tablet width', () => {
    const html = renderToStaticMarkup(
      <DescriptionList>
        <DescriptionItem term="Version">0.5.0</DescriptionItem>
      </DescriptionList>,
    );

    expect(html).toMatch(/<dl data-layout="columns" class="[^"]*\btype-body\b/);
    expect(html).toMatch(/<dt class="text-muted-foreground">/);
    expect(html).toContain('md:grid-cols-');
    expect(html).toMatch(/<div class="[^"]*\bflex-col\b[^"]*\bmd:contents\b/);
  });

  it('keeps term and value side by side in a side panel until it is a narrow column', () => {
    const html = renderToStaticMarkup(
      <DescriptionList layout="sidebar">
        <DescriptionItem term="Status">New</DescriptionItem>
      </DescriptionList>,
    );

    expect(html).toMatch(/<dl data-layout="sidebar" class="[^"]*\blg:grid-cols-1\b/);
  });
});
