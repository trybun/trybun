import type { Meta, StoryObj } from '@storybook/react-vite';
import { useRef, useState } from 'react';
import { expect, fn, screen, waitFor, within } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { Announcer } from './announcer.js';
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

// Open while it is rendered: an `alertdialog` (APG) with the question, the explanation and the two
// answers, the focus first on Cancel, the least destructive answer (§18 situation map, question 21).
export const Default: Story = {
  play: async ({ args, userEvent }) => {
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Remove Ada Admin from the project?',
    });
    await expect(dialog).toHaveAccessibleDescription(
      'Ada loses access to the tickets of the project.',
    );
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus(),
    );
    // The two answers only: no close button in the corner (question 27).
    await expect(within(dialog).getAllByRole('button')).toHaveLength(2);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));
    await expect(args.onConfirm).toHaveBeenCalledTimes(1);
    // Confirming does not close it: the caller closes it when the change has been made.
    await expect(args.onClose).not.toHaveBeenCalled();
  },
};

// Cancel and the Escape key answer "no".
export const Cancelled: Story = {
  play: async ({ args, userEvent }) => {
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(args.onClose).toHaveBeenCalledTimes(1));
    await expect(args.onConfirm).not.toHaveBeenCalled();
  },
};

// A press outside does not answer: a confirmation asks for one of its two answers.
export const NotClosedByAnOutsidePress: Story = {
  play: async ({ args, userEvent }) => {
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(document.body);
    await expect(screen.getByRole('alertdialog')).toBe(dialog);
    await expect(args.onClose).not.toHaveBeenCalled();
  },
};

