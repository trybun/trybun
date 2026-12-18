import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { ArchivedBanner } from './archived-banner.js';
import { Button } from './button.js';
import { ControlError } from './control-error.js';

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

// Unarchive stands in the banner for the person who may unarchive (question 6), as the bordered
// neutral action of the system: a secondary fill would vanish on the tint of the banner.
export const WithUnarchive: Story = {
  args: {
    action: (
      <Button variant="outline" className="w-full md:w-fit">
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

// A failed Unarchive says its error under the button, in the banner (QA of #786): the axe check of
// the stories holds its contrast on the tint in both themes, as it fell to 1.28:1 on a solid fill.
export const WithUnarchiveError: Story = {
  args: {
    action: (
      <div className="flex flex-col gap-1">
        <Button variant="outline" className="w-full md:w-fit" aria-describedby="unarchive-error">
          Unarchive project
        </Button>
        <ControlError
          id="unarchive-error"
          message="Could not connect to Trybun. Check your connection and try again."
          failure={1}
        />
      </div>
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Unarchive project' })).toHaveAttribute(
      'aria-describedby',
      'unarchive-error',
    );
    await expect(canvas.getByText(/Could not connect to Trybun/)).toBeVisible();
  },
};
