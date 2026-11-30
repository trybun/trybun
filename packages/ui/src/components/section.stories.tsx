import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { Button } from './button.js';
import { Section } from './section.js';

const meta = {
  title: 'Components/Section',
  component: Section,
  args: {
    headingId: 'members-title',
    title: 'Members',
    children: <p className="type-body">Ada Admin, Max Manager</p>,
  },
} satisfies Meta<typeof Section>;

export default meta;

type Story = StoryObj<typeof meta>;

// A region named by its heading, at level 2 by default.
export const Default: Story = {
  play: async ({ canvas }) => {
    const region = canvas.getByRole('region', { name: 'Members' });
    const heading = canvas.getByRole('heading', { level: 2, name: 'Members' });
    await expect(region.tagName).toBe('SECTION');
    await expect(region).toHaveAttribute('aria-labelledby', heading.id);
    await expect(getComputedStyle(heading).fontSize).toBe('18px');
    await expect(region.querySelector('p')).toHaveTextContent('Ada Admin, Max Manager');
    // No description and no actions: the header holds the heading alone.
    const header = region.querySelector('[data-slot="section-header"]')!;
    await expect(header.children).toHaveLength(1);
    await expect(header.firstElementChild).toBe(heading);
  },
};

// A description under the heading and actions beside it; a deeper section continues the outline.
export const WithDescriptionAndActions: Story = {
  // Its test reads colours as they are written, which forced colours replace.
  tags: ['authored-colours'],
  args: {
    headingLevel: 3,
    description: 'People who work on the tickets of this project.',
    actions: <Button>Add member</Button>,
    className: 'max-w-xl',
    lang: 'en',
  },
  play: async ({ canvas }) => {
    const region = canvas.getByRole('region', { name: 'Members' });
    await expect(region).toHaveAttribute('lang', 'en');
    await expect(getComputedStyle(region).maxWidth).toBe('576px');
    const heading = canvas.getByRole('heading', { level: 3, name: 'Members' });
    const action = canvas.getByRole('button', { name: 'Add member' });
    const description = canvas.getByText('People who work on the tickets of this project.');
    // The actions sit beside the heading, the description below both.
    await expect(action.getBoundingClientRect().left).toBeGreaterThan(
      heading.getBoundingClientRect().right,
    );
    // At the end of the row, opposite the heading.
    await expect(Math.round(action.getBoundingClientRect().right)).toBe(
      Math.round(region.getBoundingClientRect().right),
    );
    await expect(description.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      heading.getBoundingClientRect().bottom,
    );
    // Muted UI text.
    await expect(getComputedStyle(description).fontSize).toBe('14px');
    await expect(getComputedStyle(description).color).not.toBe(getComputedStyle(heading).color);
  },
};

// An action that is false renders nothing, so a caller can write `actions={canAdd && …}`.
export const WithoutActions: Story = {
  args: { actions: false, description: undefined },
  play: async ({ canvas }) => {
    const region = canvas.getByRole('region', { name: 'Members' });
    await expect(region.querySelector('button')).toBeNull();
    await expect(region.querySelector('[data-slot="section-header"]')!.children).toHaveLength(1);
  },
};

// On a phone actions that do not fit beside the heading wrap below it; nothing scrolls sideways.
export const Phone: Story = {
  globals: viewport('phone'),
  args: {
    title: 'Members of the project with a long name',
    actions: <Button>Add a member by e-mail address</Button>,
  },
  play: async ({ canvas }) => {
    const heading = canvas.getByRole('heading', { level: 2 });
    const action = canvas.getByRole('button');
    await expect(action.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      heading.getBoundingClientRect().bottom,
    );
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
  },
};

export const Tablet: Story = {
  ...WithDescriptionAndActions,
  // Static for the story tests, which do not read the tags through the spread.
  tags: ['authored-colours'],
  globals: viewport('tablet'),
};

export const Desktop: Story = {
  ...WithDescriptionAndActions,
  // Static for the story tests, which do not read the tags through the spread.
  tags: ['authored-colours'],
  globals: viewport('desktop'),
};
