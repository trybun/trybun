import type { Meta, StoryObj } from '@storybook/react-vite';
import { useRef, useState } from 'react';
import { expect, fn, screen, waitFor, within } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { ConfirmDialog } from './confirm-dialog.js';

const meta = {
  title: 'Components/ConfirmDialog',
  component: ConfirmDialog,
  args: {
    title: 'Remove Ada Admin from the project?',
    description: 'Ada loses access to the tickets of the project.',
    confirmLabel: 'Remove',
    cancelLabel: 'Cancel',
    onConfirm: fn(),
    onClose: fn(),
  },
} satisfies Meta<typeof ConfirmDialog>;

export default meta;

type Story = StoryObj<typeof meta>;

// Open while it is rendered: the question, the explanation and the two answers.
export const Default: Story = {
  play: async ({ args, userEvent }) => {
    const dialog = await screen.findByRole('dialog', {
      name: 'Remove Ada Admin from the project?',
    });
    await expect(dialog).toHaveAccessibleDescription(
      'Ada loses access to the tickets of the project.',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));
    await expect(args.onConfirm).toHaveBeenCalledTimes(1);
    // Confirming does not close it: the caller closes it when the change has been made.
    await expect(args.onClose).not.toHaveBeenCalled();
  },
};

// Cancel and the Escape key answer "no".
export const Cancelled: Story = {
  play: async ({ args, userEvent }) => {
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(args.onClose).toHaveBeenCalledTimes(1));
    await expect(args.onConfirm).not.toHaveBeenCalled();
  },
};

export const ClosedWithEscape: Story = {
  play: async ({ args, userEvent }) => {
    await screen.findByRole('dialog');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(args.onClose).toHaveBeenCalledTimes(1));
    await expect(args.onConfirm).not.toHaveBeenCalled();
  },
};

// A change that destroys something has the destructive button; content can stand between the
// explanation and the answers.
export const Destructive: Story = {
  // Its test reads colours as they are written, which forced colours replace.
  tags: ['authored-colours'],
  args: {
    title: 'Delete the project?',
    description: undefined,
    confirmLabel: 'Delete project',
    isDestructive: true,
    children: <p className="type-body">All 12 tickets of the project are deleted with it.</p>,
  },
  play: async () => {
    const dialog = await screen.findByRole('dialog', { name: 'Delete the project?' });
    await expect(dialog).toHaveTextContent('All 12 tickets of the project are deleted with it.');
    // No explanation was given, so the dialog has none.
    await expect(dialog).not.toHaveAttribute('aria-describedby');
    // The destructive button: the danger colour, not the one of an ordinary confirmation.
    const confirm = within(dialog).getByRole('button', { name: 'Delete project' });
    const probe = document.createElement('span');
    probe.className = 'bg-destructive';
    document.body.append(probe);
    const danger = getComputedStyle(probe).backgroundColor;
    probe.className = 'bg-primary';
    const ordinary = getComputedStyle(probe).backgroundColor;
    probe.remove();
    await expect(getComputedStyle(confirm).backgroundColor).toBe(danger);
    await expect(danger).not.toBe(ordinary);
  },
};

// While the change is made, or while its condition is not met, it cannot be confirmed.
export const Pending: Story = {
  args: { isPending: true },
  play: async ({ args }) => {
    const dialog = await screen.findByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: 'Remove' });
    await expect(confirm).toBeDisabled();
    await expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeEnabled();
    // A press on the disabled button confirms nothing.
    confirm.click();
    await expect(args.onConfirm).not.toHaveBeenCalled();
  },
};

export const ConfirmDisabled: Story = {
  args: { isConfirmDisabled: true },
  play: async () => {
    const dialog = await screen.findByRole('dialog');
    await expect(within(dialog).getByRole('button', { name: 'Remove' })).toBeDisabled();
  },
};

// When the dialog closes, the focus goes where the caller says – the control that opened it may
// be gone by then (a removed row).
export const FocusAfterClosing: Story = {
  render: (args) => {
    function Place() {
      const target = useRef<HTMLButtonElement>(null);
      const [isOpen, setIsOpen] = useState(true);
      return (
        <>
          <button ref={target} type="button">
            Add member
          </button>
          {isOpen && (
            <ConfirmDialog
              {...args}
              finalFocus={target}
              onClose={() => {
                args.onClose();
                setIsOpen(false);
              }}
            />
          )}
        </>
      );
    }
    return <Place />;
  },
  play: async ({ userEvent }) => {
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add member' })).toHaveFocus());
  },
};

// On a phone the answers are touch targets of 44 px and the dialog fits the screen.
export const Phone: Story = {
  globals: viewport('phone'),
  play: async () => {
    const dialog = await screen.findByRole('dialog');
    for (const button of within(dialog).getAllByRole('button', { name: /Remove|Cancel/ })) {
      await expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    }
    await waitFor(() =>
      expect(dialog.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth),
    );
  },
};

export const Tablet: Story = { globals: viewport('tablet') };

export const Desktop: Story = { globals: viewport('desktop') };