export const ClosedWithEscape: Story = {
  play: async ({ args, userEvent }) => {
    await screen.findByRole('alertdialog');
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
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete the project?' });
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

/** The live region of the page, which the root layout renders (`Announcer`). */
const announcer = () => document.querySelector<HTMLElement>('[data-slot="announcer"]');

// While the change is made, the confirmation is a pending `Button` (§18.5): its label stays, a
// spinner stands before it, it keeps the focus and takes no second press, and what is under way
// goes to the announcer of the page – which Base UI leaves outside the `aria-hidden` of the dialog.
// The dialog cannot be closed then (§18 situation map, question 22): Cancel takes no press but
// keeps the focus, and Escape is ignored.
export const Pending: Story = {
  render: (args) => {
    function Place() {
      const [isPending, setIsPending] = useState(false);
      return (
        <>
          <Announcer />
          <ConfirmDialog
            {...args}
            isPending={isPending}
            pendingMessage="Removing…"
            onConfirm={() => {
              args.onConfirm();
              setIsPending(true);
            }}
          />
        </>
      );
    }
    return <Place />;
  },
  play: async ({ args, userEvent }) => {
    const dialog = await screen.findByRole('alertdialog');
    const confirm = within(dialog).getByRole('button', { name: 'Remove' });
    await expect(announcer()).toBeEmptyDOMElement();

    await userEvent.click(confirm);

    await expect(confirm).toHaveAttribute('aria-disabled', 'true');
    await expect(confirm).toBeEnabled();
    await expect(confirm).toHaveFocus();
    await expect(confirm).toHaveAccessibleName('Remove');
    await expect(confirm.querySelector('[data-slot="button-spinner"]')).not.toBeNull();
    await waitFor(() => expect(announcer()).toHaveTextContent('Removing…'));
    await expect(announcer()).not.toHaveAttribute('aria-hidden');
    // Neither a click nor a key confirms again.
    await userEvent.click(confirm);
    await userEvent.keyboard('{Enter}');
    await expect(args.onConfirm).toHaveBeenCalledTimes(1);
    // Cancel is reached and keeps the focus, but takes no press; Escape is ignored.
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' });
    await expect(cancel).toHaveAttribute('aria-disabled', 'true');
    await userEvent.tab({ shift: true });
    await expect(cancel).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('{Escape}');
    await expect(cancel).toHaveFocus();
    await expect(args.onClose).not.toHaveBeenCalled();
  },
};

// A refused change shows its error inside, with the error icon, and the error takes the focus; the
// dialog stays to try again (§18 situation map, C10 and question 25).
export const Refused: Story = {
  args: { error: 'Something went wrong. Try again later.' },
  play: async () => {
    const dialog = await screen.findByRole('alertdialog');
    const error = dialog.querySelector<HTMLElement>('[data-slot="form-error"]');
    await waitFor(() => expect(error).toHaveFocus());
    await expect(error).toHaveTextContent('Something went wrong. Try again later.');
    await expect(error?.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    await expect(within(dialog).getByRole('button', { name: 'Remove' })).toBeInTheDocument();
  },
};

// A change that can no longer be made – the invitation is no longer pending – says why and offers
// only Close.
export const RefusedForGood: Story = {
  args: { error: 'This invitation was already accepted or revoked.', canRetry: false },
  play: async ({ args, userEvent }) => {
    const dialog = await screen.findByRole('alertdialog');
    await expect(within(dialog).queryByRole('button', { name: 'Remove' })).toBeNull();
    await expect(within(dialog).queryByRole('button', { name: 'Cancel' })).toBeNull();
    // One Close: no close button in the corner besides it.
    const close = within(dialog).getByRole('button', { name: 'Close' });
    await userEvent.click(close);
    await waitFor(() => expect(args.onClose).toHaveBeenCalledTimes(1));
  },
};

export const ConfirmDisabled: Story = {
  args: { isConfirmDisabled: true },
  play: async () => {
    const dialog = await screen.findByRole('alertdialog');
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
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add member' })).toHaveFocus());
  },
};

/** An inline add form whose addition asks for a confirmation, as a move of a member does. */
function AddWithConfirmation({
  args,
  shouldFail = false,
}: {
  args: Story['args'];
  shouldFail?: boolean;
}) {
  const field = useRef<HTMLInputElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string | undefined>();
  return (
    <>
      <input ref={field} aria-label="E-mail address" />
      <button type="button" onClick={() => setIsOpen(true)}>
        Add member
      </button>
      {isOpen && (
        <ConfirmDialog
          {...args}
          title="Move ewa@acme.com to this organization?"
          confirmLabel="Move"
          cancelLabel="Cancel"
          successFocus={field}
          {...(error === undefined ? {} : { error })}
          onConfirm={(succeeded) => {
            if (shouldFail) {
              // A failed change: the dialog stays with the error, without `succeeded`.
              setError('Something went wrong. Try again later.');
              return;
            }
            succeeded();
            setIsOpen(false);
          }}
          onClose={() => {
            setError(undefined);
            setIsOpen(false);
          }}
        />
      )}
    </>
  );
}

// A confirmation whose outcome lives in another control gives it the focus (§18 situation map,
// the focus table): the field of an inline add form, which goes on.
export const FocusAfterConfirming: Story = {
  render: (args) => <AddWithConfirmation args={args} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Add member' }));
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Move' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    await waitFor(() =>
      expect(canvas.getByRole('textbox', { name: 'E-mail address' })).toHaveFocus(),
    );
  },
};

// A failed change keeps the dialog with its error; closed then, it returns the focus to the opener,
// never to the place of a success.
export const FailedWithSuccessFocus: Story = {
  render: (args) => <AddWithConfirmation args={args} shouldFail />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Add member' }));
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Move' }));
    await waitFor(() => expect(dialog.querySelector('[data-slot="form-error"]')).toHaveFocus());
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Add member' })).toHaveFocus());
  },
};

// Cancel and Escape still return to the opener.
export const CancelledWithSuccessFocus: Story = {
  render: (args) => <AddWithConfirmation args={args} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Add member' }));
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }),
    );
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Add member' })).toHaveFocus());

    await userEvent.click(canvas.getByRole('button', { name: 'Add member' }));
    await screen.findByRole('alertdialog');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Add member' })).toHaveFocus());
  },
};

// On a phone the answers are touch targets of 44 px and the dialog fits the screen.
export const Phone: Story = {
  globals: viewport('phone'),
  play: async () => {
    const dialog = await screen.findByRole('alertdialog');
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
