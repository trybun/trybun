import type { Meta, StoryObj } from '@storybook/react-vite';
import { LogOutIcon, PencilIcon, TrashIcon } from 'lucide-react';
import { type ComponentProps, useState } from 'react';
import { checkForcedColoursNow } from '../../.storybook/forced-colours.js';
import { desktopSize, expectItemSize } from '../../.storybook/touch.js';
import { expect, fn, screen, waitFor } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { Announcer } from './announcer.js';
import { Button } from './button.js';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuLinkItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from './dropdown-menu.js';

const onEdit = fn();

const meta = {
  title: 'Components/DropdownMenu',
  component: DropdownMenu,
  render: (args: ComponentProps<typeof DropdownMenu>) => (
    <DropdownMenu {...args}>
      <DropdownMenuTrigger render={<Button variant="outline" />}>Actions</DropdownMenuTrigger>
      <DropdownMenuContent className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Ticket</DropdownMenuLabel>
          <DropdownMenuItem onClick={onEdit}>
            <PencilIcon aria-hidden="true" />
            Edit
            <DropdownMenuShortcut>E</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuCheckboxItem defaultChecked>Watching</DropdownMenuCheckboxItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>Move to</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem>Backlog</DropdownMenuItem>
              <DropdownMenuItem>In progress</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Priority</DropdownMenuLabel>
          <DropdownMenuRadioGroup defaultValue="normal">
            <DropdownMenuRadioItem value="normal">Normal</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="high">High</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive">
          <TrashIcon aria-hidden="true" />
          Delete
        </DropdownMenuItem>
        <DropdownMenuItem disabled>Merge</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLinkItem href="#help">Help for this view</DropdownMenuLinkItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
} satisfies Meta<typeof DropdownMenu>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Actions' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Edit/ }));
    await expect(onEdit).toHaveBeenCalledOnce();
  },
};

export const Open: Story = { args: { defaultOpen: true } };

// The item the arrow keys reach has the focus and is the highlighted one, whatever its kind. Its
// background is gone in forced colours, where an outline marks it instead – on that item alone
// (§13.4); the run in forced colours checks it at every step.
export const Keyboard: Story = {
  play: async ({ canvas, userEvent }) => {
    canvas.getByRole('button', { name: 'Actions' }).focus();
    await userEvent.keyboard('{ArrowDown}');
    const kinds: [role: string, name: RegExp][] = [
      ['menuitem', /Edit/],
      ['menuitemcheckbox', /Watching/],
      ['menuitem', /Move to/],
      ['menuitemradio', /Normal/],
      ['menuitemradio', /High/],
      ['menuitem', /Delete/],
      // A disabled item is reached too, so that a screen reader can read it.
      ['menuitem', /Merge/],
      ['menuitem', /Help for this view/],
    ];
    for (const [role, name] of kinds) {
      const item = await screen.findByRole(role, { name });
      await waitFor(() => expect(item).toHaveFocus());
      await expect(item).toHaveAttribute('data-highlighted');
      checkForcedColoursNow();
      await userEvent.keyboard('{ArrowDown}');
    }
  },
};

/** An account menu whose **Sign out** stays pending once pressed, as while the page leaves. */
function PendingSignOut() {
  const [isPending, setIsPending] = useState(false);
  return (
    <>
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger render={<Button variant="outline" />}>Account</DropdownMenuTrigger>
        <DropdownMenuContent className="w-56">
          <DropdownMenuItem>Account settings</DropdownMenuItem>
          <DropdownMenuItem
            closeOnClick={false}
            pending={isPending}
            pendingMessage="Signing out…"
            onClick={() => setIsPending(true)}
          >
            <LogOutIcon aria-hidden="true" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Announcer />
    </>
  );
}

// An item whose action leaves the page is pending in the open menu (§18.5, #425): the label stays,
// a spinner takes the place of its icon, it takes no press and keeps the focus, dimmed to the 80 %
// of every `aria-disabled` control (ADR 0018), and the announcer says what is under way. The
// keyboard still reaches it, and the run in forced colours checks its highlight.
export const PendingItem: Story = {
  render: () => <PendingSignOut />,
  play: async ({ userEvent }) => {
    const item = await screen.findByRole('menuitem', { name: 'Sign out' });
    item.focus();
    await userEvent.keyboard('{Enter}');

    await waitFor(() => expect(item).toHaveAttribute('aria-disabled', 'true'));
    await expect(item).toHaveAttribute('data-pending');
    await expect(item).toHaveTextContent('Sign out');
    await expect(item.querySelector('[data-slot="dropdown-menu-item-spinner"]')).not.toBeNull();
    await expect(item.querySelector('svg.lucide-log-out')).not.toBeVisible();
    await expect(getComputedStyle(item).opacity).toBe('0.8');
    await expect(getComputedStyle(item).pointerEvents).not.toBe('none');
    // The menu fades in: its visibility is read once the animation has ended.
    await waitFor(() => expect(screen.getByRole('menu')).toBeVisible());
    await waitFor(() =>
      expect(document.querySelector('[data-slot="announcer"]')).toHaveTextContent('Signing out…'),
    );
    // A second press changes nothing, and the keyboard still moves through the menu.
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByRole('menu')).toBeVisible());
    await userEvent.keyboard('{ArrowUp}');
    await waitFor(() =>
      expect(screen.getByRole('menuitem', { name: 'Account settings' })).toHaveFocus(),
    );
    checkForcedColoursNow();
  },
};

// Items are 44 px high on phones and tablets (§2.9).
export const Phone: Story = {
  args: { defaultOpen: true },
  globals: viewport('phone'),
  play: async () => {
    await screen.findAllByRole('menuitem');
    const items = ['menuitem', 'menuitemcheckbox', 'menuitemradio'].flatMap((role) =>
      screen.getAllByRole(role),
    );
    await expectItemSize(items, 44);
  },
};

export const Tablet: Story = {
  args: { defaultOpen: true },
  globals: viewport('tablet'),
  play: Phone.play,
};

// Items have the height of the token `menu-item`: 32 px compact, 44 px with a touch screen (§2.9).
export const Desktop: Story = {
  args: { defaultOpen: true },
  globals: viewport('desktop'),
  tags: ['touch'],
  play: async () => {
    await screen.findAllByRole('menuitem');
    const items = ['menuitem', 'menuitemcheckbox', 'menuitemradio'].flatMap((role) =>
      screen.getAllByRole(role),
    );
    await expectItemSize(items, desktopSize(32));
  },
};
