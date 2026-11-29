'use client';

import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { TAB_CLASS_NAME, TAB_ROW_CLASS_NAME } from '@trybun/ui/lib/tab-styles';
import { cn } from '@trybun/ui/lib/utils';
import { useState, type ComponentProps } from 'react';
import { ScrollFade } from './scroll-fade.js';

/**
 * Navigation between pages that looks like `Tabs`: a `nav` with a list of links, as `TabNav` of
 * Radix Themes and `UnderlineNav` of Primer. `Tabs` is for panels of one page (`role="tab"`,
 * arrow keys); links to other pages stay links – each a stop of the Tab key, the current one
 * marked with `aria-current` (ARIA 1.2). `aria-label` names the landmark.
 *
 * On a narrow screen the bar scrolls sideways: a fade on a side says that more links are there
 * and the current link is scrolled into view (Rule 9). `className` reaches the `nav`, the
 * scrolling element – e.g. the padding of a bar that runs to the edges of the page.
 */
function TabNav({
  className,
  children,
  ref,
  'aria-label': label,
  ...props
}: ComponentProps<'nav'> & { 'aria-label': string }) {
  const [nav, setNav] = useState<HTMLElement | null>(null);
  return (
    <ScrollFade scroller={nav}>
      <nav
        {...props}
        ref={(element) => {
          setNav(element);
          if (typeof ref === 'function') {
            ref(element);
          } else if (ref) {
            ref.current = element;
          }
        }}
        data-slot="tab-nav"
        aria-label={label}
        className={cn('overflow-x-auto', className)}
      >
        {/* As wide as its links, so the line runs under all of them while the bar scrolls. */}
        <ul data-slot="tab-nav-list" className={cn('flex w-max min-w-full', TAB_ROW_CLASS_NAME)}>
          {children}
        </ul>
      </nav>
    </ScrollFade>
  );
}

/**
 * A link of `TabNav`; `render` gives the link of the router (`render={<Link href="/admin" />}`).
 * `current` marks it: `"page"` on the page itself (`aria-current="page"`), `"section"` on a page
 * inside it (`aria-current="true"`, as the service navigation of GOV.UK does). It is the only
 * way to mark a link, so the mark on the screen and the one for assistive technologies agree.
 */
function TabNavLink({
  className,
  current,
  render,
  ...props
}: Omit<useRender.ComponentProps<'a'>, 'aria-current'> & {
  current?: 'page' | 'section' | undefined;
}) {
  const link = useRender({
    defaultTagName: 'a',
    props: mergeProps<'a'>(
      {
        className: cn(TAB_CLASS_NAME, className),
        'aria-current': current === 'page' ? 'page' : current === 'section' ? 'true' : undefined,
      },
      props,
    ),
    render,
    state: { slot: 'tab-nav-link', active: current !== undefined },
  });
  return <li data-slot="tab-nav-item">{link}</li>;
}

export { TabNav, TabNavLink };
