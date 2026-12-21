import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';
import { tokenColor } from '../../.storybook/colours.js';
import { checkForcedColoursNow } from '../../.storybook/forced-colours.js';
import { expect, screen, waitFor } from 'storybook/test';
import { desktopSize, expectItemSize } from '../../.storybook/touch.js';
import { viewport } from '../../.storybook/viewports.js';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from './select.js';

const PRIORITIES = [
  { value: 'low', label: 'Low' },
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

const meta = {
  title: 'Components/Select',
  component: Select,
  args: { items: PRIORITIES },
  render: (args: ComponentProps<typeof Select>) => (
    <Select {...args}>
      <SelectTrigger aria-label="Priority" className="w-48">
        <SelectValue placeholder="Choose a priority" />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>Priority</SelectLabel>
          {PRIORITIES.slice(0, 3).map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
        <SelectSeparator />
        <SelectItem value="urgent">Urgent</SelectItem>
      </SelectContent>
    </Select>
  ),
} satisfies Meta<typeof Select>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('combobox', { name: 'Priority' }));
    await userEvent.click(await screen.findByRole('option', { name: 'High' }));
    await expect(canvas.getByRole('combobox', { name: 'Priority' })).toHaveTextContent('High');
    // Base UI drops `aria-controls` from the trigger as soon as the popup closes, but the listbox
    // stays mounted until it unmounts after the close. Without that link axe no longer treats it
    // as the combobox popup and reports the unnamed listbox (`aria-input-field-name`, #288), so
    // the accessibility check waits for the closed state.
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
  },
};

export const WithValue: Story = { args: { defaultValue: 'normal' } };

// A choice that saves on selection while it is saved (§18 situation map, A1): the trigger stays
// enabled with the new value, and a spinner fades in beside the chevron only after about 1 s.
export const Pending: Story = {
  args: { defaultValue: 'high' },
  render: (args: ComponentProps<typeof Select>) => (
    <Select {...args}>
      <SelectTrigger aria-label="Priority" className="w-48" pending>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {PRIORITIES.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  ),
  play: async ({ canvas, canvasElement }) => {
    const trigger = canvas.getByRole('combobox', { name: 'Priority' });
    await expect(trigger).toBeEnabled();
    await expect(trigger).toHaveTextContent('High');
    const spinner = canvasElement.querySelector<HTMLElement>('[data-slot="select-pending"]')!;
    await expect(spinner).toHaveAttribute('aria-hidden', 'true');
    // Hidden at first: a faster change needs no sign (NN/g), then it shows.
    await expect(getComputedStyle(spinner).opacity).toBe('0');
    await waitFor(() => expect(getComputedStyle(spinner).opacity).toBe('1'), { timeout: 3000 });
  },
};

export const Disabled: Story = { args: { disabled: true, defaultValue: 'normal' } };

// A trigger that takes no choice while another action runs but keeps the focus (§18.5; the bulk
// bar of the tickets): its border and chevron are dimmed to 80 %, its text is not, so the muted
// placeholder keeps 4.5:1 (amendment of ADR 0018).
export const Unavailable: Story = {
  render: (args: ComponentProps<typeof Select>) => (
    <Select {...args}>
      <SelectTrigger aria-label="Priority" aria-disabled className="w-48">
        <SelectValue placeholder="Priority" />
      </SelectTrigger>
      <SelectContent>
        {PRIORITIES.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  ),
  play: async ({ canvas, canvasElement }) => {
    const trigger = canvas.getByRole('combobox', { name: 'Priority' });
    await expect(trigger).toHaveAttribute('tabindex', '0');
    await expect(getComputedStyle(trigger).opacity).toBe('1');
    const chevron = canvasElement.querySelector<SVGElement>('[data-slot="select-trigger"] > svg')!;
    await expect(getComputedStyle(chevron).opacity).toBe('0.8');
    // Its placeholder keeps the muted text colour, whose 4.5:1 the token tests check.
    const placeholder = canvasElement.querySelector<HTMLElement>('[data-slot="select-value"]')!;
    await expect(getComputedStyle(placeholder).color).toBe(tokenColor('--muted-foreground'));
    await expect(getComputedStyle(trigger).borderColor).toBe(tokenColor('--input-unavailable'));
  },
};

export const Open: Story = { args: { defaultOpen: true, defaultValue: 'normal' } };

const MANY = Array.from({ length: 40 }, (_, index) => ({
  value: `option-${index + 1}`,
  label: `Option ${index + 1}`,
}));

// A list longer than the screen scrolls, and the arrow keys bring the highlighted option to the
// edge of what is shown. Its mark in forced colours, an outline, is inside the option, so the
// edge cannot cut it off (§13.4); the run in forced colours checks it at every step.
export const LongList: Story = {
  args: { items: MANY },
  render: (args) => (
    <Select {...args}>
      <SelectTrigger aria-label="Option" className="w-48">
        <SelectValue placeholder="Choose an option" />
      </SelectTrigger>
      <SelectContent>
        {MANY.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  ),
  play: async ({ canvas, userEvent }) => {
    canvas.getByRole('combobox', { name: 'Option' }).focus();
    await userEvent.keyboard('{ArrowDown}');
    const listbox = await screen.findByRole('listbox');
    for (let step = 0; step < 30; step += 1) {
      await userEvent.keyboard('{ArrowDown}');
      await waitFor(() => expect(listbox.querySelector('[data-highlighted]')).not.toBeNull());
      checkForcedColoursNow();
    }
  },
};

// The trigger and the options are 44 px high on phones and tablets (§2.9).
export const Phone: Story = {
  args: Open.args,
  globals: viewport('phone'),
  play: async () => {
    // The open list hides the rest of the page from assistive technology, so by its slot.
    const trigger = document.querySelector('[data-slot="select-trigger"]');
    await expect(trigger?.getBoundingClientRect().height).toBe(44);
    await expectItemSize(await screen.findAllByRole('option'), 44);
  },
};

export const Tablet: Story = { args: Open.args, globals: viewport('tablet'), play: Phone.play };

// The trigger has the size of the token `control`, the options that of the token `menu-item`.
export const Desktop: Story = {
  args: Open.args,
  globals: viewport('desktop'),
  tags: ['touch'],
  play: async () => {
    const size = desktopSize(32);
    const trigger = document.querySelector('[data-slot="select-trigger"]');
    await expect(trigger?.getBoundingClientRect().height).toBe(size);
    await expectItemSize(await screen.findAllByRole('option'), size);
  },
};
