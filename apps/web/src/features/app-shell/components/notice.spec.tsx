import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Notice } from './notice.js';

describe('Notice', () => {
  it('renders the heading, the explanation as reading text and the action', () => {
    const html = renderToStaticMarkup(
      <Notice title="Page not found" action={<button type="button">Go home</button>}>
        The page does not exist.
      </Notice>,
    );

    expect(html).toMatch(/<h1 data-slot="heading"[^>]*>Page not found<\/h1>/);
    expect(html).toMatch(
      /<p [^>]*class="[^"]*type-body-reading[^"]*">The page does not exist\.<\/p>/,
    );
    expect(html).toContain('<button type="button">Go home</button>');
  });

  it('passes the level, a role and a class to its element, without an empty explanation', () => {
    const html = renderToStaticMarkup(
      <Notice role="alert" title="Invitation expired" headingLevel={2} className="max-w-none" />,
    );

    expect(html).toMatch(/^<div class="[^"]*max-w-none[^"]*" role="alert">/);
    expect(html).not.toContain('max-w-lg');
    expect(html).toMatch(/<h2 [^>]*>Invitation expired<\/h2>/);
    expect(html).not.toContain('<p');
  });
});
