import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, waitFor } from 'storybook/test';
import { tokenColor } from '../../.storybook/colours.js';
import { AttachmentItem, AttachmentList } from './attachment-list.js';
import { Button } from './button.js';
import { Checkbox } from './checkbox.js';
import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from './combobox.js';
import {
  Field,
  FieldContent,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from './field.js';
import { Form } from './form.js';
import { Input } from './input.js';
import { MarkdownEditor } from './markdown-editor.js';
import { RadioGroup, RadioGroupItem } from './radio-group.js';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select.js';
import { Textarea } from './textarea.js';

const onDelete = fn();
const onFilesAdd = fn(() => []);

function EveryControl({ isBusy: isBusyAtFirst }: { isBusy: boolean }) {
  const [isBusy, setIsBusy] = useState(isBusyAtFirst);
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <Form
        isBusy={isBusy}
        aria-label="New ticket"
        onSubmit={(event) => {
          event.preventDefault();
          setIsBusy(true);
        }}
      >
        <FieldGroup>
          <Field>
            <FieldLabel>Title</FieldLabel>
            <Input defaultValue="Export" />
          </Field>
          <Field>
            <FieldLabel>Reason</FieldLabel>
            <Textarea defaultValue="Asked twice" />
          </Field>
          <Field>
            <FieldLabel>Description</FieldLabel>
            <MarkdownEditor defaultValue="Steps" onFilesAdd={onFilesAdd} />
          </Field>
          <AttachmentList aria-label="Attachments">
            <AttachmentItem
              fileName="setup.log"
              size={2048}
              contentType="text/plain"
              href="/setup.log"
              state="available"
              onDelete={onDelete}
            />
          </AttachmentList>
          <FieldSet>
            <FieldLegend variant="label">Type</FieldLegend>
            <RadioGroup defaultValue="Task">
              {['Task', 'Bug'].map((label) => (
                <Field key={label} orientation="horizontal">
                  <RadioGroupItem value={label} />
                  <FieldLabel>{label}</FieldLabel>
                </Field>
              ))}
              <FieldLabel>
                <Field orientation="horizontal">
                  <FieldContent>
                    <FieldTitle>Question</FieldTitle>
                  </FieldContent>
                  <RadioGroupItem value="Question" aria-label="Question" />
                </Field>
              </FieldLabel>
            </RadioGroup>
          </FieldSet>
          <Field orientation="horizontal">
            <Checkbox />
            <FieldLabel>Assign to me</FieldLabel>
          </Field>
          <Select defaultValue="Normal">
            <SelectTrigger aria-label="Priority" className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {['Normal', 'High'].map((item) => (
                <SelectItem key={item} value={item}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Combobox items={['Anna', 'Jan']} defaultValue="Anna">
            <ComboboxInput aria-label="Assignee" />
            <ComboboxContent>
              <ComboboxList aria-label="People">
                {(item: string) => (
                  <ComboboxItem key={item} value={item}>
                    {item}
                  </ComboboxItem>
                )}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
          <Button type="submit" pending={isBusy} pendingMessage="Sending…">
            Send
          </Button>
        </FieldGroup>
      </Form>
      <Button type="button" variant="outline" onClick={() => setIsBusy(false)}>
        Refuse
      </Button>
    </div>
  );
}

const meta = {
  title: 'Components/Form',
  component: EveryControl,
  args: { isBusy: false },
  beforeEach: () => {
    onDelete.mockClear();
    onFilesAdd.mockClear();
  },
} satisfies Meta<typeof EveryControl>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Sent: every control keeps the focus it has, can still be reached, and takes no change (§18.5). */
export const Busy: Story = {
  tags: ['authored-colours'],
  args: { isBusy: true },
  play: async ({ canvas, userEvent }) => {
    const title = canvas.getByRole('textbox', { name: 'Title' });
    const reason = canvas.getByRole('textbox', { name: 'Reason' });
    const description = await canvas.findByRole('textbox', { name: 'Description' });
    for (const text of [title, reason, description]) {
      await userEvent.click(text);
      await expect(text).toHaveFocus();
      await userEvent.keyboard('lost');
    }
    await expect(title).toHaveValue('Export');
    await expect(reason).toHaveValue('Asked twice');
    await expect(description).toHaveValue('Steps');
    // Its text keeps its colour; only its border says that it takes no change, as a select's.
    await expect(getComputedStyle(title).opacity).toBe('1');
    // Read before the wait: `tokenColor` adds an element, which would wake `waitFor` again and again.
    const unavailable = tokenColor('--input-unavailable');
    await waitFor(() => expect(getComputedStyle(title).borderColor).toBe(unavailable));

    const remove = canvas.getByRole('button', { name: 'Delete setup.log' });
    await expect(remove).toHaveAttribute('aria-disabled', 'true');
    remove.focus();
    await expect(remove).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(onDelete).not.toHaveBeenCalled();
    await expect(canvas.getByRole('button', { name: 'Attach files' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );

    // The arrow keys move the focus over the options and choose none.
    const task = canvas.getByRole('radio', { name: 'Task' });
    const bug = canvas.getByRole('radio', { name: 'Bug' });
    await userEvent.click(canvas.getByText('Bug'));
    task.focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(task).toBeChecked();
    await expect(bug).not.toBeChecked();
    await expect(bug).toHaveAttribute('aria-disabled', 'true');
    await expect(getComputedStyle(bug).opacity).toBe('0.8');

    const assign = canvas.getByRole('checkbox', { name: 'Assign to me' });
    await userEvent.click(assign);
    assign.focus();
    await userEvent.keyboard(' ');
    await expect(assign).toHaveFocus();
    await expect(assign).not.toBeChecked();
    await expect(getComputedStyle(assign).opacity).toBe('0.8');

    const priority = canvas.getByRole('combobox', { name: 'Priority' });
    await expect(priority).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(priority);
    priority.focus();
    await userEvent.keyboard('{ArrowDown}High');
    await expect(priority).toHaveAttribute('aria-expanded', 'false');
    await expect(priority).toHaveTextContent('Normal');

    const assignee = canvas.getByRole('combobox', { name: 'Assignee' });
    await userEvent.click(assignee);
    await userEvent.keyboard('{ArrowDown}Jan');
    await expect(assignee).toHaveAttribute('aria-expanded', 'false');
    await expect(assignee).toHaveValue('Anna');
  },
};

/** The press keeps the focus, and a refusal gives every control back with what it held (§18.5). */
export const SentAndRefused: Story = {
  play: async ({ canvas, userEvent }) => {
    const title = canvas.getByRole('textbox', { name: 'Title' });
    await userEvent.type(title, ' the invoices');
    await userEvent.keyboard('{Enter}');
    await expect(title).toHaveFocus();
    await userEvent.keyboard(' lost');
    await expect(title).toHaveValue('Export the invoices');

    await userEvent.click(canvas.getByRole('button', { name: 'Refuse' }));
    await userEvent.type(title, ' again');
    await expect(title).toHaveValue('Export the invoices again');
    await userEvent.click(canvas.getByText('Bug'));
    await expect(canvas.getByRole('radio', { name: 'Bug' })).toBeChecked();
    await userEvent.click(canvas.getByRole('button', { name: 'Delete setup.log' }));
    await expect(onDelete).toHaveBeenCalledOnce();
  },
};
