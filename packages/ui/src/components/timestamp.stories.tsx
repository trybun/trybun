import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { Text } from './text.js';
import { Timestamp } from './timestamp.js';

const MOMENT = '2026-11-29T07:30:00.000Z';

const meta = {
  title: 'Components/Timestamp',
  component: Timestamp,
  args: { value: MOMENT },
} satisfies Meta<typeof Timestamp>;

export default meta;

type Story = StoryObj<typeof meta>;

// The date and the time in the language and time zone of the person (the stories run in
// Europe/Warsaw), with the machine-readable value.
export const Default: Story = {
  play: async ({ canvas }) => {
    const time = canvas.getByText(/2026/);
    await expect(time.tagName).toBe('TIME');
    await expect(time).toHaveAttribute('datetime', MOMENT);
    await expect(time).toHaveTextContent(/29.*2026.*8:30/);
    await expect(time).not.toHaveAttribute('title');
  },
};

// The distance from now, with the date and the time as its title.
export const Relative: Story = {
  args: { relative: true },
  render: (args) => (
    <Timestamp {...args} value={new Date(Date.now() - 2 * 3_600_000).toISOString()} />
  ),
  play: async ({ canvasElement }) => {
    const time = canvasElement.querySelector('time')!;
    await expect(time).toHaveTextContent(/2 hours ago|2 godziny temu/);
    await expect(time.getAttribute('title')).toMatch(/\d{4}/);
    await expect(new Date(time.getAttribute('datetime')!).getTime()).toBeLessThan(Date.now());
  },
};

// Inside a sentence it keeps the text it is given and takes the style of the text around it.
export const InASentence: Story = {
  render: (args) => (
    <Text className="text-muted-foreground">
      Updated{' '}
      <Timestamp {...args} relative className="font-medium" lang="en">
        earlier today
      </Timestamp>
    </Text>
  ),
  play: async ({ canvas }) => {
    const time = canvas.getByText('earlier today');
    await expect(time.tagName).toBe('TIME');
    await expect(time).toHaveAttribute('datetime', MOMENT);
    await expect(time).toHaveAttribute('lang', 'en');
    await expect(getComputedStyle(time).fontSize).toBe('14px');
    await expect(getComputedStyle(time).fontWeight).toBe('500');
    await expect(getComputedStyle(time).color).toBe(getComputedStyle(time.parentElement!).color);
  },
};
