import type { Meta, StoryObj } from '@storybook/react-vite';
import { PencilIcon, TrashIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { checkForcedColoursNow } from '../../.storybook/forced-colours.js';
import { desktopSize } from '../../.storybook/touch.js';
import { expect, fn, screen, waitFor } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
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

// Items are 44 px high on phones and tablets (§2.9).
export const Phone: Story = {
  args: { defaultOpen: true },
  globals: viewport('phone'),
  play: async () => {
    await screen.findAllByRole('menuitem');
    const items = ['menuitem', 'menuitemcheckbox', 'menuitemradio'].flatMap((role) =>
      screen.getAllByRole(role),
    );
    // After the zoom-in animation of the popup.
    await waitFor(async () => {
      for (const item of items) {
        await expect(item.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
      }
    });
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
    const size = desktopSize(32);
    // After the zoom-in animation of the popup.
    await waitFor(async () => {
      for (const item of items) {
        await expect(getComputedStyle(item).minHeight).toBe(`${size}px`);
        await expect(item.getBoundingClientRect().height).toBe(size);
      }
    });
  },
};
