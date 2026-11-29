import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { Text } from './text.js';

const VARIANTS = ['body', 'body-strong', 'body-reading', 'body-reading-strong', 'caption'] as const;

const meta = {
  title: 'Components/Text',
  component: Text,
  args: { children: 'The customer replied two hours ago.' },
  argTypes: { variant: { control: 'select', options: VARIANTS } },
} satisfies Meta<typeof Text>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const text = canvas.getByText('The customer replied two hours ago.');
    await expect(text.tagName).toBe('P');
    await expect(getComputedStyle(text).fontSize).toBe('14px');
  },
};

export const Variants: Story = {
  render: (args) => (
    <div className="flex flex-col gap-3">
      {VARIANTS.map((variant) => (
        <Text {...args} key={variant} variant={variant} data-testid={variant}>
          {variant}: {args.children}
        </Text>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    const sizes = VARIANTS.map((variant) => getComputedStyle(canvas.getByTestId(variant)).fontSize);
    await expect(sizes).toEqual(['14px', '14px', '16px', '16px', '12px']);
  },
};

/** `render` gives another element, as the components of Base UI do. */
export const AsSpan: Story = {
  args: { render: <span />, variant: 'caption', className: 'text-muted-foreground' },
  play: async ({ canvas }) => {
    const text = canvas.getByText('The customer replied two hours ago.');
    await expect(text.tagName).toBe('SPAN');
    await expect(text).toHaveClass('type-caption', 'text-muted-foreground');
  },
};

/**
 * A weight passed after the variant wins: `cn` keeps both, and the CSS lists the `type-*` utilities
 * before Tailwind's own.
 */
export const LaterWeightWins: Story = {
  args: { className: 'font-semibold leading-none' },
  play: async ({ canvas }) => {
    const text = canvas.getByText('The customer replied two hours ago.');
    await expect(text).toHaveClass('type-body', 'font-semibold', 'leading-none');
    await expect(getComputedStyle(text).fontWeight).toBe('600');
    await expect(getComputedStyle(text).lineHeight).toBe('14px');
  },
};

export const Phone: Story = { globals: viewport('phone') };

export const Tablet: Story = { globals: viewport('tablet') };

export const Desktop: Story = { globals: viewport('desktop') };
