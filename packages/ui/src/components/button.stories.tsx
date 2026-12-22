import type { Meta, StoryObj } from '@storybook/react-vite';
import { ArrowRightIcon, PlusIcon, TrashIcon } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { expect, fn, waitFor } from 'storybook/test';
import { IS_FORCED_COLOURS } from '../../.storybook/forced-colours.js';
import { desktopSize } from '../../.storybook/touch.js';
import { viewport } from '../../.storybook/viewports.js';
import { Announcer } from './announcer.js';
import { Button } from './button.js';
import { Input } from './input.js';

const VARIANTS = [
  'default',
  'secondary',
  'outline',
  'ghost',
  'danger',
  'destructive',
  'link',
] as const;
const SIZES = ['sm', 'default', 'lg'] as const;
const ICON_SIZES = ['icon-sm', 'icon'] as const;

const meta = {
  title: 'Components/Button',
  component: Button,
  args: { children: 'Save', onClick: fn() },
  argTypes: {
    variant: { control: 'select', options: VARIANTS },
    size: { control: 'select', options: [...SIZES, ...ICON_SIZES] },
  },
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;
type Args = ComponentProps<typeof Button>;

const variants = (args: Args) => (
  <div className="flex flex-wrap gap-2">
    {VARIANTS.map((variant) => (
      <Button {...args} key={variant} variant={variant}>
        {variant}
      </Button>
    ))}
  </div>
);

const sizes = (args: Args) => (
  <div className="flex flex-wrap items-center gap-2">
    {SIZES.map((size) => (
      <Button {...args} key={size} size={size}>
        {size}
      </Button>
    ))}
  </div>
);

const withIcons = (args: Args) => (
  <div className="flex flex-wrap items-center gap-2">
    <Button {...args}>
      <PlusIcon data-icon="inline-start" />
      New ticket
    </Button>
    <Button {...args} variant="outline">
      Next
      <ArrowRightIcon data-icon="inline-end" />
    </Button>
    {ICON_SIZES.map((size) => (
      <Button {...args} key={size} size={size} variant="outline" aria-label="Delete">
        <TrashIcon />
      </Button>
    ))}
  </div>
);

/** All variants and sizes, shown in the three viewports. */
const overview = (args: Args) => (
  <div className="flex flex-col gap-4">
    {variants(args)}
    {sizes(args)}
    {withIcons(args)}
  </div>
);

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole('button', { name: 'Save' });
    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledOnce();
    // In forced colours the outline of the focus does not move in over a transition (§13.4).
    if (IS_FORCED_COLOURS) {
      await expect(getComputedStyle(button).transitionProperty).toBe('none');
    }
  },
};

// The focus ring has the colour of the primary fill; a gap in the page background separates them.
// Without the transition, so the computed shadow is the final one.
export const Focused: Story = {
  // Its test reads colours as they are written, which forced colours replace.
  tags: ['authored-colours'],
  args: { className: 'transition-none' },
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole('button', { name: 'Save' });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    const background = getComputedStyle(document.body).backgroundColor;
    await expect(getComputedStyle(button).boxShadow).toContain(`${background} 0px 0px 0px 2px`);
  },
};

// The target of a product tour step (§2.4) has the ring of the tour, whatever its variant; the
// button, which hides its outline while it has the focus, does not remove it (#186), so a
// focused target keeps the ring. A button outside a tour has no outline;
// a target at an edge of the screen, marked `inset`, has the ring inside its border (#196).
export const TourTarget: Story = {
  render: (args) => (
    <div className="flex flex-wrap items-center gap-4 p-2">
      {VARIANTS.map((variant) => (
        <Button {...args} key={variant} variant={variant} data-tour-highlighted="">
          {variant}
        </Button>
      ))}
      <Button
        {...args}
        variant="ghost"
        size="icon"
        className="rounded-full"
        aria-label="New ticket"
        data-tour-highlighted=""
      >
        <PlusIcon />
      </Button>
      <Button {...args} data-tour-highlighted="inset">
        At the screen edge
      </Button>
      <Button {...args}>Not a target</Button>
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    const round = canvas.getByRole('button', { name: 'New ticket' });
    const square = canvas.getByRole('button', { name: 'default' });
    await userEvent.tab();
    await expect(square).toHaveFocus();
    for (const target of [
      ...VARIANTS.map((variant) => canvas.getByRole('button', { name: variant })),
      round,
    ]) {
      const style = getComputedStyle(target);
      await expect(style.outlineStyle).toBe('solid');
      await expect(style.outlineWidth).toBe('3px');
    }
    // The target keeps its own shape: the ring follows a round button.
    await expect(getComputedStyle(round).borderRadius).not.toBe(
      getComputedStyle(square).borderRadius,
    );
    await expect(getComputedStyle(square).outlineOffset).toBe('2px');
    const edge = getComputedStyle(canvas.getByRole('button', { name: 'At the screen edge' }));
    await expect(edge.outlineStyle).toBe('solid');
    await expect(edge.outlineOffset).toBe('-3px');
    const other = canvas.getByRole('button', { name: 'Not a target' });
    await expect(getComputedStyle(other).outlineStyle).toBe('none');
  },
};

