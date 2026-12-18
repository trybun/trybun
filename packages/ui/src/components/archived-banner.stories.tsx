import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { ArchivedBanner } from './archived-banner.js';
import { Button } from './button.js';

const meta = {
  title: 'Components/ArchivedBanner',
  component: ArchivedBanner,
  args: {
    title: 'This project is archived',
    description:
      'It is read-only for everyone, the Administrator included, until it is unarchived.',
  },
} satisfies Meta<typeof ArchivedBanner>;

export default meta;

type Story = StoryObj<typeof meta>;

// Read with the page, not announced: no live region (§18 situation map, question 16).
export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    const banner = canvasElement.querySelector<HTMLElement>('[data-archived-banner]')!;
    await expect(banner).not.toHaveAttribute('role');
    // A part of `Alert`, laid out by its slot: the text stands beside the icon, not under it.
    await expect(banner).toHaveAttribute('data-slot', 'alert');
    const icon = banner.querySelector('svg')!.getBoundingClientRect();
    const title = banner.querySelector('[data-slot="alert-title"]')!.getBoundingClientRect();
    await expect(title.left).toBeGreaterThanOrEqual(icon.right);
    await expect(banner).toHaveTextContent('This project is archived');
    await expect(banner.querySelector('svg[aria-hidden]')).not.toBeNull();
    await expect(canvas.queryByRole('button')).toBeNull();
  },
};

// Unarchive stands in the banner for the person who may unarchive (question 6); the opaque
// secondary button keeps its contrast on the warning colour in both themes.
export const WithUnarchive: Story = {
  args: {
    action: (
      <Button variant="secondary" className="w-full md:w-fit">
        Unarchive project
      </Button>
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Unarchive project' })).toBeVisible();
  },
};

export const TitleOnly: Story = { args: { description: undefined } };

export const Phone: Story = { args: WithUnarchive.args, globals: viewport('phone') };
