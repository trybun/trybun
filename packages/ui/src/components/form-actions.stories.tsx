import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { Button } from './button.js';
import { FormActions } from './form-actions.js';
import { SavedMessage } from './saved-message.js';

const meta = {
  title: 'Components/FormActions',
  component: FormActions,
  render: (args) => (
    <FormActions {...args}>
      <Button className="w-full md:w-fit">Save</Button>
      <SavedMessage message="Saved" />
    </FormActions>
  ),
} satisfies Meta<typeof FormActions>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Finds the message, not the same text in the live region of the page. */
const SAVED = { selector: '[data-slot="saved-message"]' };

// From `md` the message stands after Save, in one row, 12 px away.
export const Desktop: Story = {
  globals: viewport('desktop'),
  play: async ({ canvas }) => {
    const save = canvas.getByRole('button', { name: 'Save' }).getBoundingClientRect();
    const message = canvas.getByText('Saved', SAVED).getBoundingClientRect();
    await expect(message.left - save.right).toBe(12);
    await expect(
      Math.abs(message.top + message.height / 2 - (save.top + save.height / 2)),
    ).toBeLessThan(1);
  },
};

// On a phone Save is full width and the message stands under it, 8 px away.
export const Phone: Story = {
  globals: viewport('phone'),
  play: async ({ canvas }) => {
    const save = canvas.getByRole('button', { name: 'Save' }).getBoundingClientRect();
    const message = canvas.getByText('Saved', SAVED).getBoundingClientRect();
    await expect(message.top - save.bottom).toBe(8);
    await expect(message.left).toBe(save.left);
  },
};

export const Tablet: Story = { globals: viewport('tablet') };
