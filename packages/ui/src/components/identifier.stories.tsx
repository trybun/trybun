import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { Identifier } from './identifier.js';

const meta = {
  title: 'Components/Identifier',
  component: Identifier,
  args: { children: 'SUP-142' },
} satisfies Meta<typeof Identifier>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The UI font with tabular figures, never monospace, and never translated. */
export const Default: Story = {
  play: async ({ canvas }) => {
    const identifier = canvas.getByText('SUP-142');
    const computed = getComputedStyle(identifier);
    await expect(computed.fontVariantNumeric).toBe('tabular-nums');
    await expect(computed.fontFamily).not.toContain('monospace');
    await expect(identifier).toHaveAttribute('translate', 'no');
  },
};

/**
 * Tabular figures give every digit one width, so identifiers in a column line up. The pair differs
 * most in proportional Manrope (1 is narrow, 0 wide); the fonts are awaited, because the fallback
 * font has tabular digits of its own.
 */
export const InAColumn: Story = {
  render: () => (
    <ul className="flex flex-col text-sm">
      {['SUP-1111', 'SUP-0000'].map((id) => (
        <li key={id}>
          <Identifier data-testid={id}>{id}</Identifier>
        </li>
      ))}
    </ul>
  ),
  play: async ({ canvas }) => {
    await document.fonts.ready;
    const [ones, zeros] = ['SUP-1111', 'SUP-0000'].map(
      (id) => canvas.getByTestId(id).getBoundingClientRect().width,
    );
    await expect(ones).toBeCloseTo(zeros ?? 0, 1);
  },
};

export const Phone: Story = { globals: viewport('phone') };

export const Tablet: Story = { globals: viewport('tablet') };

export const Desktop: Story = { globals: viewport('desktop') };
