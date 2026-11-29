import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { StatusText } from './status-text.js';

const meta = {
  title: 'Components/StatusText',
  component: StatusText,
  args: { children: 'Checking the invitation…' },
} satisfies Meta<typeof StatusText>;

export default meta;

type Story = StoryObj<typeof meta>;

// A polite status line (`role="status"`) in muted UI text.
export const Default: Story = {
  play: async ({ canvas }) => {
    const status = canvas.getByRole('status');
    await expect(status).toHaveTextContent('Checking the invitation…');
    await expect(status.tagName).toBe('P');
    await expect(getComputedStyle(status).fontSize).toBe('14px');
  },
};

// On a page of reading text (an invitation, the setup wizard) it is reading text.
export const Reading: Story = {
  args: { reading: true, className: 'italic', 'aria-busy': true },
  play: async ({ canvas }) => {
    const status = canvas.getByRole('status');
    await expect(getComputedStyle(status).fontSize).toBe('16px');
    await expect(getComputedStyle(status).lineHeight).toBe('24px');
    await expect(getComputedStyle(status).fontStyle).toBe('italic');
    await expect(status).toHaveAttribute('aria-busy', 'true');
  },
};
