import { createElement, type ComponentProps, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** The props every link of Next.js was rendered with, in order. */
const rendered = vi.hoisted(() => [] as Record<string, unknown>[]);

// The link of Next.js renders a plain `a` outside an application, which a test could not tell from
// the anchor of the library; this one marks its element and records what it was given.
vi.mock('next/link', () => ({
  default: (props: { href: unknown; children?: ReactNode } & Record<string, unknown>) => {
    rendered.push(props);
    const { href, prefetch, replace, scroll, children, ...anchor } = props;
    void prefetch;
    void replace;
    void scroll;
    return createElement(
      'a',
      { ...anchor, href: typeof href === 'string' ? href : '/object', 'data-next-link': '' },
      children,
    );
  },
}));

const { BackLink } = await import('./back-link.js');
const { ListRow, RowContent, RowList, RowTitle } = await import('./list-row.js');
const { TextLink } = await import('./text-link.js');

type LinkProps = ComponentProps<typeof TextLink>;

/** The classes of the element with the mark of the link of Next.js. */
function classesOfLink(html: string): string[] {
  const match =
    /<a [^>]*class="([^"]*)"[^>]*data-next-link|<a [^>]*data-next-link[^>]*class="([^"]*)"/.exec(
      html,
    );
  return (match?.[1] ?? match?.[2] ?? '').split(' ');
}

beforeEach(() => {
  rendered.length = 0;
});

// The parts are of `@trybun/ui`, where their stories prove the look. These wrappers bind the link
// of Next.js; without it a click would load the whole page, which nothing else would show.
describe('TextLink of the application', () => {
  it('renders the link of Next.js with every prop of the link', () => {
    const onClick = () => {};
    const href: LinkProps['href'] = { pathname: '/help', query: { topic: 'tickets' } };
    const html = renderToStaticMarkup(
      <TextLink
        href={href}
        prefetch={false}
        replace
        scroll={false}
        onClick={onClick}
        id="more"
        target="_blank"
        aria-describedby="hint"
        data-tour="help"
      >
        the help page
      </TextLink>,
    );

    expect(rendered).toHaveLength(1);
    expect(rendered[0]).toMatchObject({
      href,
      prefetch: false,
      replace: true,
      scroll: false,
      id: 'more',
      target: '_blank',
      'aria-describedby': 'hint',
      'data-tour': 'help',
    });
    expect(rendered[0]?.onClick).toBeTypeOf('function');
    expect(html).toMatch(/^<a [^>]*data-next-link/);
    expect(html).toContain('data-slot="text-link"');
    expect(html).toContain('>the help page</a>');
  });

  it('is on its own line by default and inside a sentence when asked, the class of the place last', () => {
    const alone = classesOfLink(
      renderToStaticMarkup(
        <TextLink href="/help" className="mt-2">
          Help
        </TextLink>,
      ),
    );
    const inline = classesOfLink(
      renderToStaticMarkup(
        <TextLink href="/help" inline className="mt-2">
          Help
        </TextLink>,
      ),
    );

    expect(alone).toContain('hover:underline');
    expect(alone).not.toContain('underline');
    expect(inline).toContain('underline');
    expect(inline).not.toContain('hover:underline');
    expect(alone.at(-1)).toBe('mt-2');
    expect(inline.at(-1)).toBe('mt-2');
  });
});

describe('BackLink of the application', () => {
  it('renders the link of Next.js to the parent page, named by its label', () => {
    const html = renderToStaticMarkup(
      <BackLink href="/projects" prefetch={false} className="mb-2">
        Projects
      </BackLink>,
    );

    expect(rendered).toHaveLength(1);
    expect(rendered[0]).toMatchObject({ href: '/projects', prefetch: false });
    expect(html).toMatch(/^<a [^>]*data-next-link/);
    expect(html).toContain('data-slot="back-link"');
    expect(classesOfLink(html).at(-1)).toBe('mb-2');
    expect(html).toMatch(/<svg [^>]*aria-hidden="true"/);
    expect(html).toMatch(/<\/svg>Projects<\/a>$/);
  });
});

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

    expect(rendered).toHaveLength(1);
    expect(rendered[0]).toMatchObject({ href: '/projects/p1' });
    expect(html).toMatch(/^<ul [^>]*role="list"/);
    expect(html).toMatch(/<li [^>]*><a [^>]*data-next-link/);
    // The size and the class of the place reach the card, which is the link.
    expect(html).toMatch(/<a [^>]*data-size="reading"/);
    expect(classesOfLink(html).at(-1)).toBe('border-l-warning');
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

    expect(rendered).toHaveLength(0);
    expect(html).toMatch(/^<li [^>]*class="[^"]*py-1\.5[^"]*border-l-warning"/);
    expect(html).not.toContain('<a');
    expect(html).not.toContain('<svg');
  });
});
