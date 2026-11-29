import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PageHeader } from './page-header.js';

describe('PageHeader', () => {
  it('renders the heading at level 1 with the description and the actions', () => {
    const html = renderToStaticMarkup(
      <PageHeader
        title="Projects"
        description="Every project you can see."
        actions={<button type="button">New project</button>}
      />,
    );

    expect(html).toMatch(/<h1 data-slot="heading"[^>]*>Projects<\/h1>/);
    expect(html).toMatch(
      /<p [^>]*class="[^"]*text-muted-foreground[^"]*">Every project you can see\.<\/p>/,
    );
    expect(html).toContain('<button type="button">New project</button>');
  });

  it('continues the outline below a layout that has the h1, without an empty description', () => {
    const html = renderToStaticMarkup(<PageHeader headingLevel={2} title="Accounts" />);

    expect(html).toMatch(/<h2 data-slot="heading"[^>]*>Accounts<\/h2>/);
    expect(html).not.toContain('<p');
  });
});
