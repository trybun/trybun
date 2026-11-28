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

/** Tabular figures give every digit one width, so identifiers in a column line up. */
export const InAColumn: Story = {
  render: () => (
    <ul className="flex flex-col text-sm">
      {['SUP-1', 'SUP-111', 'SUP-1408', 'SUP-1999'].map((id) => (
        <li key={id}>
          <Identifier data-testid={id}>{id}</Identifier>
        </li>
      ))}
    </ul>
  ),
  play: async ({ canvas }) => {
    const [first, second] = ['SUP-1408', 'SUP-1999'].map(
      (id) => canvas.getByTestId(id).getBoundingClientRect().width,
    );
    await expect(first).toBeCloseTo(second ?? 0, 1);
  },
};

export const Phone: Story = { globals: viewport('phone') };
