import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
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

// On a phone a long text wraps inside the page.
export const Phone: Story = {
  globals: viewport('phone'),
  args: {
    children: 'Checking the invitation and the account it belongs to, this can take a moment…',
  },
  play: async ({ canvas }) => {
    const text = canvas.getByText(
      'Checking the invitation and the account it belongs to, this can take a moment…',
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
