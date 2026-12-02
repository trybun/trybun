import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';
import { expect, fn, waitFor } from 'storybook/test';
import { backgroundBehind } from '../../.storybook/colours.js';
import { IS_FORCED_COLOURS } from '../../.storybook/forced-colours.js';
import { desktopSize } from '../../.storybook/touch.js';
import { viewport } from '../../.storybook/viewports.js';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './tabs.js';

const meta = {
  title: 'Components/Tabs',
  component: Tabs,
  args: { defaultValue: 'overview', onValueChange: fn() },
} satisfies Meta<typeof Tabs>;

export default meta;

type Story = StoryObj<typeof meta>;
type Args = ComponentProps<typeof Tabs>;

const tabs = (args: Args) => (
  <Tabs {...args}>
    <TabsList aria-label="Project sections">
      <TabsTrigger value="overview">Overview</TabsTrigger>
      <TabsTrigger value="members">Members</TabsTrigger>
      <TabsTrigger value="workflow">Workflow</TabsTrigger>
      <TabsTrigger value="fields">Custom fields</TabsTrigger>
      <TabsTrigger value="settings">Settings</TabsTrigger>
    </TabsList>
    <TabsContent value="overview">Overview panel</TabsContent>
    <TabsContent value="members">Members panel</TabsContent>
    <TabsContent value="workflow">Workflow panel</TabsContent>
    <TabsContent value="fields">Fields panel</TabsContent>
    <TabsContent value="settings">Settings panel</TabsContent>
  </Tabs>
);

/**
 * The line under a tab: its bottom border, when it has a width and a colour that can be seen –
 * not transparent and not the colour of what the tab stands on.
 */
function lineOf(tab: HTMLElement): string {
  const style = getComputedStyle(tab);
  const isDrawn =
    style.borderBottomStyle === 'solid' &&
    style.borderBottomWidth !== '0px' &&
    style.borderBottomColor !== 'rgba(0, 0, 0, 0)' &&
    style.borderBottomColor !== backgroundBehind(tab);
  return isDrawn ? style.borderBottomWidth : 'none';
}

// Only the selected tab has the line, in every mode, and the line follows the selection. In
// forced colours, which draw the transparent border that keeps the place of the line on the
// other tabs, those have a border of no width, and the line is thicker (§13.4; the look of the
// two states is in the stories of `TabNav`, which shares the classes).
export const Default: Story = {
  render: tabs,
  play: async ({ args, canvas, userEvent }) => {
    const overview = canvas.getByRole('tab', { name: 'Overview' });
    const members = canvas.getByRole('tab', { name: 'Members' });
    const line = IS_FORCED_COLOURS ? '4px' : '2px';
    const lines = () => canvas.getAllByRole('tab').map(lineOf);
    await expect(overview).toHaveAttribute('aria-selected', 'true');
    await expect(lines()).toEqual([line, 'none', 'none', 'none', 'none']);
    await userEvent.click(members);
    // The colour of the line changes with a transition.
    await waitFor(() => expect(lines()).toEqual(['none', line, 'none', 'none', 'none']));
    await expect(args.onValueChange).toHaveBeenCalledWith('members', expect.anything());
    // The previous panel stays in the document until its exit transition ends.
    await waitFor(() => expect(canvas.getByRole('tabpanel')).toHaveTextContent('Members panel'));
  },
};

export const Keyboard: Story = {
  render: tabs,
  play: async ({ canvas, userEvent }) => {
    canvas.getByRole('tab', { name: 'Overview' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByRole('tab', { name: 'Members' })).toHaveFocus();
  },
};

export const Controlled: Story = {
  args: { defaultValue: undefined, value: 'workflow' },
  render: tabs,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('tabpanel')).toHaveTextContent('Workflow panel');
  },
};

export const Disabled: Story = {
  render: (args) => (
    <Tabs {...args}>
      <TabsList aria-label="Sections">
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="settings" disabled>
          Settings
        </TabsTrigger>
      </TabsList>
      <TabsContent value="overview">Overview panel</TabsContent>
      <TabsContent value="settings">Settings panel</TabsContent>
    </Tabs>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('tab', { name: 'Settings' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  },
};

// Touch targets are 44 px on phones and tablets (§2.9); the list scrolls instead of wrapping, and a
// fade shows the side that hides more tabs (Rule 9).
export const Phone: Story = {
  render: tabs,
  globals: viewport('phone'),
  play: async ({ canvas, canvasElement }) => {
    for (const tab of canvas.getAllByRole('tab')) {
      await expect(tab.getBoundingClientRect().height).toBe(44);
    }
    const list = canvas.getByRole('tablist');
    await expect(list.scrollWidth).toBeGreaterThan(list.clientWidth);
    await expect(
      new Set(canvas.getAllByRole('tab').map((tab) => tab.getBoundingClientRect().top)).size,
    ).toBe(1);
    await waitFor(() =>
      expect(canvasElement.querySelector('[data-slot="overflow-end"]')).not.toBeNull(),
    );
  },
};

// The selected tab is scrolled into view; the list scrolls, the page does not.
export const SelectedTabInView: Story = {
  args: { defaultValue: 'settings' },
  render: tabs,
  globals: viewport('phone'),
  play: async ({ canvas, canvasElement }) => {
    const list = canvas.getByRole('tablist');
    await waitFor(() => expect(list.scrollLeft).toBeGreaterThan(0));
    await expect(
      canvas.getByRole('tab', { name: 'Settings' }).getBoundingClientRect().right,
    ).toBeLessThanOrEqual(list.getBoundingClientRect().right + 1);
    await waitFor(() =>
      expect(canvasElement.querySelector('[data-slot="overflow-start"]')).not.toBeNull(),
    );
    await expect(window.scrollX).toBe(0);
  },
};

export const Tablet: Story = {
  render: tabs,
  globals: viewport('tablet'),
  play: async ({ canvas }) => {
    for (const tab of canvas.getAllByRole('tab')) {
      await expect(tab.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    }
  },
};

// The size of the token `control`.
export const Desktop: Story = {
  render: tabs,
  globals: viewport('desktop'),
  tags: ['touch'],
  play: async ({ canvas }) => {
    for (const tab of canvas.getAllByRole('tab')) {
      await expect(tab.getBoundingClientRect().height).toBe(desktopSize(32));
    }
  },
};
