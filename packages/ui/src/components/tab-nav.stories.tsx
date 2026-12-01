import type { Meta, StoryObj } from '@storybook/react-vite';
import { useRef } from 'react';
import { expect, waitFor } from 'storybook/test';
import { backgroundBehind } from '../../.storybook/colours.js';
import { IS_FORCED_COLOURS } from '../../.storybook/forced-colours.js';
import { viewport } from '../../.storybook/viewports.js';
import { TabNav, TabNavLink } from './tab-nav.js';
import { Tabs, TabsList, TabsTrigger } from './tabs.js';

const SECTIONS = ['Getting started', 'Accounts', 'Organizations', 'Projects', 'About'];

function Sections({
  current = 'Accounts',
  nested = false,
}: {
  current?: string;
  nested?: boolean;
}) {
  return (
    <TabNav aria-label="Sections">
      {SECTIONS.map((section) => (
        <TabNavLink
          key={section}
          href={`#${section}`}
          current={section !== current ? undefined : nested ? 'section' : 'page'}
        >
          {section}
        </TabNavLink>
      ))}
    </TabNav>
  );
}

const meta = {
  title: 'Components/TabNav',
  component: TabNav,
  args: { 'aria-label': 'Sections' },
  render: () => <Sections />,
} satisfies Meta<typeof TabNav>;

export default meta;

type Story = StoryObj<typeof meta>;

const TRANSPARENT = 'rgba(0, 0, 0, 0)';

/**
 * The properties that make the look of a tab. Forced colours replace the colours – a link and a
 * button get different ones –, so there the look is compared without them.
 */
function lookOf(element: Element) {
  const style = getComputedStyle(element);
  const colourOf = (colour: string) => (IS_FORCED_COLOURS ? 'forced' : colour);
  return {
    height: style.height,
    paddingInline: `${style.paddingLeft} ${style.paddingRight}`,
    paddingBottom: style.paddingBottom,
    font: `${style.fontSize}/${style.lineHeight} ${style.fontWeight}`,
    color: colourOf(style.color),
    borderBottom: `${style.borderBottomStyle} ${style.borderBottomWidth} ${colourOf(style.borderBottomColor)}`,
    marginBottom: style.marginBottom,
    gap: style.columnGap,
    transition: style.transitionProperty,
    outline: `${style.outlineStyle} ${style.outlineWidth}`,
  };
}

/**
 * The mark of the current item against an item that is not the current one (§13.4).
 *
 * Outside forced colours: a line of 2 px in a colour that can be seen, and the colour of the
 * text. The other item keeps the place of the line with a transparent border of the same width:
 * the focus ring, which is inside the item, ends above it and never looks like the line.
 *
 * In forced colours, which draw a transparent border and give every item one colour: the other
 * item has a border of no width, and padding in its place; the line of the current item is 4 px.
 * Border and padding are 4 px together on both, so the text of the current item does not move.
 */
async function expectMark(current: Element, other: Element) {
  const [mark, rest] = [getComputedStyle(current), getComputedStyle(other)];
  await expect(mark.borderBottomStyle).toBe('solid');
  if (IS_FORCED_COLOURS) {
    await expect(mark.borderBottomWidth).toBe('4px');
    await expect(mark.paddingBottom).toBe('0px');
    await expect(rest.borderBottomWidth).toBe('0px');
    await expect(rest.paddingBottom).toBe('4px');
  } else {
    await expect(mark.borderBottomWidth).toBe('2px');
    await expect(mark.borderBottomColor).not.toBe(TRANSPARENT);
    await expect(mark.borderBottomColor).not.toBe(backgroundBehind(current));
    await expect(rest.borderBottomWidth).toBe('2px');
    await expect(rest.borderBottomColor).toBe(TRANSPARENT);
    await expect(mark.paddingBottom).toBe('0px');
    await expect(rest.paddingBottom).toBe('0px');
    await expect(mark.color).not.toBe(rest.color);
  }
  // The labels of both stand at the same height.
  const top = (element: Element) => {
    const label = document.createRange();
    label.selectNodeContents(element);
    return label.getBoundingClientRect().top - element.getBoundingClientRect().top;
  };
  await expect(top(current)).toBe(top(other));
}

