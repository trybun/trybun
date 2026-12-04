import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { desktopSize, expectHitArea, expectRealHitArea, withRoom } from '../../.storybook/touch.js';
import { viewport } from '../../.storybook/viewports.js';
import { Checkbox } from './checkbox.js';
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from './field.js';

const meta = {
  title: 'Components/Checkbox',
  component: Checkbox,
  args: { onCheckedChange: fn() },
  render: (args) => (
    <Field orientation="horizontal">
      <Checkbox {...args} />
      <FieldLabel>Assign to me</FieldLabel>
    </Field>
  ),
} satisfies Meta<typeof Checkbox>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const checkbox = canvas.getByRole('checkbox', { name: 'Assign to me' });
    await expect(checkbox).not.toBeChecked();
    await userEvent.click(canvas.getByText('Assign to me'));
    await expect(args.onCheckedChange).toHaveBeenCalledWith(true, expect.anything());
    await expect(checkbox).toBeChecked();
  },
};

export const Checked: Story = {
  args: { defaultChecked: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('checkbox')).toBeChecked();
  },
};

export const Keyboard: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await userEvent.keyboard(' ');
    await expect(canvas.getByRole('checkbox')).toBeChecked();
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('checkbox')).toHaveAttribute('aria-disabled', 'true');
  },
};

export const Invalid: Story = {
  render: (args) => (
    <Field orientation="horizontal" invalid>
      <Checkbox {...args} aria-invalid />
      <FieldLabel>Accept the terms</FieldLabel>
    </Field>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('checkbox')).toHaveAttribute('aria-invalid', 'true');
  },
};

/** A choice card: the whole card is the label and the hit area. */
export const ChoiceCard: Story = {
  render: (args) => (
    <FieldLabel>
      <Field orientation="horizontal">
        <Checkbox {...args} />
        <FieldContent>
          <FieldTitle>Assign to me</FieldTitle>
          <FieldDescription>You can change the assignee later.</FieldDescription>
        </FieldContent>
      </Field>
    </FieldLabel>
  ),
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByText('You can change the assignee later.'));
    await expect(args.onCheckedChange).toHaveBeenCalledWith(true, expect.anything());
    await expect(canvas.getByRole('checkbox', { name: /Assign to me/ })).toBeChecked();
  },
};

// The hit area of the box is 44 px on phones and tablets (§2.9) and 24 px on a desktop with a
// precise pointer, so an unlabelled checkbox meets WCAG 2.5.8 by its size (#658), centred on the
// box and taking pointer events (#673).
export const Phone: Story = {
  globals: viewport('phone'),
  tags: ['hit-area'],
  decorators: [withRoom],
  play: async ({ canvas }) => {
    const box = canvas.getByRole('checkbox', { name: 'Assign to me' });
    await expectHitArea(box, 44);
    await expectRealHitArea(box, 44, 44);
  },
};

export const Tablet: Story = {
  globals: viewport('tablet'),
  tags: ['hit-area'],
  decorators: [withRoom],
  play: Phone.play,
};

export const Desktop: Story = {
  globals: viewport('desktop'),
  tags: ['touch', 'hit-area'],
  decorators: [withRoom],
  play: async ({ canvas }) => {
    const box = canvas.getByRole('checkbox', { name: 'Assign to me' });
    await expectHitArea(box, desktopSize(24));
    await expectRealHitArea(box, desktopSize(24), desktopSize(24));
  },
};
