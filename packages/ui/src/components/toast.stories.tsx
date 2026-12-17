import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useState } from 'react';
import { expect, screen, waitFor, within } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { Announcer } from './announcer.js';
import { Button } from './button.js';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './dialog.js';
import { closeUndoToastIfShown, shownUndoToastId } from '../lib/undo-toast-state.js';
import { announceChange, createToastManager, toast, Toaster, undoToast } from './toast.js';

const TYPES = [
  { type: 'success', title: 'Ticket closed', description: 'TRY-42 was closed.' },
  { type: 'info', title: 'New comment', description: 'Anna replied to TRY-42.' },
  { type: 'warning', title: 'SLA at risk', description: 'TRY-42 is due in 30 minutes.' },
  { type: 'error', title: 'Not saved', description: 'The ticket was changed by someone else.' },
] as const;

/** A toast manager per story, so stories do not share toasts. */
function ToastDemo({ open = false }: { open?: boolean }) {
  const [manager] = useState(createToastManager);
  useEffect(() => {
    if (open) {
      for (const toast of TYPES) {
        manager.add({ ...toast, timeout: 0 });
      }
    }
  }, [manager, open]);
  return (
    <Toaster toastManager={manager}>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          onClick={() =>
            manager.add({
              type: 'success',
              title: 'Ticket closed',
              description: 'TRY-42 was closed.',
              actionProps: { children: 'Undo' },
            })
          }
        >
          Close ticket
        </Button>
      </div>
    </Toaster>
  );
}

const meta = {
  title: 'Components/Toast',
  component: ToastDemo,
} satisfies Meta<typeof ToastDemo>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Close ticket' }));
    await expect(await screen.findByText('TRY-42 was closed.')).toBeVisible();
    await expect(screen.getByRole('button', { name: 'Undo' })).toBeVisible();
    // Base UI hides the close button from screen readers until the toasts are expanded or focused;
    // keyboard users reach them with F6.
    await userEvent.click(screen.getByLabelText('Close notification'));
    await waitFor(() => expect(screen.queryByText('TRY-42 was closed.')).not.toBeInTheDocument());
  },
};

export const Types: Story = { args: { open: true } };

export const Polish: Story = {
  args: { open: true },
  globals: { locale: 'pl' },
  play: async () => {
    await expect((await screen.findAllByLabelText('Zamknij powiadomienie')).length).toBe(
      TYPES.length,
    );
  },
};

export const Phone: Story = { args: { open: true }, globals: viewport('phone') };

export const Tablet: Story = { args: { open: true }, globals: viewport('tablet') };

export const Desktop: Story = { args: { open: true }, globals: viewport('desktop') };

/** A tall toast behind a short one. */
function TallToastBehindDemo() {
  const [manager] = useState(createToastManager);
  useEffect(() => {
    manager.add({
      type: 'warning',
      title: 'SLA at risk',
      description:
        'TRY-42 is due in 30 minutes. Its customer is waiting for an answer, two comments are ' +
        'unread and the assignee is away until tomorrow, so someone else should take it over.',
      actionProps: { children: 'Assign' },
      timeout: 0,
    });
    manager.add({ type: 'success', title: 'Saved', timeout: 0 });
  }, [manager]);
  return <Toaster toastManager={manager} />;
}

// On phones the stack grows down from the top, over the page, so the content of a taller toast
// behind the frontmost one reached below the stack: invisible, it took the taps meant for the page
// there. It is cut at its toast's height (#730), so the points below the stack belong to the page.
// From the tablet breakpoint up the stack sits at the bottom edge and grows up.
export const TallToastBehindOnPhone: Story = {
  render: () => <TallToastBehindDemo />,
  globals: viewport('phone'),
  play: async () => {
    await screen.findByText('Saved');
    await waitFor(async () => {
      const toasts = [...document.querySelectorAll('[data-slot="toast"]')];
      await expect(toasts).toHaveLength(2);
      const bottom = Math.max(...toasts.map((toast) => toast.getBoundingClientRect().bottom));
      const { left, width } = toasts[0]!.getBoundingClientRect();
      const targets = [];
      for (let below = 4; below <= 120; below += 8) {
        targets.push(document.elementFromPoint(left + width / 2, bottom + below));
      }
      await expect(targets.every((target) => target !== null)).toBe(true);
      await expect(targets.filter((target) => target?.closest('[data-slot="toast"]'))).toEqual([]);
    });
  },
};

/** A toast added from an open dialog, like "Link copied" of the invitation link (#172). */
function ToastInDialogDemo() {
  const [manager] = useState(createToastManager);
  return (
    <Toaster toastManager={manager}>
      <Dialog>
        <DialogTrigger render={<Button variant="outline" />}>Copy new link</DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New invitation link</DialogTitle>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => manager.add({ type: 'success', title: 'Link copied' })}>
              Copy link
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Toaster>
  );
}

