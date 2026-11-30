import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { Button } from './button.js';
import { DangerAction } from './danger-action.js';

const meta = {
  title: 'Components/DangerAction',
  component: DangerAction,
  args: {
    title: 'Archive the project',
    description: 'The project becomes read-only and leaves the lists; it can be restored.',
    headingLevel: 3,
    children: <Button variant="destructive">Archive</Button>,
  },
} satisfies Meta<typeof DangerAction>;

export default meta;

type Story = StoryObj<typeof meta>;

const boxOf = (element: Element) => element.getBoundingClientRect();

// From the tablet width on the button stands beside the text, in the middle of its height.
export const Desktop: Story = {
  // Its test reads colours as they are written, which forced colours replace.
  tags: ['authored-colours'],
  globals: viewport('desktop'),
  args: { className: 'max-w-2xl', lang: 'en' },
  play: async ({ canvas }) => {
    const heading = canvas.getByRole('heading', { level: 3, name: 'Archive the project' });
    const description = canvas.getByText(/becomes read-only/);
    const button = canvas.getByRole('button', { name: 'Archive' });
    const box = heading.closest('[data-slot="danger-action"]')!;
    await expect(box).toHaveAttribute('lang', 'en');
    await expect(getComputedStyle(box).maxWidth).toBe('672px');
    await expect(getComputedStyle(description).fontSize).toBe('14px');
    await expect(getComputedStyle(description).color).not.toBe(getComputedStyle(heading).color);
    await expect(boxOf(button).left).toBeGreaterThanOrEqual(boxOf(description).right);
    const centre = (rect: DOMRect) => rect.top + rect.height / 2;
    await expect(Math.abs(centre(boxOf(button)) - centre(boxOf(box)))).toBeLessThan(1);
  },
};

// A deeper zone continues the outline.
export const Level4: Story = {
  args: { headingLevel: 4, title: 'Delete the organization' },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('heading', { level: 4, name: 'Delete the organization' }),
    ).toBeVisible();
  },
};

// On a phone the button stands below the text and nothing scrolls sideways.
export const Phone: Story = {
  globals: viewport('phone'),
  play: async ({ canvas }) => {
    const description = canvas.getByText(/becomes read-only/);
    const button = canvas.getByRole('button', { name: 'Archive' });
    await expect(boxOf(button).top).toBeGreaterThanOrEqual(boxOf(description).bottom);
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
  },
};

export const Tablet: Story = {
  ...Desktop,
  // Static for the story tests, which do not read the tags through the spread.
  tags: ['authored-colours'],
  globals: viewport('tablet'),
};