// Navigation: a landmark with a list of links, each a stop of the Tab key; no tab roles.
export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const nav = canvas.getByRole('navigation', { name: 'Sections' });
    await expect(nav.querySelectorAll('ul > li > a')).toHaveLength(SECTIONS.length);
    await expect(canvas.queryByRole('tablist')).toBeNull();
    await expect(canvas.queryByRole('tab')).toBeNull();

    const current = canvas.getByRole('link', { name: 'Accounts' });
    await expect(current).toHaveAttribute('aria-current', 'page');
    const other = canvas.getByRole('link', { name: 'About' });
    await expect(other).not.toHaveAttribute('aria-current');
    await expectMark(current, other);

    // The component marks the current link for the style from the same input as `aria-current`.
    await expect(current).toHaveAttribute('data-active');
    await expect(other).not.toHaveAttribute('data-active');
    await expect(current).toHaveAttribute('data-slot', 'tab-nav-link');
    // The text of a link can be selected, as that of any link.
    await expect(getComputedStyle(current).userSelect).not.toBe('none');

    // Every link is a stop of the Tab key, in order; the arrow keys do not move the focus.
    for (const section of SECTIONS) {
      await userEvent.tab();
      await expect(canvas.getByRole('link', { name: section })).toHaveFocus();
    }
    await userEvent.keyboard('{ArrowLeft}');
    await expect(other).toHaveFocus();
    // The focus ring is inside the link, where the scrolling bar cannot cut it off. Forced
    // colours remove it; the check after the story looks at the outline that stands in for it.
    if (!IS_FORCED_COLOURS) {
      await expect(getComputedStyle(other).boxShadow).toContain('inset');
      // The focus gives a link no line: the ring ends above the place of the line, which stays
      // transparent, so a focused link does not look like the current one.
      // Read after two frames: a colour that changed would be on its way by then.
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      await expect(getComputedStyle(other).borderBottomWidth).toBe('2px');
      await expect(getComputedStyle(other).borderBottomColor).toBe(TRANSPARENT);
    }
  },
};

// On a page inside a section the link of the section is the current item of the set.
export const NestedPage: Story = {
  render: () => <Sections current="Organizations" nested />,
  play: async ({ canvas }) => {
    const section = canvas.getByRole('link', { name: 'Organizations' });
    await expect(section).toHaveAttribute('aria-current', 'true');
    // It carries the mark of the current item: the line and the colour of text.
    await expect(section).toHaveAttribute('data-active');
    await expectMark(section, canvas.getByRole('link', { name: 'About' }));
  },
};

