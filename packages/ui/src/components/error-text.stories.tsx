import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { ErrorText } from './error-text.js';

const meta = {
  title: 'Components/ErrorText',
  component: ErrorText,
  args: { children: 'Signing out failed. Check your connection and try again.' },
} satisfies Meta<typeof ErrorText>;

export default meta;

type Story = StoryObj<typeof meta>;

// A paragraph of body text in the danger colour, which assistive technologies read as it appears.
export const Default: Story = {
  // Its test reads colours as they are written, which forced colours replace.
  tags: ['authored-colours'],
  play: async ({ canvas }) => {
    const text = canvas.getByRole('alert');
    await expect(text.tagName).toBe('P');
    await expect(text).toHaveAttribute('data-slot', 'error-text');
    await expect(getComputedStyle(text).fontSize).toBe('14px');
    const probe = document.createElement('span');
    probe.className = 'text-destructive';
    document.body.append(probe);
    await expect(getComputedStyle(text).color).toBe(getComputedStyle(probe).color);
    probe.remove();
  },
};
