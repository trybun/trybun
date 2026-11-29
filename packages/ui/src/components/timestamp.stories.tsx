import type { Meta, StoryObj } from '@storybook/react-vite';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { expect } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { Text } from './text.js';
import { Timestamp } from './timestamp.js';

const MOMENT = '2026-11-29T07:30:00.000Z';
const NOW = new Date('2026-11-29T10:00:00.000Z');

/** A fixed clock, language and time zone, so the stories assert the exact texts. */
function At({ children }: { children: ReactNode }) {
  return (
    <NextIntlClientProvider locale="en" messages={{}} timeZone="UTC" now={NOW}>
      {children}
    </NextIntlClientProvider>
  );
}

const meta = {
  title: 'Components/Timestamp',
  component: Timestamp,
  args: { value: MOMENT },
  decorators: [(story) => <At>{story()}</At>],
} satisfies Meta<typeof Timestamp>;

export default meta;

type Story = StoryObj<typeof meta>;

// The date and the time in the language and time zone of the person, with the machine-readable
// value.
export const Default: Story = {
  play: async ({ canvas }) => {
    const time = canvas.getByText('Nov 29, 2026, 7:30 AM');
    await expect(time.tagName).toBe('TIME');
    await expect(time).toHaveAttribute('datetime', MOMENT);
    await expect(time).not.toHaveAttribute('title');
  },
};

// The distance from now, with the date and the time as its title.
export const Relative: Story = {
  args: { relative: true },
  play: async ({ canvas }) => {
    const time = canvas.getByText('2 hours ago');
    await expect(time.tagName).toBe('TIME');
    await expect(time).toHaveAttribute('datetime', MOMENT);
    await expect(time).toHaveAttribute('title', 'Nov 29, 2026, 7:30 AM');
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
    await expect(time).toHaveAttribute('title', 'Nov 29, 2026, 7:30 AM');
    await expect(time).toHaveAttribute('lang', 'en');
    await expect(time).not.toHaveTextContent('2 hours ago');
    await expect(getComputedStyle(time).fontSize).toBe('14px');
    await expect(getComputedStyle(time).fontWeight).toBe('500');
    await expect(getComputedStyle(time).color).toBe(getComputedStyle(time.parentElement!).color);
  },
};

// It has no layout of its own: on every width it is inline text of the line it stands in.
export const Phone: Story = {
  ...InASentence,
  globals: viewport('phone'),
  play: async ({ canvas }) => {
    await expect(getComputedStyle(canvas.getByText('earlier today')).display).toBe('inline');
  },
};

export const Tablet: Story = { ...Phone, globals: viewport('tablet') };

export const Desktop: Story = { ...Phone, globals: viewport('desktop') };