export const Variants: Story = { render: variants };

export const Sizes: Story = { render: sizes };

export const WithIcon: Story = { render: withIcons };

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Save' })).toBeDisabled();
  },
};

export const Invalid: Story = {
  args: { 'aria-invalid': true, variant: 'outline' },
};

// Touch targets are 44 px on phones and tablets (§2.9), compact on desktop with a mouse.
export const Phone: Story = {
  render: overview,
  globals: viewport('phone'),
  play: async ({ canvas }) => {
    for (const button of canvas.getAllByRole('button')) {
      await expect(button.getBoundingClientRect().height).toBe(44);
    }
  },
};

export const Tablet: Story = {
  render: overview,
  globals: viewport('tablet'),
  play: Phone.play,
};

// The sizes of the tokens `control` and `control-sm`; `lg` keeps its own compact size.
export const Desktop: Story = {
  render: overview,
  globals: viewport('desktop'),
  tags: ['touch'],
  play: async ({ canvas }) => {
    const height = (button: HTMLElement) => button.getBoundingClientRect().height;
    for (const button of canvas.getAllByRole('button', { name: 'default' })) {
      await expect(height(button)).toBe(desktopSize(32));
    }
    await expect(height(canvas.getByRole('button', { name: 'sm' }))).toBe(desktopSize(28));
    await expect(height(canvas.getByRole('button', { name: 'lg' }))).toBe(desktopSize(36));
    const [iconSm, icon] = canvas.getAllByRole('button', { name: 'Delete' });
    await expect(iconSm?.getBoundingClientRect().width).toBe(desktopSize(28));
    await expect(height(iconSm!)).toBe(desktopSize(28));
    await expect(icon?.getBoundingClientRect().width).toBe(desktopSize(32));
    await expect(height(icon!)).toBe(desktopSize(32));
  },
};

/** The live region of the page, which the root layout renders (`Announcer`). */
const announcer = () => document.querySelector<HTMLElement>('[data-slot="announcer"]');

/** A form whose Save is pending until Done ends the save. */
function SaveForm({ onSubmit }: { onSubmit: () => void }) {
  const [isSaving, setIsSaving] = useState(false);
  return (
    <>
      <Announcer />
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
          setIsSaving(true);
        }}
      >
        <Input aria-label="Name" className="w-48" />
        <Button type="submit" pending={isSaving} pendingMessage="Saving…">
          Save
        </Button>
        <Button type="button" variant="outline" onClick={() => setIsSaving(false)}>
          Done
        </Button>
      </form>
    </>
  );
}