// On phones the dialog is a bottom sheet: the toast stays above it (#172) and sits at the top of the
// screen, so it never covers the actions of the sheet (#207).
export const AboveDialogOnPhone: Story = {
  render: () => <ToastInDialogDemo />,
  globals: viewport('phone'),
  play: async ({ canvas, userEvent }) => {
    // The dialog opens after the toaster mounted, so its portal comes later in the document.
    await userEvent.click(canvas.getByRole('button', { name: 'Copy new link' }));
    const dialog = await screen.findByRole('dialog', { name: 'New invitation link' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Copy link' }));
    const title = await screen.findByText('Link copied');
    await waitFor(async () => {
      const { left, top, width, height } = title.getBoundingClientRect();
      const topmost = document.elementFromPoint(left + width / 2, top + height / 2);
      await expect(title.contains(topmost)).toBe(true);
    });
    const action = within(dialog).getByRole('button', { name: 'Copy link' });
    const toastBox = title.closest('[data-slot="toast"]')!.getBoundingClientRect();
    const actionBox = action.getBoundingClientRect();
    await expect(toastBox.bottom).toBeLessThan(actionBox.top);
    const center = document.elementFromPoint(
      actionBox.left + actionBox.width / 2,
      actionBox.top + actionBox.height / 2,
    );
    await expect(action.contains(center)).toBe(true);
    await userEvent.click(screen.getByLabelText('Close notification'));
    await waitFor(() => expect(screen.queryByText('Link copied')).not.toBeInTheDocument());
    await expect(dialog).toBeInTheDocument();
  },
};

/** A toast added before the toaster mounts, as `LazyToaster` does after the first paint. */
function ToastBeforeToasterDemo() {
  const [manager] = useState(createToastManager);
  const [hasToaster, setHasToaster] = useState(false);
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="outline"
        onClick={() => manager.add({ type: 'success', title: 'Assigned to Jan', timeout: 0 })}
      >
        Assign
      </Button>
      <Button variant="outline" onClick={() => setHasToaster(true)}>
        Mount the toaster
      </Button>
      {hasToaster && <Toaster toastManager={manager} />}
    </div>
  );
}

// Base UI passes a toast only to the toasters listening at that moment; the manager keeps it until
// one does, so an action right after the first paint keeps its confirmation.
export const AddedBeforeTheToaster: Story = {
  render: () => <ToastBeforeToasterDemo />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Assign' }));
    await expect(screen.queryByText('Assigned to Jan')).not.toBeInTheDocument();

    await userEvent.click(canvas.getByRole('button', { name: 'Mount the toaster' }));
    await expect(await screen.findByText('Assigned to Jan')).toBeVisible();
  },
};

/** A toast with an action, counting its presses, like **Undo** of a change. */
function ToastActionDemo() {
  const [manager] = useState(createToastManager);
  const [undone, setUndone] = useState(0);
  return (
    <Toaster toastManager={manager}>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          onClick={() =>
            manager.add({
              type: 'success',
              title: 'Priority changed to Critical',
              timeout: 0,
              actionProps: { children: 'Undo', onClick: () => setUndone((count) => count + 1) },
            })
          }
        >
          Change priority
        </Button>
        <output>Undone {undone} times</output>
      </div>
    </Toaster>
  );
}

// Pressing the action closes its toast at once, and a second press – a double click – never
// repeats it (Material Design snackbar, Sonner).
export const ActionClosesTheToast: Story = {
  render: () => <ToastActionDemo />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Change priority' }));
    const title = await screen.findByText('Priority changed to Critical');
    await expect(title).toBeVisible();

    await userEvent.dblClick(screen.getByRole('button', { name: 'Undo' }));

    await waitFor(() =>
      expect(screen.queryByText('Priority changed to Critical')).not.toBeInTheDocument(),
    );
    await expect(canvas.getByText('Undone 1 times')).toBeInTheDocument();
  },
};

/** `undoToast` on the toast manager of the app, as the five reversible changes add it. */
function UndoToastDemo() {
  const [undone, setUndone] = useState(0);
  // The manager of the app is shared by the stories: the toasts of one never reach the next.
  useEffect(() => () => toast.close(), []);
  return (
    <Toaster>
      <div className="flex flex-col items-start gap-2">
        <Button
          variant="outline"
          onClick={() =>
            undoToast({ title: 'Project archived', onUndo: () => setUndone((n) => n + 1) })
          }
        >
          Archive project
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            // As the query client of the app does for a person's change (ADR 0030): it ends the
            // Undo that showed when the change started.
            const undoAtStart = shownUndoToastId();
            if (undoAtStart !== undefined) {
              closeUndoToastIfShown(undoAtStart);
            }
            announceChange('Project unarchived');
          }}
        >
          Unarchive project
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            // A change that started before a newer Undo and succeeds after it.
            const undoAtStart = shownUndoToastId();
            undoToast({ title: 'Domain removed', onUndo: () => setUndone((n) => n + 1) });
            if (undoAtStart !== undefined) {
              closeUndoToastIfShown(undoAtStart);
            }
          }}
        >
          Remove domain during a change
        </Button>
        <Button
          variant="outline"
          onClick={() => toast.add({ type: 'success', title: '20 tickets updated' })}
        >
          Change tickets
        </Button>
        <p>Undone: {undone}</p>
      </div>
      <Announcer />
    </Toaster>
  );
}

