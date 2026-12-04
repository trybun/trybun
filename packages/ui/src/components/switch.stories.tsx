import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { computed, IS_FORCED_COLOURS } from '../../.storybook/forced-colours.js';
import { expectHitArea, hitAreaOf, IS_TOUCH } from '../../.storybook/touch.js';
import { viewport } from '../../.storybook/viewports.js';
import { Field, FieldDescription, FieldLabel } from './field.js';
import { Switch } from './switch.js';

const meta = {
  title: 'Components/Switch',
  component: Switch,
  args: { onCheckedChange: fn() },
  render: (args) => (
    <Field orientation="horizontal">
      <Switch {...args} />
      <FieldLabel>Archive completed tickets</FieldLabel>
      <FieldDescription>Hides them from the board.</FieldDescription>
    </Field>
  ),
} satisfies Meta<typeof Switch>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const toggle = canvas.getByRole('switch', { name: 'Archive completed tickets' });
    await expect(toggle).not.toBeChecked();
    await userEvent.click(toggle);
    await expect(args.onCheckedChange).toHaveBeenCalledWith(true, expect.anything());
    await expect(toggle).toBeChecked();
  },
};

export const Checked: Story = {
  args: { defaultChecked: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('switch')).toBeChecked();
  },
};

/** The fill of the track, and whether the thumb can be told from it: by its fill or its edge. */
function markOf(toggle: HTMLElement) {
  const track = getComputedStyle(toggle).backgroundColor;
  const thumb = getComputedStyle(toggle.querySelector('[data-slot="switch-thumb"]')!);
  const hasEdge = thumb.borderTopWidth === '1px' && !/^rgba\(.*, 0\)$/.test(thumb.borderTopColor);
  return {
    track,
    isThumbVisible: thumb.backgroundColor !== track || (hasEdge && thumb.borderTopColor !== track),
  };
}

// On and off differ by the fill of the track, not only by the place of the thumb, and the thumb
// can be seen in both – also in forced colours, which remove the backgrounds and the shadow: the
// track of a switch that is on has the colour of the system for the selection there, and the
// thumb an edge (§13.4). The test runs in every mode.
export const States: Story = {
  render: (args) => (
    <div className="flex flex-col gap-3">
      <Field orientation="horizontal">
        <Switch {...args} />
        <FieldLabel>Off</FieldLabel>
      </Field>
      <Field orientation="horizontal">
        <Switch {...args} defaultChecked />
        <FieldLabel>On</FieldLabel>
      </Field>
    </div>
  ),
  play: async ({ canvas }) => {
    const off = markOf(canvas.getByRole('switch', { name: 'Off' }));
    const on = markOf(canvas.getByRole('switch', { name: 'On' }));
    await expect(on.track).not.toBe(off.track);
    await expect(off.isThumbVisible).toBe(true);
    await expect(on.isThumbVisible).toBe(true);
    const edges = canvas
      .getAllByRole('switch')
      .map(
        (toggle) =>
          getComputedStyle(toggle.querySelector('[data-slot="switch-thumb"]')!).borderTopColor,
      );
    if (IS_FORCED_COLOURS) {
      await expect(on.track).toBe(computed('Highlight'));
      // The edge of the thumb is drawn in both states.
      for (const edge of edges) {
        await expect(edge).not.toMatch(/^rgba\(.*, 0\)$/);
      }
    } else {
      // Outside forced colours the thumb has no edge that can be seen.
      await expect(edges).toEqual(['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)']);
    }
  },
};

export const Keyboard: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await userEvent.keyboard(' ');
    await expect(canvas.getByRole('switch')).toBeChecked();
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('switch')).toHaveAttribute('aria-disabled', 'true');
  },
};

export const Invalid: Story = {
  args: { 'aria-invalid': true },
};

// The hit area is exactly 44 px on phones and tablets and with a touch screen (§2.9, #669); on a
// desktop with a precise pointer the track is the hit area, without an `after` element.
// `hitAreaOf` measures what a pointer really hits, so an area of the right size in the wrong place
// fails too; its edges are off by less than 1 px where they fall between pixels. The padding gives
// the scan room above the track, which is otherwise at the top edge of the story.
async function expectRealHitArea(toggle: HTMLElement, width: number, height: number) {
  const area = hitAreaOf(toggle);
  const box = toggle.getBoundingClientRect();
  await expect(area.right - area.left).toBeGreaterThanOrEqual(width);
  await expect(area.right - area.left).toBeLessThanOrEqual(width + 1);
  await expect(area.bottom - area.top).toBeGreaterThanOrEqual(height);
  await expect(area.bottom - area.top).toBeLessThanOrEqual(height + 1);
  await expect(
    Math.abs((area.left + area.right) / 2 - (box.left + box.width / 2)),
  ).toBeLessThanOrEqual(1);
  await expect(
    Math.abs((area.top + area.bottom) / 2 - (box.top + box.height / 2)),
  ).toBeLessThanOrEqual(1);
}

const withRoom: NonNullable<Story['decorators']> = [
  (story) => <div className="p-6">{story()}</div>,
];

export const Phone: Story = {
  globals: viewport('phone'),
  tags: ['hit-area'],
  decorators: withRoom,
  play: async ({ canvas }) => {
    const toggle = canvas.getByRole('switch');
    await expectHitArea(toggle, 44);
    await expectRealHitArea(toggle, 44, 44);
  },
};

export const Tablet: Story = {
  globals: viewport('tablet'),
  tags: ['hit-area'],
  decorators: withRoom,
  play: Phone.play,
};

export const Desktop: Story = {
  globals: viewport('desktop'),
  tags: ['touch', 'hit-area'],
  decorators: withRoom,
  play: async ({ canvas }) => {
    const toggle = canvas.getByRole('switch');
    if (IS_TOUCH) {
      await expectHitArea(toggle, 44);
      await expectRealHitArea(toggle, 44, 44);
    } else {
      await expect(getComputedStyle(toggle, '::after').content).toBe('none');
      await expectRealHitArea(toggle, 44, 24);
    }
  },
};
