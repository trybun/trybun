import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  BanIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  CircleIcon,
  CirclePauseIcon,
} from 'lucide-react';
import { expect } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { IconBadge } from './icon-badge.js';

const meta = {
  title: 'Components/IconBadge',
  component: IconBadge,
  args: { tone: 'info-subtle', icon: CircleIcon, children: 'To do' },
} satisfies Meta<typeof IconBadge>;

export default meta;

type Story = StoryObj<typeof meta>;

// Every subtle tone with its icon, as the states of tickets and accounts show them (#719).
const TONES = [
  { tone: 'neutral-subtle', icon: CircleDashedIcon, label: 'New' },
  { tone: 'info-subtle', icon: CircleIcon, label: 'To do' },
  { tone: 'warning-subtle', icon: CirclePauseIcon, label: 'Waiting for requester' },
  { tone: 'success-subtle', icon: CircleCheckIcon, label: 'Done' },
  { tone: 'destructive-subtle', icon: BanIcon, label: 'Deactivated' },
] as const;

const tones = () => (
  <div className="flex flex-wrap gap-2">
    {TONES.map(({ tone, icon, label }) => (
      <IconBadge key={tone} tone={tone} icon={icon}>
        {label}
      </IconBadge>
    ))}
  </div>
);

// The label names the state; the icon beside it is hidden from assistive technology, and the
// state never depends on colour alone (§13.4).
export const Tones: Story = {
  render: tones,
  play: async ({ canvas }) => {
    for (const { label } of TONES) {
      const badge = canvas.getByText(label).closest('[data-slot="badge"]');
      await expect(badge).not.toBeNull();
      const icon = badge?.querySelector('svg');
      await expect(icon).toHaveAttribute('aria-hidden', 'true');
      await expect(icon).toHaveAttribute('data-icon', 'inline-start');
    }
  },
};

// In a narrow column a long label wraps inside the badge instead of being cut off (#581).
export const Wrapping: Story = {
  args: { tone: 'warning-subtle', icon: CirclePauseIcon, children: 'Waiting for requester' },
  render: (args) => (
    <div className="w-24">
      <IconBadge {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const label = canvas.getByText('Waiting for requester');
    const badge = label.closest('[data-slot="badge"]') as HTMLElement;
    await expect(badge.getBoundingClientRect().height).toBeGreaterThan(24);
    await expect(badge.getBoundingClientRect().width).toBeLessThanOrEqual(96);
    await expect(badge.scrollWidth).toBeLessThanOrEqual(badge.clientWidth);
  },
};

export const Phone: Story = { render: tones, globals: viewport('phone') };

export const Tablet: Story = { render: tones, globals: viewport('tablet') };

export const Desktop: Story = { render: tones, globals: viewport('desktop') };
