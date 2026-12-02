import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { desktopSize } from '../../.storybook/touch.js';
import { viewport } from '../../.storybook/viewports.js';
import { BackLink } from './back-link.js';

const meta = {
  title: 'Components/BackLink',
  component: BackLink,
  args: { href: '#projects', children: 'Projects' },
} satisfies Meta<typeof BackLink>;

export default meta;

type Story = StoryObj<typeof meta>;

// A link named by the parent page, with a chevron that is hidden from assistive technologies.
export const Default: Story = {
  // Its test reads colours as they are written, which forced colours replace.
  tags: ['authored-colours'],
  globals: viewport('desktop'),
  args: { className: 'mb-2', lang: 'en' },
  play: async ({ canvas, userEvent }) => {
    const link = canvas.getByRole('link', { name: 'Projects' });
    await expect(link).toHaveAttribute('href', '#projects');
    await expect(link).toHaveAttribute('data-slot', 'back-link');
    await expect(link).toHaveAttribute('lang', 'en');
    await expect(getComputedStyle(link).marginBottom).toBe('8px');
    const icon = link.querySelector('svg')!;
    await expect(icon).toHaveAttribute('aria-hidden', 'true');
    await expect(icon.getBoundingClientRect().right).toBeLessThanOrEqual(
      link.getBoundingClientRect().left + 16,
    );
    const style = getComputedStyle(link);
    await expect(style.fontSize).toBe('14px');
    await expect(style.fontWeight).toBe('500');
    // The height of the text with a precise pointer; the token `target` keeps 44 px for touch.
    await expect(Math.round(link.getBoundingClientRect().height)).toBe(desktopSize(20));
    // As wide as its content, so the click target does not run across the page; muted until
    // the pointer is on it.
    await expect(link.getBoundingClientRect().width).toBeLessThan(
      link.parentElement!.getBoundingClientRect().width,
    );
    await expect(style.borderRadius).not.toBe('0px');
    await expect(style.columnGap).toBe('4px');
    const probe = document.createElement('span');
    probe.className = 'text-muted-foreground';
    link.parentElement!.append(probe);
    await expect(style.color).toBe(getComputedStyle(probe).color);
    probe.remove();
    await userEvent.tab();
    await expect(link).toHaveFocus();
    await expect(getComputedStyle(link).boxShadow).not.toBe('none');
  },
};

// The link of a router comes through `render`.
export const RouterLink: Story = {
  args: { href: undefined },
  render: (args) => <BackLink {...args} render={<a href="#router" data-router-link="" />} />,
  play: async ({ canvas }) => {
    const link = canvas.getByRole('link', { name: 'Projects' });
    await expect(link).toHaveAttribute('href', '#router');
    await expect(link).toHaveAttribute('data-router-link');
    await expect(link.querySelector('svg')).not.toBeNull();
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
