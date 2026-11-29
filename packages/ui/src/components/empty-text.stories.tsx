import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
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
