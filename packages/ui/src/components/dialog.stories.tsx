import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';
import { expect, screen, waitFor, within } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { Button } from './button.js';
import {
  Dialog,
  DialogCancel,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './dialog.js';

const meta = {
  title: 'Components/Dialog',
  component: Dialog,
  render: (args: ComponentProps<typeof Dialog>) => (
    <Dialog {...args}>
      <DialogTrigger render={<Button variant="outline" />}>Close ticket</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Close the ticket?</DialogTitle>
          <DialogDescription>
            The customer is notified and can reopen the ticket within 14 days.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogCancel>Cancel</DialogCancel>
          <DialogClose render={<Button />}>Close ticket</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
} satisfies Meta<typeof Dialog>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Close ticket' }));
    const dialog = await screen.findByRole('dialog', { name: 'Close the ticket?' });
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
  },
};

export const Open: Story = { args: { defaultOpen: true } };

export const Polish: Story = {
  args: { defaultOpen: true },
  globals: { locale: 'pl' },
  play: async () => {
    await expect(await screen.findByRole('button', { name: 'Zamknij' })).toBeInTheDocument();
  },
};

// A bottom sheet on phones, a centered dialog from tablets on (§2.9).
export const Phone: Story = {
  args: { defaultOpen: true },
  globals: viewport('phone'),
  play: async () => {
    const dialog = await screen.findByRole('dialog');
    await waitFor(async () => {
      const { bottom, width } = dialog.getBoundingClientRect();
      await expect(Math.round(bottom)).toBe(window.innerHeight);
      await expect(width).toBe(window.innerWidth);
    });
  },
};

export const Tablet: Story = {
  args: { defaultOpen: true },
  globals: viewport('tablet'),
  play: async () => {
    const dialog = await screen.findByRole('dialog');
    await waitFor(async () => {
      const { top, bottom } = dialog.getBoundingClientRect();
      await expect(Math.round(top)).toBe(Math.round(window.innerHeight - bottom));
    });
  },
};

// A title with a long word, e.g. an e-mail address, wraps within the bottom sheet of a phone.
export const LongTitle: Story = {
  args: { defaultOpen: true },
  globals: viewport('phone'),
  render: (args: ComponentProps<typeof Dialog>) => (
    <Dialog {...args}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Move anna.kowalska-nowakowska@customer.example.com to this organization?
          </DialogTitle>
          <DialogDescription>
            This person already belongs to another organization.
          </DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  ),
  play: async () => {
    const dialog = await screen.findByRole('dialog');
    await waitFor(async () => {
      await expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth);
    });
  },
};

export const Desktop: Story = { args: { defaultOpen: true }, globals: viewport('desktop') };

// While the change it sent is on its way, a dialog cannot be closed (§18 situation map, question
// 22): Cancel and the close button take no press but keep the focus, and Escape and a press outside
// are ignored – so a refusal always has the dialog to show it in.
export const Busy: Story = {
  args: { defaultOpen: true, isBusy: true },
  play: async ({ userEvent }) => {
    const dialog = await screen.findByRole('dialog', { name: 'Close the ticket?' });
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' });
    const close = within(dialog).getByRole('button', { name: 'Close' });
    await expect(cancel).toHaveAttribute('aria-disabled', 'true');
    await expect(close).toHaveAttribute('aria-disabled', 'true');
    cancel.focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('{Escape}');
    await expect(cancel).toHaveFocus();
    // A press on the backdrop, outside the dialog.
    await userEvent.click(document.querySelector<HTMLElement>('[data-slot="dialog-overlay"]')!);
    await expect(screen.getByRole('dialog')).toBe(dialog);
  },
};
