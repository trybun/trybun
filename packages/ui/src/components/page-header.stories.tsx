import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { Badge } from './badge.js';
import { Button } from './button.js';
import { PageHeader } from './page-header.js';

const meta = {
  title: 'Components/PageHeader',
  component: PageHeader,
  args: {
    title: 'Projects',
    description: 'Every project of the team.',
    actions: <Button>New project</Button>,
  },
} satisfies Meta<typeof PageHeader>;

export default meta;

type Story = StoryObj<typeof meta>;

const boxOf = (element: Element) => element.getBoundingClientRect();

// From the tablet width on the actions stand beside the heading, at its first line.
export const Default: Story = {
  // Its test reads colours as they are written, which forced colours replace.
  tags: ['authored-colours'],
  globals: viewport('desktop'),
  play: async ({ canvas }) => {
    const heading = canvas.getByRole('heading', { level: 1, name: 'Projects' });
    const description = canvas.getByText('Every project of the team.');
    const action = canvas.getByRole('button', { name: 'New project' });
    await expect(getComputedStyle(heading).fontSize).toBe('24px');
    await expect(getComputedStyle(description).fontSize).toBe('14px');
    await expect(getComputedStyle(description).color).not.toBe(getComputedStyle(heading).color);
    await expect(boxOf(action).left).toBeGreaterThan(boxOf(heading).right);
    // With a description the actions keep to the top of the header, not to its middle.
    const header = heading.closest('[data-slot="page-header"]')!;
    await expect(Math.abs(boxOf(action).top - boxOf(header).top)).toBeLessThan(1);
    await expect(boxOf(action).bottom).toBeLessThan(boxOf(header).bottom);
  },
};

// A heading alone centres its actions; a level 2 continues a layout that has the `h1`.
export const HeadingAlone: Story = {
  globals: viewport('desktop'),
  args: { title: 'Accounts', headingLevel: 2, description: undefined },
  play: async ({ canvas, canvasElement }) => {
    const heading = canvas.getByRole('heading', { level: 2, name: 'Accounts' });
    const action = canvas.getByRole('button');
    await expect(canvasElement.querySelector('p')).toBeNull();
    const centre = (box: DOMRect) => box.top + box.height / 2;
    await expect(Math.abs(centre(boxOf(action)) - centre(boxOf(heading)))).toBeLessThan(1);
  },
};

// A badge beside the heading; on a reading page the description is reading text.
export const BadgeAndReadingText: Story = {
  args: {
    title: 'Billing',
    badge: <Badge variant="outline">BIL</Badge>,
    description: 'Invoices.',
    reading: true,
    actions: false,
  },
  play: async ({ canvas, canvasElement }) => {
    const heading = canvas.getByRole('heading', { level: 1, name: 'Billing' });
    const badge = canvas.getByText('BIL');
    await expect(boxOf(badge).left).toBeGreaterThan(boxOf(heading).right);
    await expect(getComputedStyle(canvas.getByText('Invoices.')).fontSize).toBe('16px');
    await expect(canvasElement.querySelector('button')).toBeNull();
  },
};

// On a phone the actions stand below the heading, and a long title wraps.
export const Phone: Story = {
  globals: viewport('phone'),
  args: { title: 'Customerportaloftheorganizationwithaverylongnamethatdoesnotbreak' },
  play: async ({ canvas }) => {
    const heading = canvas.getByRole('heading', { level: 1 });
    const description = canvas.getByText('Every project of the team.');
    const action = canvas.getByRole('button');
    await expect(boxOf(action).top).toBeGreaterThanOrEqual(boxOf(description).bottom);
    await expect(boxOf(heading).right).toBeLessThanOrEqual(window.innerWidth);
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
  },
};

export const Tablet: Story = {
  ...Default,
  // Static for the story tests, which do not read the tags through the spread.
  tags: ['authored-colours'],
  globals: viewport('tablet'),
};

// A long title beside the actions wraps in its own column; the actions keep their width and place.
export const Desktop: Story = {
  globals: viewport('desktop'),
  args: {
    title: 'Customerportaloftheorganizationwithaverylongnamethatdoesnotbreak'.repeat(3),
    className: 'max-w-3xl',
    lang: 'en',
  },
  play: async ({ canvas }) => {
    const heading = canvas.getByRole('heading', { level: 1 });
    const header = heading.closest('[data-slot="page-header"]')!;
    const action = canvas.getByRole('button', { name: 'New project' });
    // Props and classes of the place reach the header.
    await expect(header).toHaveAttribute('lang', 'en');
    await expect(getComputedStyle(header).maxWidth).toBe('768px');
    await expect(boxOf(heading).right).toBeLessThanOrEqual(boxOf(action).left);
    await expect(boxOf(action).right).toBeLessThanOrEqual(boxOf(header).right + 1);
    await expect(boxOf(heading).height).toBeGreaterThan(32);
  },
};
