import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

/** The text styles of `globals.css` and the values each one must have. */
const STYLES = [
  { name: 'type-title-page', size: 24, lineHeight: 32, weight: 700, use: 'page heading (h1)' },
  {
    name: 'type-title-section',
    size: 18,
    lineHeight: 28,
    weight: 600,
    use: 'section heading (h2)',
  },
  {
    name: 'type-title-group',
    size: 16,
    lineHeight: 24,
    weight: 600,
    use: 'sub-section, dialog title',
  },
  {
    name: 'type-body-reading',
    size: 16,
    lineHeight: 24,
    weight: 400,
    use: 'descriptions, comments, help',
  },
  {
    name: 'type-body-reading-strong',
    size: 16,
    lineHeight: 24,
    weight: 500,
    use: 'row titles of reading text',
  },
  { name: 'type-body', size: 14, lineHeight: 20, weight: 400, use: 'UI text' },
  {
    name: 'type-body-prose',
    size: 14,
    lineHeight: 21,
    weight: 400,
    use: 'comments in the team view',
  },
  {
    name: 'type-body-strong',
    size: 14,
    lineHeight: 20,
    weight: 500,
    use: 'labels, emphasis, table headers',
  },
  { name: 'type-caption', size: 12, lineHeight: 16, weight: 500, use: 'short metadata' },
] as const;

function TextStyles() {
  return (
    <ul className="flex flex-col gap-4">
      {STYLES.map((style) => (
        <li key={style.name} className="flex flex-col gap-1">
          <span data-testid={style.name} className={style.name}>
            Ticket SUP-142 is waiting for the customer
          </span>
          <span className="type-caption text-muted-foreground">
            {style.name} · {style.size}/{style.lineHeight} · {style.weight} · {style.use}
          </span>
        </li>
      ))}
    </ul>
  );
}

const meta = {
  title: 'Foundations/Typography',
  component: TextStyles,
} satisfies Meta<typeof TextStyles>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Each style resolves to its size, line height and weight; the page title is tightened by 1 %. */
export const Styles: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const style of STYLES) {
      const computed = getComputedStyle(canvas.getByTestId(style.name));
      await expect(computed.fontSize, style.name).toBe(`${style.size}px`);
      await expect(computed.lineHeight, style.name).toBe(`${style.lineHeight}px`);
      await expect(computed.fontWeight, style.name).toBe(String(style.weight));
    }
    await expect(getComputedStyle(canvas.getByTestId('type-title-page')).letterSpacing).toBe(
      '-0.24px',
    );
  },
};