// A pending button keeps its label and the focus, takes no press – neither a click, nor a key,
// nor Enter in a field of its form – and its message goes to the announcer of the page (§18.5).
export const Pending: Story = {
  render: (args) => <SaveForm onSubmit={args.onClick as () => void} />,
  play: async ({ args, canvas, userEvent }) => {
    const save = canvas.getByRole('button', { name: 'Save' });
    await expect(announcer()).toBeEmptyDOMElement();
    await userEvent.click(save);
    await expect(args.onClick).toHaveBeenCalledOnce();
    await expect(save).toHaveAttribute('aria-disabled', 'true');
    await expect(save).not.toBeDisabled();
    await expect(save).toHaveFocus();
    await expect(save).toHaveAccessibleName('Save');
    await waitFor(() => expect(announcer()).toHaveTextContent('Saving…'));
    // Dimmed to 80 %, where every variant keeps a contrast of 4.5:1 (ADR 0018) – after the
    // transition of the button.
    await waitFor(() => expect(getComputedStyle(save).opacity).toBe('0.8'));
    const spinner = save.querySelector('[data-slot="button-spinner"]');
    await expect(spinner).toHaveAttribute('aria-hidden', 'true');
    // The spinner turns only without reduced motion.
    const isMotionReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    await expect(getComputedStyle(spinner!).animationName === 'none').toBe(isMotionReduced);

    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');
    // A click reaches the button, which keeps the focus and does nothing (#741).
    await userEvent.dblClick(save);
    await expect(save).toHaveFocus();
    save.click();
    await userEvent.click(canvas.getByRole('textbox', { name: 'Name' }));
    await userEvent.keyboard('{Enter}');
    await expect(args.onClick).toHaveBeenCalledOnce();

    // The same message again is announced again: it differs by a no-break space.
    await userEvent.click(canvas.getByRole('button', { name: 'Done' }));
    await expect(save).not.toHaveAttribute('aria-disabled');
    await expect(save.querySelector('[data-slot="button-spinner"]')).toBeNull();
    await userEvent.click(save);
    await expect(args.onClick).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(announcer()?.textContent).toBe('Saving…\u00A0'));
  },
};

// The spinner takes the place of the icon, at the start or at the end; a button without an icon
// shows it before its label, which stays.
export const PendingWithIcon: Story = {
  render: (args) => (
    <div className="flex flex-wrap items-center gap-2">
      <Button {...args} pending pendingMessage="Creating…">
        <PlusIcon data-icon="inline-start" />
        New ticket
      </Button>
      <Button {...args} variant="outline" pending pendingMessage="Loading…">
        Next
        <ArrowRightIcon data-icon="inline-end" />
      </Button>
      <Button {...args} pending pendingMessage="Saving…">
        Save
      </Button>
      <Button
        {...args}
        size="icon"
        variant="outline"
        aria-label="Delete"
        pending
        pendingMessage="Deleting…"
      >
        <TrashIcon />
      </Button>
    </div>
  ),
  play: async ({ canvas }) => {
    const shown = (button: HTMLElement) =>
      [...button.querySelectorAll('svg')].filter((svg) => getComputedStyle(svg).display !== 'none');
    for (const name of ['New ticket', 'Next', 'Save', 'Delete']) {
      const button = canvas.getByRole('button', { name });
      const [spinner, ...others] = shown(button);
      await expect(others).toHaveLength(0);
      await expect(spinner).toHaveAttribute('data-slot', 'button-spinner');
    }
    const centre = (element: Element) => {
      const { left, width } = element.getBoundingClientRect();
      return left + width / 2;
    };
    const spinnerOf = (name: string) =>
      canvas.getByRole('button', { name }).querySelector('[data-slot="button-spinner"]')!;
    const next = canvas.getByRole('button', { name: 'Next' });
    await expect(centre(spinnerOf('Next'))).toBeGreaterThan(centre(next));
    for (const name of ['New ticket', 'Save']) {
      await expect(centre(spinnerOf(name))).toBeLessThan(
        centre(canvas.getByRole('button', { name })),
      );
    }
  },
};

// A button that is unavailable for another reason as well – a ticket that another change holds –
// is still pending: it keeps the focus and shows the spinner. Neither it nor any other
// `aria-disabled` button shows a hover.
export const PendingAndDisabled: Story = {
  args: { disabled: true, pending: true, pendingMessage: 'Saving…' },
  play: async ({ canvas, userEvent }) => {
    const save = canvas.getByRole('button', { name: 'Save' });
    await expect(save).toHaveAttribute('aria-disabled', 'true');
    await expect(save).not.toBeDisabled();
    await expect(save.querySelector('[data-slot="button-spinner"]')).not.toBeNull();
    await userEvent.tab();
    await expect(save).toHaveFocus();
    const fill = getComputedStyle(save).backgroundColor;
    await userEvent.hover(save);
    await expect(getComputedStyle(save).backgroundColor).toBe(fill);
  },
};