// The undo toast stays until the person acts (ADR 0025); focus stays where it was, F6 reaches the
// region, and after Undo – with no other toast open – focus returns to where it was (Base UI).
export const Undo: Story = {
  render: () => <UndoToastDemo />,
  play: async ({ canvas, userEvent }) => {
    const archive = canvas.getByRole('button', { name: 'Archive project' });
    await userEvent.click(archive);
    const toastElement = (await screen.findByText('Project archived')).closest<HTMLElement>(
      '[data-slot="toast"]',
    )!;
    await expect(archive).toHaveFocus();
    await expect(
      within(toastElement).getByText(
        'The Undo button is in the notifications (from the keyboard: F6).',
      ),
    ).toHaveClass('sr-only');

    await userEvent.keyboard('{F6}');
    await expect(screen.getByRole('region', { name: 'Notifications' })).toHaveFocus();
    await userEvent.tab();
    await expect(toastElement).toHaveFocus();
    await userEvent.tab();
    const undo = within(toastElement).getByRole('button', { name: 'Undo' });
    await expect(undo).toHaveFocus();
    await userEvent.keyboard('{Enter}');

    await expect(canvas.getByText('Undone: 1')).toBeVisible();
    await waitFor(() => expect(screen.queryByText('Project archived')).not.toBeInTheDocument());
    await expect(archive).toHaveFocus();
  },
};

export const UndoClosedWithEscape: Story = {
  render: () => <UndoToastDemo />,
  play: async ({ canvas, userEvent }) => {
    const archive = canvas.getByRole('button', { name: 'Archive project' });
    await userEvent.click(archive);
    const toastElement = (await screen.findByText('Project archived')).closest<HTMLElement>(
      '[data-slot="toast"]',
    )!;
    await userEvent.keyboard('{F6}');
    await userEvent.tab();
    await expect(toastElement).toHaveFocus();
    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByText('Project archived')).not.toBeInTheDocument());
    await expect(canvas.getByText('Undone: 0')).toBeVisible();
    await expect(archive).toHaveFocus();
  },
};

export const UndoPolish: Story = {
  render: () => <UndoToastDemo />,
  globals: { locale: 'pl' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Archive project' }));
    const region = await screen.findByRole('region', { name: 'Powiadomienia' });
    await expect(await within(region).findByRole('button', { name: 'Cofnij' })).toBeVisible();
    await expect(
      within(region).getByText('Przycisk Cofnij jest w powiadomieniach (z klawiatury: F6).'),
    ).toBeInTheDocument();
  },
};

// Any later toast closes the undo toast: one at a time (ADR 0025).
export const UndoClosedByTheNextToast: Story = {
  render: () => <UndoToastDemo />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Archive project' }));
    await screen.findByText('Project archived');
    await userEvent.click(canvas.getByRole('button', { name: 'Change tickets' }));
    await screen.findByText('20 tickets updated');
    await waitFor(() => expect(screen.queryByText('Project archived')).not.toBeInTheDocument());
    await expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
  },
};

// A later change a person makes ends the Undo that showed when it started: Unarchive is another way
// back, after which Undo would be stale (ADR 0025, ADR 0030). The change is said in place.
export const UndoEndedByALaterChange: Story = {
  render: () => <UndoToastDemo />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Archive project' }));
    await screen.findByText('Project archived');
    await userEvent.click(canvas.getByRole('button', { name: 'Unarchive project' }));
    await waitFor(() => expect(screen.queryByText('Project archived')).not.toBeInTheDocument());
    await expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
    await expect(document.querySelector('[data-slot="announcer"]')).toHaveTextContent(
      'Project unarchived',
    );
    await expect(
      screen.queryByText('Project unarchived', { selector: '[data-slot="toast"] *' }),
    ).toBeNull();
  },
};

// A change that started before a newer Undo appeared never ends that newer Undo (ADR 0030).
export const NewerUndoKeptByAnEarlierChange: Story = {
  render: () => <UndoToastDemo />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Remove domain during a change' }));
    await screen.findByText('Domain removed');
    await userEvent.click(canvas.getByRole('button', { name: 'Remove domain during a change' }));
    await expect(await screen.findByText('Domain removed')).toBeInTheDocument();
    await expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();
  },
};
