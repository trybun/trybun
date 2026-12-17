import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';
import { expectFocusIndicatorInForcedColours } from '../../.storybook/forced-colours.js';
import { expect } from 'storybook/test';
import { desktopSize } from '../../.storybook/touch.js';
import { viewport } from '../../.storybook/viewports.js';
import { Button } from './button.js';
import { Checkbox } from './checkbox.js';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
  FormError,
} from './field.js';
import { Input } from './input.js';
import { PasswordInput } from './password-input.js';
import { RadioGroup, RadioGroupItem } from './radio-group.js';
import { Switch } from './switch.js';

const meta = {
  title: 'Components/Field',
  component: Field,
  decorators: [(story) => <div className="max-w-sm">{story()}</div>],
  render: (args) => (
    <Field {...args}>
      <FieldLabel>E-mail address</FieldLabel>
      <Input type="email" autoComplete="email" defaultValue="anna@example.com" />
      <FieldDescription>Used for signing in and notifications.</FieldDescription>
    </Field>
  ),
} satisfies Meta<typeof Field>;

export default meta;

type Story = StoryObj<typeof meta>;
type Args = ComponentProps<typeof Field>;

// The label and the description are linked to the input without IDs written by hand.
export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole('textbox', { name: 'E-mail address' });
    await expect(input).toHaveAccessibleDescription('Used for signing in and notifications.');
    await expect(input).not.toHaveAttribute('aria-invalid');
    await userEvent.click(canvas.getByText('E-mail address'));
    await expect(input).toHaveFocus();
  },
};

// `invalid` and `FieldError` come from the form library (e.g. `fieldState` of React Hook Form).
export const Invalid: Story = {
  args: { invalid: true },
  render: (args) => (
    <Field {...args}>
      <FieldLabel>E-mail address</FieldLabel>
      <Input type="email" defaultValue="anna@" />
      <FieldDescription>Used for signing in and notifications.</FieldDescription>
      <FieldError errors={[{ message: 'Enter a valid e-mail address.' }]} />
    </Field>
  ),
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox', { name: 'E-mail address' });
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(input).toHaveAccessibleDescription(
      'Used for signing in and notifications. Enter a valid e-mail address.',
    );
    // No live region (#591): the error is read with the field, through its description.
    await expect(canvas.queryByRole('alert')).not.toBeInTheDocument();
  },
};

// Several distinct errors become a list; duplicates are shown once.
export const SeveralErrors: Story = {
  args: { invalid: true },
  render: (args) => (
    <Field {...args}>
      <FieldLabel>Password</FieldLabel>
      <PasswordInput defaultValue="abc" />
      <FieldError
        errors={[
          { message: 'Use at least 12 characters.' },
          { message: 'Use at least one digit.' },
          { message: 'Use at least one digit.' },
          undefined,
        ]}
      />
    </Field>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('listitem')).toHaveLength(2);
  },
};

// Without errors the error element is not rendered and the input is not marked invalid.
export const NoErrors: Story = {
  render: (args) => (
    <Field {...args}>
      <FieldLabel>Display name</FieldLabel>
      <Input defaultValue="Anna Nowak" />
      <FieldError errors={[undefined]} />
    </Field>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-slot="field-error"]')).toBeNull();
  },
};

// The error of a whole form after a refused submit takes focus, so a screen reader reads it and
// the keyboard continues from it; it is no live region, which would read it twice (#591).
export const FormRefused: Story = {
  render: () => (
    <form className="flex flex-col gap-3">
      <Field>
        <FieldLabel>Project name</FieldLabel>
        <Input defaultValue="Support" />
      </Field>
      <FormError>The project was changed by someone else. Reload it and try again.</FormError>
    </form>
  ),
  play: async ({ canvas }) => {
    const error = canvas
      .getByText(/changed by someone else/)
      .closest<HTMLElement>('[data-slot="form-error"]')!;
    await expect(error).toHaveFocus();
    // The error line of a field and a control, with the icon (§18 situation map, question 25).
    await expect(error.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    await expect(error).toHaveAttribute('tabindex', '-1');
    await expect(canvas.queryByRole('alert')).not.toBeInTheDocument();
    // The error shows the focus it takes, also where the ring is gone.
    expectFocusIndicatorInForcedColours(error);
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox', { name: 'E-mail address' })).toBeDisabled();
  },
};

export const Responsive: Story = {
  args: { orientation: 'responsive' },
  render: (args) => (
    <FieldGroup>
      <Field {...args}>
        <FieldContent>
          <FieldLabel>Display name</FieldLabel>
          <FieldDescription>Shown to other people.</FieldDescription>
        </FieldContent>
        <Input defaultValue="Anna Nowak" />
      </Field>
    </FieldGroup>
  ),
};

// Outside a `Field`, the caller links the error to its group with `id` and `aria-describedby`, as
// GOV.UK does for radios (#591).
export const FieldSetError: Story = {
  render: (args) => (
    <FieldSet aria-describedby="language-error">
      <FieldLegend variant="label">Language</FieldLegend>
      <FieldDescription>Used for the texts and e-mails of your account.</FieldDescription>
      <Field {...args}>
        <FieldLabel>Language code</FieldLabel>
        <Input defaultValue="xx" />
      </Field>
      <FieldError id="language-error">Choose a supported language.</FieldError>
    </FieldSet>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('group', { name: 'Language' })).toHaveAccessibleDescription(
      'Choose a supported language.',
    );
    await expect(canvas.queryByRole('alert')).not.toBeInTheDocument();
  },
};

