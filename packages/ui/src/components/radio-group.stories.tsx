import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import type { ComponentProps } from 'react';
import { desktopSize, expectHitArea, expectRealHitArea, withRoom } from '../../.storybook/touch.js';
import { viewport } from '../../.storybook/viewports.js';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from './field.js';
import { RadioGroup, RadioGroupItem } from './radio-group.js';

const PEOPLE = [
  { value: 'anna', name: 'Anna Nowak', login: '@anowak' },
  { value: 'jan', name: 'Jan Kowalski', login: '@jkowalski' },
];

/** A group named by its legend, with one row of a radio button and its label per option. */
function notifyGroup(labels: readonly string[]) {
  return function NotifyGroup(args: ComponentProps<typeof RadioGroup>) {
    return (
      <FieldSet>
        <FieldLegend variant="label">Notify</FieldLegend>
        <RadioGroup {...args}>
          {labels.map((label) => (
            <Field key={label} orientation="horizontal">
              <RadioGroupItem value={label} />
              <FieldLabel>{label}</FieldLabel>
            </Field>
          ))}
        </RadioGroup>
      </FieldSet>
    );
  };
}

const meta = {
  title: 'Components/RadioGroup',
  component: RadioGroup,
  args: { onValueChange: fn() },
  render: notifyGroup(['Everyone', 'Only me']),
} satisfies Meta<typeof RadioGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const option = canvas.getByRole('radio', { name: 'Only me' });
    await expect(option).not.toBeChecked();
    await userEvent.click(canvas.getByText('Only me'));
    await expect(args.onValueChange).toHaveBeenCalledWith('Only me', expect.anything());
    await expect(option).toBeChecked();
  },
};

// The dot of the checked option is drawn by a border, which forced colours keep – a background
// is removed there – and in a colour that is not the one of the circle around it (§13.4). The
// test runs in every mode, the forced colours among them.
export const Checked: Story = {
  args: { defaultValue: 'Everyone' },
  play: async ({ canvas }) => {
    const checked = canvas.getByRole('radio', { name: 'Everyone' });
    await expect(checked).toBeChecked();
    const dot = checked.querySelector('[data-slot="radio-group-indicator"] > span');
    const style = getComputedStyle(dot!);
    await expect(style.borderTopStyle).toBe('solid');
    await expect(style.borderTopWidth).toBe('4px');
    await expect(style.width).toBe('8px');
    await expect(style.borderTopColor).not.toBe(getComputedStyle(checked).backgroundColor);
    await expect(
      canvas
        .getByRole('radio', { name: 'Only me' })
        .querySelector('[data-slot="radio-group-indicator"]'),
    ).toBeNull();
  },
};

export const Keyboard: Story = {
  args: { defaultValue: 'Everyone' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}');
    await expect(canvas.getByRole('radio', { name: 'Only me' })).toBeChecked();
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas }) => {
    for (const option of canvas.getAllByRole('radio')) {
      await expect(option).toHaveAttribute('aria-disabled', 'true');
    }
  },
};

export const Invalid: Story = {
  render: (args) => (
    <FieldSet>
      <FieldLegend variant="label">Notify</FieldLegend>
      <RadioGroup {...args}>
        {['Everyone', 'Only me'].map((label) => (
          <Field key={label} orientation="horizontal" invalid>
            <RadioGroupItem value={label} aria-invalid />
            <FieldLabel>{label}</FieldLabel>
          </Field>
        ))}
      </RadioGroup>
    </FieldSet>
  ),
  play: async ({ canvas }) => {
    for (const option of canvas.getAllByRole('radio')) {
      await expect(option).toHaveAttribute('aria-invalid', 'true');
    }
  },
};

/** Choice cards: the whole card is the label and the hit area. */
export const ChoiceCards: Story = {
  render: (args) => (
    <FieldSet>
      <FieldLegend variant="label">Person</FieldLegend>
      <RadioGroup {...args}>
        {PEOPLE.map((person) => (
          <FieldLabel key={person.value}>
            <Field orientation="horizontal">
              <RadioGroupItem value={person.value} />
              <FieldContent>
                <FieldTitle>{person.name}</FieldTitle>
                <FieldDescription>{person.login}</FieldDescription>
              </FieldContent>
            </Field>
          </FieldLabel>
        ))}
      </RadioGroup>
    </FieldSet>
  ),
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByText('@jkowalski'));
    await expect(args.onValueChange).toHaveBeenCalledWith('jan', expect.anything());
    await expect(canvas.getByRole('radio', { name: /Jan Kowalski/ })).toBeChecked();
  },
};

// The card shows the focus; the radio inside draws no ring of its own (#177).
export const ChoiceCardsKeyboard: Story = {
  // Its test reads colours as they are written, which forced colours replace.
  tags: ['authored-colours'],
  ...ChoiceCards,
  args: { defaultValue: 'anna' },
  play: async ({ canvas, userEvent }) => {
    const radio = canvas.getByRole('radio', { name: /Anna Nowak/ });
    await userEvent.tab();
    await expect(radio).toHaveFocus();
    const card = radio.closest('label');
    await expect(card).not.toBeNull();
    // The focused card is checked, and its Teal border already marks the choice, so the focus ring
    // stands apart: 2 px after a 2 px gap in the background colour (§13.4, #586).
    await expect(getComputedStyle(card!).boxShadow).toMatch(
      /rgb\(\d+, \d+, \d+\) 0px 0px 0px 2px, rgb\(\d+, \d+, \d+\) 0px 0px 0px 4px/,
    );
    // Every layer of the radio's shadow (offset and ring) is transparent or zero-width.
    await expect(getComputedStyle(radio).boxShadow).not.toMatch(
      /rgb\(\d+, \d+, \d+\) 0px 0px 0px [1-9]/,
    );
  },
};

// The hit area of the circle is 44 px on phones and tablets (§2.9) and 24 px on a desktop with a
// precise pointer, so an unlabelled radio button meets WCAG 2.5.8 by its size (#658), centred on
// the circle and taking pointer events (#673). These stories show one radio button: in a group of
// rows closer than 44 px the next row takes part of the area on touch, which #670 decides.
const renderOne = notifyGroup(['Everyone']);

export const Phone: Story = {
  render: renderOne,
  globals: viewport('phone'),
  tags: ['hit-area'],
  decorators: [withRoom],
  play: async ({ canvas }) => {
    const radio = canvas.getByRole('radio', { name: 'Everyone' });
    await expectHitArea(radio, 44);
    await expectRealHitArea(radio, 44, 44);
  },
};

export const Tablet: Story = {
  render: renderOne,
  globals: viewport('tablet'),
  tags: ['hit-area'],
  decorators: [withRoom],
  play: Phone.play,
};

export const Desktop: Story = {
  render: renderOne,
  globals: viewport('desktop'),
  tags: ['touch', 'hit-area'],
  decorators: [withRoom],
  play: async ({ canvas }) => {
    const radio = canvas.getByRole('radio', { name: 'Everyone' });
    await expectHitArea(radio, desktopSize(24));
    await expectRealHitArea(radio, desktopSize(24), desktopSize(24));
  },
};
