import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { DescriptionItem, DescriptionList } from './description-list.js';

function Facts({ className }: { className?: string }) {
  return (
    <div className={className}>
      <DescriptionList>
        <DescriptionItem term="Version">0.5.0</DescriptionItem>
        <DescriptionItem term="License">GNU Affero General Public License v3.0</DescriptionItem>
        <DescriptionItem term="Invited by" className="font-medium" data-testid="inviter">
          a-very-long-address-without-a-break@customer.example.com
        </DescriptionItem>
      </DescriptionList>
    </div>
  );
}

const meta = {
  title: 'Components/DescriptionList',
  component: DescriptionList,
  render: () => <Facts className="w-96" />,
} satisfies Meta<typeof DescriptionList>;

export default meta;

type Story = StoryObj<typeof meta>;

const boxOf = (element: Element) => element.getBoundingClientRect();

// From 20 rem on, every term has its column and its value stands beside it.
export const Wide: Story = {
  // Its test reads colours as they are written, which forced colours replace.
  tags: ['authored-colours'],
  play: async ({ canvasElement }) => {
    const list = canvasElement.querySelector('dl')!;
    const terms = [...list.querySelectorAll('dt')];
    const values = [...list.querySelectorAll('dd')];

    // A `dl` with only `div` groups of a `dt` and a `dd` (HTML Standard), and no ARIA role.
    await expect([...list.children].map((child) => child.tagName)).toEqual(['DIV', 'DIV', 'DIV']);
    await expect(list.querySelector('[role]')).toBeNull();

    // The values start on one line, to the right of the widest term.
    const starts = values.map((value) => Math.round(boxOf(value).left));
    await expect(new Set(starts).size).toBe(1);
    for (const [index, term] of terms.entries()) {
      await expect(boxOf(term).right).toBeLessThanOrEqual(boxOf(values[index]!).left);
      await expect(Math.abs(boxOf(term).top - boxOf(values[index]!).top)).toBeLessThan(2);
    }

    // The column of the terms is as wide as the longest term, and at least 7.5 rem.
    await expect(starts[0]! - Math.round(boxOf(list).left)).toBe(120 + 16);

    // UI text: a muted term, a value in the colour of text.
    const term = getComputedStyle(terms[0]!);
    const value = getComputedStyle(values[0]!);
    await expect(term.fontSize).toBe('14px');
    await expect(term.lineHeight).toBe('20px');
    await expect(value.fontSize).toBe('14px');
    await expect(term.color).not.toBe(value.color);

    // `className` and the other props reach the value.
    const inviter = canvasElement.querySelector('[data-testid="inviter"]')!;
    await expect(inviter.tagName).toBe('DD');
    await expect(getComputedStyle(inviter).fontWeight).toBe('500');

    // A long value wraps inside the list.
    await expect(boxOf(inviter).right).toBeLessThanOrEqual(boxOf(list).right);
  },
};

// In a narrower list – a side panel, a small phone – the term stands above its value.
export const Narrow: Story = {
  render: () => <Facts className="w-72" />,
  play: async ({ canvasElement }) => {
    const list = canvasElement.querySelector('dl')!;
    const terms = [...list.querySelectorAll('dt')];
    const values = [...list.querySelectorAll('dd')];

    for (const [index, term] of terms.entries()) {
      await expect(Math.round(boxOf(term).left)).toBe(Math.round(boxOf(values[index]!).left));
      await expect(boxOf(term).bottom).toBeLessThanOrEqual(boxOf(values[index]!).top);
    }
    await expect(boxOf(values[2]!).right).toBeLessThanOrEqual(boxOf(list).right);
  },
};