// One look with `Tabs`: the same sizes, text and marks, for the current and the other items.
export const SameLookAsTabs: Story = {
  render: () => (
    <div className="flex flex-col gap-6">
      <Sections />
      <Tabs defaultValue="Accounts">
        <TabsList aria-label="Sections as tabs">
          {SECTIONS.map((section) => (
            <TabsTrigger key={section} value={section}>
              {section}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  ),
  play: async ({ canvas }) => {
    for (const name of ['Accounts', 'About']) {
      await expect(lookOf(canvas.getByRole('link', { name }))).toEqual(
        lookOf(canvas.getByRole('tab', { name })),
      );
    }
    // The line under the row is the same too.
    const list = canvas.getByRole('navigation').querySelector('ul')!;
    const tablist = canvas.getByRole('tablist');
    await expect(getComputedStyle(list).borderBottom).toBe(getComputedStyle(tablist).borderBottom);
  },
};

// The link of a router through `render`, a `ref` and classes of the place: the bar still knows
// its scrolling element, so the fades and the scrolling to the current link keep working.
export const Composed: Story = {
  globals: viewport('phone'),
  render: () => {
    function Bar() {
      const ref = useRef<HTMLElement>(null);
      return (
        <TabNav aria-label="Sections" ref={ref} className="px-4" data-testid="bar">
          {SECTIONS.map((section) => (
            <TabNavLink
              key={section}
              render={<a href={`#${section}`} data-router-link="" />}
              current={section === 'About' ? 'page' : undefined}
            >
              {section}
            </TabNavLink>
          ))}
        </TabNav>
      );
    }
    return <Bar />;
  },
  play: async ({ canvas, canvasElement }) => {
    const nav = canvas.getByRole('navigation', { name: 'Sections' });
    await expect(nav).toHaveAttribute('data-testid', 'bar');
    await expect(getComputedStyle(nav).paddingLeft).toBe('16px');
    const current = canvas.getByRole('link', { name: 'About' });
    await expect(current).toHaveAttribute('data-router-link');
    await expect(current).toHaveAttribute('href', '#About');
    await expect(current).toHaveAttribute('aria-current', 'page');
    await waitFor(() =>
      expect(canvasElement.querySelector('[data-slot="overflow-start"]')).not.toBeNull(),
    );
    await expect(current.getBoundingClientRect().right).toBeLessThanOrEqual(
      nav.getBoundingClientRect().right + 1,
    );
  },
};

// On a phone the bar scrolls sideways, a fade says that more links are there and the current
// link is in view (Rule 9).
export const Phone: Story = {
  globals: viewport('phone'),
  render: () => <Sections current="About" />,
  play: async ({ canvas, canvasElement }) => {
    const nav = canvas.getByRole('navigation');
    await waitFor(() =>
      expect(canvasElement.querySelector('[data-slot="overflow-start"]')).not.toBeNull(),
    );
    const current = canvas.getByRole('link', { name: 'About' }).getBoundingClientRect();
    const bar = nav.getBoundingClientRect();
    await expect(current.right).toBeLessThanOrEqual(bar.right + 1);
    await expect(current.left).toBeGreaterThanOrEqual(bar.left);
    // Touch target: 44 px (§2.9).
    await expect(Math.round(current.height)).toBe(44);
    // The page itself does not scroll sideways.
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
  },
};

// A link reached with the Tab key comes out from under the fade, so its focus ring is in view.
export const PhoneKeyboard: Story = {
  globals: viewport('phone'),
  render: () => <Sections current="Getting started" />,
  play: async ({ canvas, userEvent }) => {
    const nav = canvas.getByRole('navigation');
    const bar = nav.getBoundingClientRect();
    for (const section of SECTIONS) {
      await userEvent.tab();
      const link = canvas.getByRole('link', { name: section });
      await expect(link).toHaveFocus();
      await waitFor(() => {
        const box = link.getBoundingClientRect();
        return Promise.all([
          expect(box.left).toBeGreaterThanOrEqual(bar.left),
          expect(box.right).toBeLessThanOrEqual(bar.right + 1),
        ]);
      });
    }
    // The last link ends before the bar does; the first ones are behind the start fade now.
    await expect(nav.scrollLeft).toBeGreaterThan(0);
  },
};

// Touch targets of 44 px on a tablet (§2.9).
export const Tablet: Story = {
  globals: viewport('tablet'),
  play: async ({ canvas }) => {
    for (const link of canvas.getAllByRole('link')) {
      await expect(Math.round(link.getBoundingClientRect().height)).toBe(44);
    }
  },
};

// Compact on a desktop with a precise pointer, as tabs are.
export const Desktop: Story = {
  ...SameLookAsTabs,
  globals: viewport('desktop'),
  play: async (context) => {
    await SameLookAsTabs.play?.(context);
    const { canvas } = context;
    for (const item of [...canvas.getAllByRole('link'), ...canvas.getAllByRole('tab')]) {
      await expect(Math.round(item.getBoundingClientRect().height)).toBe(32);
    }
    // The rows are equally high, so the content below starts at the same place.
    await expect(canvas.getByRole('navigation').getBoundingClientRect().height).toBe(
      canvas.getByRole('tablist').getBoundingClientRect().height,
    );
  },
};
