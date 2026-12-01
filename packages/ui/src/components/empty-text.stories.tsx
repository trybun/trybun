import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { EmptyText } from './empty-text.js';
import { Text } from './text.js';

const meta = {
  title: 'Components/EmptyText',
  component: EmptyText,
  args: { children: 'No tickets match the filters.' },
} satisfies Meta<typeof EmptyText>;

export default meta;

type Story = StoryObj<typeof meta>;

// Muted UI text in place of a list; props and classes of the place reach the paragraph.
export const Default: Story = {
  // Its test reads colours as they are written, which forced colours replace.
  tags: ['authored-colours'],
  args: { id: 'empty', className: 'px-2' },
  render: (args) => (
    <div className="flex flex-col gap-2">
      <Text>Tickets</Text>
      <EmptyText {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const text = canvas.getByText('No tickets match the filters.');
    await expect(text.tagName).toBe('P');
    await expect(text).toHaveAttribute('id', 'empty');
    await expect(getComputedStyle(text).fontSize).toBe('14px');
    await expect(getComputedStyle(text).lineHeight).toBe('20px');
    await expect(getComputedStyle(text).paddingLeft).toBe('8px');
    await expect(getComputedStyle(text).color).not.toBe(
      getComputedStyle(canvas.getByText('Tickets')).color,
    );
  },
};

// On a phone a long text wraps inside the page.
export const Phone: Story = {
  globals: viewport('phone'),
  args: {
    children:
      'No tickets match the filters of this view, the project and the organization you chose.',
  },
  play: async ({ canvas }) => {
    const text = canvas.getByText(
      'No tickets match the filters of this view, the project and the organization you chose.',
    );
    await expect(text.getBoundingClientRect().height).toBeGreaterThan(20);
    await expect(text.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth);
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
  },
};

export const Tablet: Story = { globals: viewport('tablet') };

export const Desktop: Story = { globals: viewport('desktop') };
