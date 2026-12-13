import type { Meta, StoryObj } from '@storybook/react-vite';
import { ArchiveIcon, FolderKanbanIcon, SearchXIcon } from 'lucide-react';
import { expect } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { Button } from './button.js';
import { Empty } from './empty.js';

const meta = {
  title: 'Components/Empty',
  component: Empty,
  args: {
    icon: FolderKanbanIcon,
    title: 'No projects',
    headingLevel: 2,
    children: 'Projects group the tickets of a product and the team that works on them.',
    action: <Button>New project</Button>,
  },
  decorators: [
    (story) => (
      // The area of a list, which the empty state fills.
      <div className="w-full max-w-3xl">{story()}</div>
    ),
  ],
} satisfies Meta<typeof Empty>;

export default meta;

type Story = StoryObj<typeof meta>;

// First use: the state, what appears here, and the create action of the page.
export const FirstUse: Story = {
  // Its test reads colours as they are written, which forced colours replace.
  tags: ['authored-colours'],
  play: async ({ canvas, canvasElement }) => {
    const heading = canvas.getByRole('heading', { level: 2, name: 'No projects' });
    // The size of a group heading, whatever its level.
    await expect(getComputedStyle(heading).fontSize).toBe('16px');
    await expect(getComputedStyle(heading).fontWeight).toBe('600');
    const text = canvas.getByText(/^Projects group the tickets/);
    await expect(text.tagName).toBe('P');
    await expect(getComputedStyle(text).fontSize).toBe('14px');
    await expect(getComputedStyle(text).color).not.toBe(getComputedStyle(heading).color);
    // Centred: the heading, the text and the action share one centre line.
    const empty = canvasElement.querySelector<HTMLElement>('[data-slot="empty"]')!;
    const centre = (element: Element) => {
      const box = element.getBoundingClientRect();
      return Math.round(box.left + box.width / 2);
    };
    const action = canvas.getByRole('button', { name: 'New project' });
    await expect(centre(heading)).toBe(centre(empty));
    await expect(centre(action)).toBe(centre(empty));
    await expect(getComputedStyle(empty).textAlign).toBe('center');
    // No frame.
    await expect(getComputedStyle(empty).borderTopWidth).toBe('0px');
    // The icon is decorative, in its tile above the heading.
    const icon = canvasElement.querySelector('[data-slot="empty-icon"] svg')!;
    await expect(icon).toHaveAttribute('aria-hidden', 'true');
    await expect(icon.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      heading.getBoundingClientRect().top,
    );
    // The description keeps a readable measure.
    await expect(text.getBoundingClientRect().width).toBeLessThanOrEqual(384);
  },
};

// No results: the search icon, a suggestion and Clear filters – never Create.
export const NoResults: Story = {
  args: {
    icon: SearchXIcon,
    title: 'No accounts match',
    children: 'Change the search or the filters, or clear them.',
    action: <Button variant="outline">Clear filters</Button>,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { name: 'No accounts match' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Clear filters' })).toBeVisible();
  },
};

// Informational: an empty Archived tab, no action.
export const Informational: Story = {
  args: {
    icon: ArchiveIcon,
    title: 'No archived projects',
    children: 'A project that is archived appears here, and can be restored from here.',
    action: undefined,
  },
  play: async ({ canvasElement }) => {
    const empty = canvasElement.querySelector('[data-slot="empty"]')!;
    await expect(empty.querySelector('button, a')).toBeNull();
  },
};

// Without an icon or a description: the heading alone, at the level of the place.
export const HeadingOnly: Story = {
  args: {
    icon: undefined,
    children: undefined,
    action: undefined,
    headingLevel: 3,
    headingId: 'x',
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('heading', { level: 3 })).toHaveAttribute('id', 'x');
    await expect(canvasElement.querySelector('[data-slot="empty-icon"]')).toBeNull();
    await expect(canvasElement.querySelector('p')).toBeNull();
  },
};

// The portal: the description in reading text.
export const Reading: Story = {
  args: { reading: true },
  play: async ({ canvas }) => {
    const text = canvas.getByText(/^Projects group the tickets/);
    await expect(getComputedStyle(text).fontSize).toBe('16px');
  },
};

// On a phone the text wraps inside the page.
export const Phone: Story = {
  globals: viewport('phone'),
  play: async ({ canvas }) => {
    const text = canvas.getByText(/^Projects group the tickets/);
    await expect(text.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth);
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
  },
};

export const Tablet: Story = { globals: viewport('tablet') };

export const Desktop: Story = { globals: viewport('desktop') };