/** A form like the first-run wizard: grouped fields, a fieldset with a legend and a separator. */
const form = (args: Args) => (
  <form onSubmit={(event) => event.preventDefault()}>
    <FieldGroup>
      <FieldSet>
        <FieldLegend>Administrator</FieldLegend>
        <FieldDescription>The first account of this installation.</FieldDescription>
        <FieldGroup>
          <Field {...args}>
            <FieldLabel>Display name</FieldLabel>
            <Input autoComplete="name" />
          </Field>
          <Field {...args}>
            <FieldLabel>E-mail address</FieldLabel>
            <Input type="email" autoComplete="email" />
          </Field>
          <Field {...args} invalid>
            <FieldLabel>Password</FieldLabel>
            <PasswordInput autoComplete="new-password" />
            <FieldError>The password is too short.</FieldError>
          </Field>
        </FieldGroup>
      </FieldSet>
      <FieldSeparator>Defaults</FieldSeparator>
      <Field {...args}>
        <FieldTitle>Time zone</FieldTitle>
        <FieldDescription>Europe/Warsaw, changed in .env.</FieldDescription>
      </Field>
      <Field {...args} orientation="horizontal">
        <Button type="submit">Create account</Button>
      </Field>
    </FieldGroup>
  </form>
);

export const Form: Story = {
  render: form,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('group', { name: 'Administrator' })).toBeInTheDocument();
    await expect(canvas.getByRole('textbox', { name: 'Display name' })).toBeInTheDocument();
    await expect(canvas.getByLabelText('Password')).toHaveAccessibleDescription(
      'The password is too short.',
    );
  },
};

// Fields are 44 px high with 16 px text on phones and tablets, so iOS does not zoom in (§2.9).
export const Phone: Story = {
  render: form,
  globals: viewport('phone'),
  play: async ({ canvas }) => {
    for (const input of [
      canvas.getByRole('textbox', { name: 'Display name' }),
      canvas.getByRole('textbox', { name: 'E-mail address' }),
      canvas.getByLabelText('Password'),
    ]) {
      await expect(input.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
      await expect(getComputedStyle(input).fontSize).toBe('16px');
    }
    for (const button of canvas.getAllByRole('button')) {
      await expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    }
  },
};

export const Tablet: Story = { render: form, globals: viewport('tablet'), play: Phone.play };

export const Desktop: Story = { render: form, globals: viewport('desktop') };

// A row of a checkbox, a radio button or a switch with its label is as high as a touch target on
// touch (44 px), so the 44 px hit area of the control stays in its own row and the rows of a list
// do not share it; with a precise pointer on desktop it keeps its compact height (§2.9, #670). A
// row inside a choice card is left alone, as the card is the target and takes that height itself.
const controlRows = () => (
  <FieldGroup>
    <FieldSet>
      <FieldLegend variant="label">Revisions to delete</FieldLegend>
      {['Monday', 'Tuesday'].map((day) => (
        <Field key={day} orientation="horizontal">
          <Checkbox />
          <FieldLabel>{day}</FieldLabel>
        </Field>
      ))}
    </FieldSet>
    <RadioGroup aria-label="Notify">
      <Field orientation="horizontal">
        <RadioGroupItem value="everyone" />
        <FieldLabel>Everyone</FieldLabel>
      </Field>
    </RadioGroup>
    <Field orientation="horizontal">
      <Switch />
      <FieldLabel>Hide events</FieldLabel>
    </Field>
    <FieldLabel>
      <Field orientation="horizontal" data-testid="card-row">
        <Checkbox />
        <FieldTitle>Assign to me</FieldTitle>
      </Field>
    </FieldLabel>
  </FieldGroup>
);

async function expectControlRows(canvasElement: HTMLElement, height: number) {
  const controls = [
    ...canvasElement.querySelectorAll('[role=checkbox], [role=radio], [role=switch]'),
  ].filter((control) => !control.closest('[data-slot=field-label]'));
  await expect(controls).toHaveLength(4);
  for (const control of controls) {
    const row = control.closest('[data-slot=field]');
    await expect(row && getComputedStyle(row).minHeight).toBe(`${height}px`);
  }
  const row = canvasElement.querySelector('[data-testid=card-row]');
  await expect(row && getComputedStyle(row).minHeight).toBe('auto');
  // The card itself is the target, as high as a touch target.
  const card = row?.closest('[data-slot=field-label]');
  await expect(card && getComputedStyle(card).minHeight).toBe(`${height}px`);
}

export const ControlRowsPhone: Story = {
  render: controlRows,
  globals: viewport('phone'),
  play: async ({ canvasElement }) => {
    await expectControlRows(canvasElement, 44);
  },
};

export const ControlRowsTablet: Story = {
  render: controlRows,
  globals: viewport('tablet'),
  play: ControlRowsPhone.play,
};

export const ControlRowsDesktop: Story = {
  render: controlRows,
  globals: viewport('desktop'),
  tags: ['touch'],
  play: async ({ canvasElement }) => {
    await expectControlRows(canvasElement, desktopSize(0));
  },
};
