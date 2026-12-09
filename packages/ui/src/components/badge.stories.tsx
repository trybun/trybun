import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  BanIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  CirclePauseIcon,
  CircleIcon,
  ClockIcon,
  TriangleAlertIcon,
} from 'lucide-react';
import type { ComponentProps } from 'react';
import { expect } from 'storybook/test';
import { IS_FORCED_COLOURS } from '../../.storybook/forced-colours.js';
import { viewport } from '../../.storybook/viewports.js';
import { Badge } from './badge.js';

const VARIANTS = [
  'default',
  'secondary',
  'outline',
  'ghost',
  'destructive',
  'success',
  'warning',
  'info',
  'neutral-subtle',
  'info-subtle',
  'warning-subtle',
  'success-subtle',
  'destructive-subtle',
  'link',
] as const;

const meta = {
  title: 'Components/Badge',
  component: Badge,
  args: { children: 'New' },
  argTypes: { variant: { control: 'select', options: VARIANTS } },
} satisfies Meta<typeof Badge>;

export default meta;

type Story = StoryObj<typeof meta>;
type Args = ComponentProps<typeof Badge>;

const variants = (args: Args) => (
  <div className="flex flex-wrap gap-2">
    {VARIANTS.map((variant) => (
      <Badge {...args} key={variant} variant={variant}>
        {variant}
      </Badge>
    ))}
  </div>
);

// A state is never shown by colour alone (§13.4): icon and text name it.
const withIcons = (args: Args) => (
  <div className="flex flex-wrap gap-2">
    <Badge {...args} variant="success">
      <CircleCheckIcon data-icon="inline-start" aria-hidden="true" />
      Within SLA
    </Badge>
    <Badge {...args} variant="warning">
      <ClockIcon data-icon="inline-start" aria-hidden="true" />
      SLA at risk
    </Badge>
    <Badge {...args} variant="destructive">
      <TriangleAlertIcon data-icon="inline-start" aria-hidden="true" />
      SLA breached
    </Badge>
  </div>
);

// The subtle tones with an icon, as the states of tickets and accounts show them (#719).
const SUBTLE_WITH_ICONS = [
  { variant: 'neutral-subtle', icon: CircleDashedIcon, label: 'New' },
  { variant: 'info-subtle', icon: CircleIcon, label: 'To do' },
  { variant: 'warning-subtle', icon: CirclePauseIcon, label: 'Waiting for requester' },
  { variant: 'success-subtle', icon: CircleCheckIcon, label: 'Done' },
  { variant: 'destructive-subtle', icon: BanIcon, label: 'Deactivated' },
] as const;

const subtleWithIcons = (args: Args) => (
  <div className="flex flex-wrap gap-2">
    {SUBTLE_WITH_ICONS.map(({ variant, icon, label }) => {
      const Icon = icon;
      return (
        <Badge {...args} key={variant} variant={variant}>
          <Icon data-icon="inline-start" aria-hidden="true" />
          {label}
        </Badge>
      );
    })}
  </div>
);

const overview = (args: Args) => (
  <div className="flex flex-col gap-4">
    {variants(args)}
    {withIcons(args)}
    {subtleWithIcons(args)}
  </div>
);

export const Default: Story = {};

export const Variants: Story = { render: variants };

export const WithIcon: Story = { render: withIcons };

export const SubtleWithIcon: Story = { render: subtleWithIcons };

// A badge that is a link shows the focus as every element with a ring: the ring alone, without
// the outline of the browser beside it. Forced colours remove the ring and show the outline,
// which does not move in over a transition (§13.4).
export const AsLink: Story = {
  args: { render: <a href="#tickets" />, children: '12 open tickets', variant: 'outline' },
  play: async ({ canvas, userEvent }) => {
    const link = canvas.getByRole('link', { name: '12 open tickets' });
    await userEvent.tab();
    await expect(link).toHaveFocus();
    const style = getComputedStyle(link);
    if (IS_FORCED_COLOURS) {
      await expect(style.outlineStyle).toBe('solid');
      await expect(style.transitionProperty).toBe('none');
    } else {
      await expect(style.outlineStyle).toBe('none');
      await expect(style.boxShadow).not.toBe('none');
    }
  },
};

export const Phone: Story = { render: overview, globals: viewport('phone') };

export const Tablet: Story = { render: overview, globals: viewport('tablet') };

export const Desktop: Story = { render: overview, globals: viewport('desktop') };
