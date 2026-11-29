import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';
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

/** The properties that make the look of a tab. */
function lookOf(element: Element) {
  const style = getComputedStyle(element);
  return {
    height: style.height,
    paddingInline: `${style.paddingLeft} ${style.paddingRight}`,
    font: `${style.fontSize}/${style.lineHeight} ${style.fontWeight}`,
    color: style.color,
    borderBottom: `${style.borderBottomWidth} ${style.borderBottomColor}`,
    marginBottom: style.marginBottom,
  };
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
    // The mark of the current link: the line in the primary colour and the colour of text.
    await expect(lookOf(current).borderBottom).not.toBe(lookOf(other).borderBottom);
    await expect(lookOf(current).color).not.toBe(lookOf(other).color);

    // Every link is a stop of the Tab key, in order; the arrow keys do not move the focus.
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Getting started' })).toHaveFocus();
    await userEvent.tab();
    await expect(current).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(current).toHaveFocus();
  },
};

// On a page inside a section the link of the section is the current item of the set.
export const NestedPage: Story = {
  render: () => <Sections current="Organizations" nested />,
  play: async ({ canvas }) => {
    const section = canvas.getByRole('link', { name: 'Organizations' });
    await expect(section).toHaveAttribute('aria-current', 'true');
    // It carries the same mark as the link of the current page.
    await expect(lookOf(section).color).not.toBe(
      lookOf(canvas.getByRole('link', { name: 'About' })).color,
    );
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
