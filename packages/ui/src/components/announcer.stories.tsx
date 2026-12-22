import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, screen, waitFor } from 'storybook/test';
import { Announcer } from './announcer.js';
import { Button } from './button.js';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from './dialog.js';
import { announceChange } from './toast.js';

/** A dialog that says its change and closes, as Add member does; the focus returns to its opener. */
function AddMemberDemo() {
  const [isOpen, setIsOpen] = useState(false);
  const [count, setCount] = useState(0);
  return (
    <>
      <Announcer />
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger render={<Button />}>Add member</DialogTrigger>
        <DialogContent>
          <DialogTitle>Add a member</DialogTitle>
          <Button
            onClick={() => {
              announceChange(`Member ${count + 1} added`);
              setCount(count + 1);
              setIsOpen(false);
            }}
          >
            Add
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}

const meta = {
  title: 'Components/Announcer',
  component: AddMemberDemo,
} satisfies Meta<typeof AddMemberDemo>;

export default meta;

type Story = StoryObj<typeof meta>;

// A message written just before the focus moves is not heard (#809): the change a dialog made is
// said after the dialog has closed and given the focus back, also with its exit animation.
export const AfterADialogHasClosed: Story = {
  play: async ({ canvas, userEvent }) => {
    const region = document.querySelector<HTMLElement>('[data-slot="announcer"]')!;
    const opener = canvas.getByRole('button', { name: 'Add member' });
    const isFocusBackAtMessage: boolean[] = [];
    const observer = new MutationObserver(() => {
      isFocusBackAtMessage.push(document.activeElement === opener);
    });
    observer.observe(region, { childList: true });
    for (let time = 1; time <= 5; time += 1) {
      await userEvent.click(opener);
      await userEvent.click(await screen.findByRole('button', { name: 'Add' }));
      await waitFor(() => expect(region).toHaveTextContent(`Member ${time} added`));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    }
    observer.disconnect();
    await expect(isFocusBackAtMessage).toEqual(Array.from({ length: 5 }, () => true));
  },
};
