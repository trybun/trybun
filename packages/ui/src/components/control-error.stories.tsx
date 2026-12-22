import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';
import { announcementsWritten } from '../../.storybook/announcements.js';
import { tokenColor, tokenContrast } from '../../.storybook/colours.js';
import { viewport } from '../../.storybook/viewports.js';
import { Announcer } from './announcer.js';
import { Button } from './button.js';
import { ControlError, useControlError } from './control-error.js';

/** A row with Remove, whose removal fails as often as asked; Remove clears the error first. */
function RemoveRow({ message }: { message: string }) {
  const error = useControlError();
  return (
    <>
      <Announcer />
      <ul className="max-w-md">
        <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b py-2">
          <span>acme.com</span>
          <Button
            variant="ghost"
            aria-describedby={error.describedBy}
            onClick={() => {
              error.clear();
              // The removal is refused at once; the place shows why.
              queueMicrotask(() => error.show(message));
            }}
          >
            Remove
          </Button>
          <ControlError {...error.props} className="basis-full" />
        </li>
      </ul>
    </>
  );
}

const meta = {
  title: 'Components/ControlError',
  component: RemoveRow,
  args: { message: 'The domain could not be removed. Try again.' },
} satisfies Meta<typeof RemoveRow>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Finds the error, not the same text in the live region of the page. */
const ERROR = { selector: '[data-slot="control-error"] *' };

/** The live region of the page, which the root layout renders (`Announcer`). */
const announcer = () => document.querySelector<HTMLElement>('[data-slot="announcer"]');

// A failed Remove shows the error under its row, linked to Remove, which keeps the focus; the error
// is said once through the announcer of the page, never by a live region of its own.
export const AfterAFailure: Story = {
  // Its test reads colours as they are written, which forced colours replace.
  tags: ['authored-colours'],
  play: async ({ canvas, userEvent, args }) => {
    const remove = canvas.getByRole('button', { name: 'Remove' });
    await expect(remove).not.toHaveAttribute('aria-describedby');

    await userEvent.click(remove);
    const text = await canvas.findByText(args.message, ERROR);
    const line = text.closest<HTMLElement>('[data-slot="control-error"]')!;
    await expect(remove).toHaveFocus();
    await expect(remove).toHaveAccessibleDescription(args.message);
    await expect(line).not.toHaveAttribute('role');
    await expect(line).not.toHaveAttribute('aria-live');
    await expect(line.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    await waitFor(() => expect(announcer()).toHaveTextContent(args.message));
    // Under the row, the full width of it.
    await expect(line.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      remove.getBoundingClientRect().bottom,
    );
    await expect(getComputedStyle(line).fontSize).toBe('14px');
    await expect(getComputedStyle(line).color).toBe(tokenColor('--destructive'));
    for (const surface of ['--background', '--card', '--muted']) {
      await expect(tokenContrast('--destructive', surface)).toBeGreaterThanOrEqual(4.5);
    }
  },
};

// The next attempt clears the error; the same failure again shows it and says it again.
export const NextAttempt: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const remove = canvas.getByRole('button', { name: 'Remove' });
    await userEvent.click(remove);
    await canvas.findByText(args.message, ERROR);
    await waitFor(() => expect(announcer()).toHaveTextContent(args.message));

    for (let time = 0; time < 2; time += 1) {
      const before = announcer()?.textContent;
      await userEvent.click(remove);
      await canvas.findByText(args.message, ERROR);
      await waitFor(() => expect(announcer()?.textContent).not.toBe(before));
      await expect(announcer()?.textContent?.trim()).toBe(args.message);
    }
    await expect(canvas.getAllByText(args.message, ERROR)).toHaveLength(1);
  },
};

// An error cleared before it is said is withdrawn: only the outcome of the next attempt is said.
export const ClearedAtOnce: Story = {
  render: function ClearedAtOnceDemo({ message }) {
    const error = useControlError();
    return (
      <>
        <Announcer />
        <Button onClick={() => error.show(message)}>Fail</Button>
        <Button onClick={error.clear}>Clear</Button>
        <ControlError {...error.props} />
      </>
    );
  },
  play: async ({ canvas }) => {
    canvas.getByRole('button', { name: 'Fail' }).click();
    canvas.getByRole('button', { name: 'Clear' }).click();
    await announcementsWritten();
    await expect(announcer()).toBeEmptyDOMElement();
  },
};

// On a phone a long message wraps under the row without a horizontal scroll.
export const Phone: Story = {
  globals: viewport('phone'),
  args: {
    message:
      'The domain could not be removed, because the organization was changed by someone else. Reload the page and try again.',
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Remove' }));
    await canvas.findByText(args.message, ERROR);
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
  },
};

export const Tablet: Story = { globals: viewport('tablet') };

export const Desktop: Story = { globals: viewport('desktop') };
