import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { desktopSize } from '../../.storybook/touch.js';
import { viewport } from '../../.storybook/viewports.js';
import { Text } from './text.js';
import { TextLink } from './text-link.js';

const meta = {
  title: 'Components/TextLink',
  component: TextLink,
  args: { href: '#help', children: 'How visibility works' },
} satisfies Meta<typeof TextLink>;

export default meta;

type Story = StoryObj<typeof meta>;

// On its own line: UI text in the link colour, compact with a fine pointer. The underline on
// hover is not asserted, nor its absence: the pointer of the story runner rests wherever an
// earlier story left it.
export const Default: Story = {
  // Its test reads colours as they are written, which forced colours replace.
  tags: ['authored-colours'],
  globals: viewport('desktop'),
  play: async ({ canvas, userEvent }) => {
    const link = canvas.getByRole('link', { name: 'How visibility works' });
    await expect(link).toHaveAttribute('href', '#help');
    await expect(link).toHaveAttribute('data-slot', 'text-link');
    const style = getComputedStyle(link);
    await expect(style.fontSize).toBe('14px');
    await expect(style.fontWeight).toBe('500');
    // The height of the text with a precise pointer; the token `target` keeps 44 px for touch.
    await expect(Math.round(link.getBoundingClientRect().height)).toBe(desktopSize(20));
    await expect(style.borderRadius).not.toBe('0px');
    await expect(style.textUnderlineOffset).toBe('4px');
    // As wide as its text, so the click target does not run across the page.
    await expect(link.getBoundingClientRect().width).toBeLessThan(
      link.parentElement!.getBoundingClientRect().width,
    );
    await userEvent.tab();
    await expect(link).toHaveFocus();
    await expect(getComputedStyle(link).boxShadow).not.toBe('none');
  },
};

// Inside a sentence: the size of the text around it, always underlined (WCAG 1.4.1).
export const Inline: Story = {
  render: (args) => (
    <Text variant="body-reading">
      Read <TextLink {...args} inline className="italic" lang="en" /> first.
    </Text>
  ),
  play: async ({ canvas }) => {
    const link = canvas.getByRole('link', { name: 'How visibility works' });
    const style = getComputedStyle(link);
    await expect(style.fontSize).toBe('16px');
    await expect(style.textDecorationLine).toBe('underline');
    await expect(style.display).toBe('inline');
    await expect(style.fontWeight).toBe('500');
    await expect(link).toHaveAttribute('data-inline');
    await expect(style.fontStyle).toBe('italic');
    await expect(link).toHaveAttribute('lang', 'en');
    await expect(style.color).not.toBe(getComputedStyle(link.parentElement!).color);
  },
};

// The link of a router comes through `render`; it keeps its own props and gets the look.
export const RouterLink: Story = {
  args: { href: undefined },
  render: (args) => <TextLink {...args} render={<a href="#router" data-router-link="" />} />,
  play: async ({ canvas }) => {
    const link = canvas.getByRole('link', { name: 'How visibility works' });
    await expect(link).toHaveAttribute('href', '#router');
    await expect(link).toHaveAttribute('data-router-link');
    await expect(getComputedStyle(link).fontWeight).toBe('500');
  },
};

// A touch target of 44 px on a phone and a tablet (§2.9).
export const Phone: Story = {
  globals: viewport('phone'),
  play: async ({ canvas }) => {
    await expect(Math.round(canvas.getByRole('link').getBoundingClientRect().height)).toBe(44);
  },
};

export const Tablet: Story = { ...Phone, globals: viewport('tablet') };

export const Desktop: Story = {
  ...Default,
  // Static for the story tests, which do not read the tags through the spread.
  tags: ['authored-colours', 'touch'],
};
