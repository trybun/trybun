import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { Button } from './button.js';
import { Notice } from './notice.js';

const meta = {
  title: 'Components/Notice',
  component: Notice,
  args: {
    title: 'Page not found',
    children: 'The page does not exist or you have no access to it.',
    action: <Button>Go home</Button>,
  },
} satisfies Meta<typeof Notice>;

export default meta;

type Story = StoryObj<typeof meta>;

// The heading of the page, the explanation as reading text and one action.
export const Default: Story = {
  // Its test reads colours as they are written, which forced colours replace.
  tags: ['authored-colours'],
  play: async ({ canvas }) => {
    const heading = canvas.getByRole('heading', { level: 1, name: 'Page not found' });
    const text = canvas.getByText('The page does not exist or you have no access to it.');
    await expect(text.tagName).toBe('P');
    await expect(getComputedStyle(text).fontSize).toBe('16px');
    await expect(getComputedStyle(text).lineHeight).toBe('24px');
    await expect(getComputedStyle(text).color).not.toBe(getComputedStyle(heading).color);
    const action = canvas.getByRole('button', { name: 'Go home' });
    await expect(action.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      text.getBoundingClientRect().bottom,
    );
    // The action keeps its own width at the start of the column.
    await expect(action.getBoundingClientRect().left).toBe(heading.getBoundingClientRect().left);
    await expect(action.getBoundingClientRect().width).toBeLessThan(
      heading.parentElement!.getBoundingClientRect().width,
    );
  },
};

// Inside a page: a lower level, a role and classes of the place, no empty explanation.
export const InsideAPage: Story = {
  args: {
    title: 'Invitation expired',
    headingLevel: 2,
    headingId: 'expired-title',
    children: undefined,
    action: undefined,
    role: 'alert',
    className: 'max-w-none',
  },
  play: async ({ canvas }) => {
    const alert = canvas.getByRole('alert');
    await expect(alert.tagName).toBe('DIV');
    await expect(alert).toHaveAttribute('data-slot', 'notice');
    await expect(
      canvas.getByRole('heading', { level: 2, name: 'Invitation expired' }),
    ).toBeVisible();
    await expect(alert.querySelector('p')).toBeNull();
    await expect(alert.querySelector('button')).toBeNull();
    await expect(canvas.getByRole('heading', { level: 2 })).toHaveAttribute('id', 'expired-title');
    // A `div` takes no name from its heading.
    await expect(alert).not.toHaveAttribute('aria-labelledby');
    await expect(getComputedStyle(alert).maxWidth).toBe('none');
  },
};

// A named region with rich text.
export const NamedRegion: Story = {
  args: {
    render: <section />,
    title: 'Trybun is set up',
    headingLevel: 3,
    headingId: 'setup-title',
    children: (
      <>
        Run <code>pnpm setup</code> again.
      </>
    ),
    action: false,
  },
  play: async ({ canvas }) => {
    const region = canvas.getByRole('region', { name: 'Trybun is set up' });
    await expect(region.tagName).toBe('SECTION');
    // The heading names the region; the component sets it from `headingId`.
    await expect(region).toHaveAttribute('aria-labelledby', 'setup-title');
    await expect(region).toHaveAttribute('data-slot', 'notice');
    await expect(canvas.getByRole('heading', { level: 3 })).toHaveAttribute('id', 'setup-title');
    await expect(region.querySelector('code')).toHaveTextContent('pnpm setup');
    await expect(region.lastElementChild?.tagName).toBe('P');
  },
};

// On a phone the text wraps inside the page.
export const Phone: Story = {
  globals: viewport('phone'),
  play: async ({ canvas }) => {
    const text = canvas.getByText('The page does not exist or you have no access to it.');
    await expect(text.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth);
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
  },
};

export const Tablet: Story = { globals: viewport('tablet') };

export const Desktop: Story = { globals: viewport('desktop') };
