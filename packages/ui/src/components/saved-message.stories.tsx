import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, waitFor } from 'storybook/test';
import { announcementsWritten } from '../../.storybook/announcements.js';
import { tokenColor, tokenContrast } from '../../.storybook/colours.js';
import { viewport } from '../../.storybook/viewports.js';
import { Announcer } from './announcer.js';
import { Button } from './button.js';
import { FormActions } from './form-actions.js';
import { Input } from './input.js';
import { SavedMessage } from './saved-message.js';

const meta = {
  title: 'Components/SavedMessage',
  component: SavedMessage,
  args: { message: 'Saved' },
} satisfies Meta<typeof SavedMessage>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Finds the message, not the same text in the live region of the page. */
const SAVED = { selector: '[data-slot="saved-message"]' };

/** The live region of the page, which the root layout renders (`Announcer`). */
const announcer = () => document.querySelector<HTMLElement>('[data-slot="announcer"]');

/** A settings form: Save shows the message, and a change of the name takes it away. */
function SettingsForm({ message }: { message: string }) {
  const [savedId, setSavedId] = useState<number | null>(null);
  return (
    <>
      <Announcer />
      <form
        className="flex max-w-md flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          setSavedId((id) => (id ?? 0) + 1);
        }}
      >
        <Input aria-label="Name" defaultValue="Acme" onChange={() => setSavedId(null)} />
        <FormActions>
          <Button type="submit" className="w-full md:w-fit">
            Save
          </Button>
          {savedId !== null && <SavedMessage key={savedId} message={message} />}
        </FormActions>
      </form>
    </>
  );
}

// A check and the text in the success text colour, which keeps 4.5:1 on every surface a form
// stands on (WCAG 1.4.3), in both themes; plain text, said once through the announcer of the page.
export const Default: Story = {
  // Its test reads colours as they are written, which forced colours replace.
  tags: ['authored-colours'],
  render: (args) => (
    <>
      <Announcer />
      <SavedMessage {...args} />
    </>
  ),
  play: async ({ canvas }) => {
    const message = canvas.getByText('Saved', SAVED);
    await expect(message.tagName).toBe('P');
    await expect(message).not.toHaveAttribute('role');
    await expect(message).not.toHaveAttribute('aria-live');
    await expect(message.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    await expect(getComputedStyle(message).fontSize).toBe('14px');
    await expect(getComputedStyle(message).color).toBe(tokenColor('--success-text'));
    await expect(getComputedStyle(message.querySelector('svg')!).color).toBe(
      tokenColor('--success-text'),
    );
    for (const surface of ['--background', '--card', '--muted']) {
      await expect(tokenContrast('--success-text', surface)).toBeGreaterThanOrEqual(4.5);
    }
    await waitFor(() => expect(announcer()).toHaveTextContent('Saved'));
  },
};

// Save shows the message beside it, with the focus left on Save; a change takes it away; a save
// again shows it and says it again. A new language changes the text, which is not said again.
export const AtSave: Story = {
  globals: viewport('desktop'),
  render: (args) => <SettingsForm message={args.message} />,
  play: async ({ canvas, userEvent }) => {
    const save = canvas.getByRole('button', { name: 'Save' });
    await userEvent.click(save);
    const message = await canvas.findByText('Saved', SAVED);
    await expect(save).toHaveFocus();
    await waitFor(() => expect(announcer()).toHaveTextContent('Saved'));
    // In one row with Save, after it, centred on it.
    const button = save.getBoundingClientRect();
    const box = message.getBoundingClientRect();
    await expect(box.left).toBeGreaterThan(button.right);
    await expect(
      Math.abs(box.top + box.height / 2 - (button.top + button.height / 2)),
    ).toBeLessThan(1);

    await userEvent.type(canvas.getByRole('textbox', { name: 'Name' }), ' Ltd');
    await expect(canvas.queryByText('Saved', SAVED)).toBeNull();

    // Each save again is said again: the same text differs by a no-break space from the one the
    // region holds (`announce()`).
    for (let time = 0; time < 2; time += 1) {
      const before = announcer()?.textContent;
      await userEvent.click(save);
      await canvas.findByText('Saved', SAVED);
      await waitFor(() => expect(announcer()?.textContent).not.toBe(before));
      await expect(announcer()?.textContent?.trim()).toBe('Saved');
    }
  },
};

// On a phone Save is full width, and the message stands under it.
export const Phone: Story = {
  globals: viewport('phone'),
  render: (args) => <SettingsForm message={args.message} />,
  play: async ({ canvas, userEvent }) => {
    const save = canvas.getByRole('button', { name: 'Save' });
    await userEvent.click(save);
    const message = await canvas.findByText('Saved', SAVED);
    await expect(message.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      save.getBoundingClientRect().bottom,
    );
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
  },
};

// A message given again – the same text in a new language – shows, and is not said again.
export const NewLanguage: Story = {
  render: () => {
    function Switching() {
      const [message, setMessage] = useState('Saved');
      return (
        <>
          <Announcer />
          <SavedMessage message={message} />
          <Button variant="outline" onClick={() => setMessage('Zapisano')}>
            Polski
          </Button>
        </>
      );
    }
    return <Switching />;
  },
  play: async ({ canvas, userEvent }) => {
    await waitFor(() => expect(announcer()).toHaveTextContent('Saved'));
    await userEvent.click(canvas.getByRole('button', { name: 'Polski' }));
    await expect(canvas.getByText('Zapisano', SAVED)).toBeInTheDocument();
    await announcementsWritten();
    await expect(announcer()?.textContent).toBe('Saved');
  },
};

export const Tablet: Story = { globals: viewport('tablet') };
