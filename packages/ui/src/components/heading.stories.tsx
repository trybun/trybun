import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { Heading } from './heading.js';

const meta = {
  title: 'Components/Heading',
  component: Heading,
  args: { level: 1, children: 'Tickets' },
} satisfies Meta<typeof Heading>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const heading = canvas.getByRole('heading', { level: 1, name: 'Tickets' });
    await expect(getComputedStyle(heading).fontSize).toBe('24px');
  },
};

/** Each level takes its default look: page, section, then group for levels 3 and 4. */
export const Levels: Story = {
  render: () => (
    <div className="flex flex-col gap-3">
      <Heading level={1}>Tickets</Heading>
      <Heading level={2}>Comments</Heading>
      <Heading level={3}>Attachments</Heading>
      <Heading level={4}>Internal notes</Heading>
    </div>
  ),
  play: async ({ canvas }) => {
    const sizes = [1, 2, 3, 4].map(
      (level) => getComputedStyle(canvas.getByRole('heading', { level })).fontSize,
    );
    await expect(sizes).toEqual(['24px', '18px', '16px', '16px']);
  },
};

/** The level stays in the outline while the variant changes the look (a dialog title, an h2). */
export const VariantOverLevel: Story = {
  args: { level: 2, variant: 'group', children: 'Change the status' },
  play: async ({ canvas }) => {
    const heading = canvas.getByRole('heading', { level: 2 });
    await expect(getComputedStyle(heading).fontSize).toBe('16px');
  },
};

/** A caller's class still wins over the variant (`cn` knows the `type-*` names). */
export const ClassNameWins: Story = {
  args: { level: 2, className: 'type-title-page' },
  play: async ({ canvas }) => {
    const heading = canvas.getByRole('heading', { level: 2 });
    await expect(heading).not.toHaveClass('type-title-section');
    await expect(getComputedStyle(heading).fontSize).toBe('24px');
  },
};

export const Phone: Story = { globals: viewport('phone') };

export const Tablet: Story = { globals: viewport('tablet') };

export const Desktop: Story = { globals: viewport('desktop') };
