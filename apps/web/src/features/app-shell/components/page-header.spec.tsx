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

  it('puts a badge beside the heading and makes the description reading text on a reading page', () => {
    const html = renderToStaticMarkup(
      <PageHeader title="Billing" badge={<span>BIL</span>} description="Invoices." reading />,
    );

    expect(html).toMatch(/<h1 [^>]*>Billing<\/h1><span>BIL<\/span>/);
    expect(html).toMatch(/<p [^>]*class="[^"]*type-body-reading[^"]*">Invoices\.<\/p>/);
  });

  it('centres the actions beside a heading alone and renders no action that is false', () => {
    const html = renderToStaticMarkup(<PageHeader title="Projects" actions={false} />);

    expect(html).toContain('md:items-center');
    expect(html).not.toContain('md:items-start');
    expect(html).not.toContain('button');
  });
});
