import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { Markdown } from './markdown.js';

const ALLOWED_ID = '0b9c3f6e-2d1a-4e8b-9c7d-5a6f1e2d3c4b';

const HELP_PAGE = `Trybun is where you report problems and requests to the team.

## Sign in

1. Open the address of Trybun in your browser.
2. Sign in with your account.

## Find your way around

- The **header** shows the help icon and your account menu.
- The *main navigation* lists the places you can go.

See [Change the language](../how-to/change-language.md) or press \`Ctrl+K\`.

> The search also finds words with small typos.

| Status | Meaning |
|---|---|
| Open | Waiting for the team |
| Done | Resolved |

\`\`\`sh
pnpm help:generate
\`\`\`
`;

const meta = {
  title: 'Components/Markdown',
  component: Markdown,
  args: { children: HELP_PAGE, className: 'max-w-prose' },
} satisfies Meta<typeof Markdown>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

const SIZES_TEXT = `# One

## Two

### Three

Text with \`code\` in it.

A note[^1].

| Status | Meaning |
|---|---|
| Open | Waiting for \`TEAM\`[^1] |

> ### Quoted

[^1]: The footnote.
`;

function styleOf(root: HTMLElement, selector: string): string {
  const { fontSize, lineHeight, fontWeight } = getComputedStyle(root.querySelector(selector)!);
  return `${parseFloat(fontSize)}/${parseFloat(lineHeight)}/${fontWeight}`;
}

/** Reading text, 16/24: a description, a help page, the customer portal. Headings scale with it. */
export const Reading: Story = {
  args: { children: SIZES_TEXT },
  play: async ({ canvasElement }) => {
    await expect(styleOf(canvasElement, 'p')).toBe('16/24/400');
    await expect(styleOf(canvasElement, 'h1')).toBe('18/28/600');
    await expect(styleOf(canvasElement, 'h2')).toBe('18/28/600');
    await expect(styleOf(canvasElement, 'h3')).toBe('16/24/600');
    await expect(styleOf(canvasElement, 'code')).toBe('14/24/400');
    await expect(styleOf(canvasElement, 'td')).toBe('14/21/400');
    // Code in a table is as large as the table; a footnote reference keeps the 12 px floor.
    await expect(styleOf(canvasElement, 'td code')).toBe('14/21/400');
    await expect(getComputedStyle(canvasElement.querySelector('p sup')!).fontSize).toBe('12px');
    await expect(getComputedStyle(canvasElement.querySelector('td sup')!).fontSize).toBe('12px');
  },
};

/** UI text for prose, 14/21: a comment in the team view. */
export const Compact: Story = {
  args: { children: SIZES_TEXT, size: 'compact' },
  play: async ({ canvasElement }) => {
    await expect(styleOf(canvasElement, 'p')).toBe('14/21/400');
    await expect(styleOf(canvasElement, 'h1')).toBe('16/24/600');
    await expect(styleOf(canvasElement, 'h2')).toBe('16/24/600');
    await expect(styleOf(canvasElement, 'h3')).toBe('14/21/600');
    await expect(styleOf(canvasElement, 'code')).toBe('12.25/21/400');
    await expect(styleOf(canvasElement, 'td')).toBe('12.25/18.375/400');
    // Nothing falls below the 12 px floor: the steps do not multiply.
    await expect(styleOf(canvasElement, 'td code')).toBe('12.25/18.375/400');
    await expect(getComputedStyle(canvasElement.querySelector('p sup')!).fontSize).toBe('12px');
    await expect(getComputedStyle(canvasElement.querySelector('td sup')!).fontSize).toBe('12px');
    // A heading that opens a quote has no space above it either.
    await expect(getComputedStyle(canvasElement.querySelector('blockquote h3')!).marginTop).toBe(
      '0px',
    );
    // The heading that opens the text has no space above it; a later one has.
    await expect(getComputedStyle(canvasElement.querySelector('h1')!).marginTop).toBe('0px');
    await expect(getComputedStyle(canvasElement.querySelector('h2')!).marginTop).toBe('16px');
  },
};

export const Empty: Story = { args: { children: '' } };

/** Raw HTML is not rendered and links with unsafe protocols are plain text (§13.5). */
export const Sanitized: Story = {
  args: {
    children:
      'Text <img src="x" onerror="alert(1)"> with <script>alert(1)</script> and [a link](javascript:alert(1)).',
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('script')).toBeNull();
    await expect(canvasElement.querySelector('[onerror]')).toBeNull();
    // A link with an unsafe target renders as its plain text.
    await expect(within(canvasElement).queryByRole('link')).toBeNull();
    await expect(canvasElement).toHaveTextContent('and a link.');
  },
};

/** Code blocks with a language are highlighted with the theme's tokens (§6.2). */
export const Code: Story = {
  args: {
    children: `Inline \`code\` and a block:

\`\`\`ts
// Returns the answer.
export function answer(question: string): number {
  return question.length > 0 ? 42 : 0;
}
\`\`\`
`,
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.hljs-keyword')).not.toBeNull();
  },
};

/** A table scrolls sideways on narrow screens instead of widening the page (Rule 9). */
export const Table: Story = {
  args: {
    children: `| Ticket | Title | Status | Assignee | Updated |
|---|---|---|---|---|
| ERP-101 | Invoices are not exported to the accounting system | In progress | Anna Nowak | 2026-11-04 |
| ERP-102 | Printing a delivery note takes a minute | Open | – | 2026-11-05 |
`,
  },
};

/**
 * Only attachments the view allows render as images (§13.3); an external image and an image of an
 * unknown attachment render as links (§6.2).
 */
export const Images: Story = {
  args: {
    attachmentImageIds: [ALLOWED_ID],
    children: `![Screenshot of the error](/api/v1/attachments/${ALLOWED_ID}/content)

![External logo](https://example.com/logo.png)

![Another ticket's file](/api/v1/attachments/7e1d2c3b-4a5f-4e6d-8c9b-0a1f2e3d4c5b/content)
`,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('img', { name: 'Screenshot of the error' })).toBeInTheDocument();
    await expect(canvas.getByRole('link', { name: 'External logo' })).toHaveAttribute(
      'rel',
      'nofollow ugc noopener noreferrer',
    );
    await expect(canvas.getByRole('link', { name: "Another ticket's file" })).toBeInTheDocument();
    await expect(canvas.getAllByRole('img')).toHaveLength(1);
  },
};

/** Task lists render with read-only checkboxes (§6.2). */
export const TaskList: Story = {
  args: { children: '- [x] Reproduce the error\n- [ ] Fix the export\n- [ ] Tell the requester' },
  play: async ({ canvasElement }) => {
    const boxes = within(canvasElement).getAllByRole('checkbox');
    await expect(boxes).toHaveLength(3);
    for (const box of boxes) {
      await expect(box).toBeDisabled();
    }
  },
};

/** Relative links are resolved by the application, e.g. to the address of a help page. */
export const WithUrlTransform: Story = {
  args: {
    children: 'See [Change the language](../how-to/change-language.md).',
    urlTransform: (url) => url.replace(/^\.\.\/(.*)\.md$/, '/help/end-user/$1'),
  },
  play: async ({ canvasElement }) => {
    const link = within(canvasElement).getByRole('link', { name: 'Change the language' });
    await expect(link).toHaveAttribute('href', '/help/end-user/how-to/change-language');
  },
};

const ANNA_ID = '3f2a1b4c-5d6e-4f70-8a9b-0c1d2e3f4a5b';
const MENTIONS = [
  { id: ANNA_ID, displayName: 'Anna Nowak' },
  { id: 'customer', displayName: 'Customer' },
];
const MENTION_TEXT = `Thanks @{${ANNA_ID}}, please ask @{customer}. In code: \`@{${ANNA_ID}}\`.`;

/** Tokens of the people the view knows render as their names, not links (S1-12). */
export const Mentions: Story = {
  args: { children: MENTION_TEXT, mentions: MENTIONS },
  play: async ({ canvasElement }) => {
    const mentions = [...canvasElement.querySelectorAll('.mention')];
    await expect(mentions.map((node) => node.textContent)).toEqual(['@Anna Nowak', '@Customer']);
    await expect(within(canvasElement).queryByRole('link')).toBeNull();
    await expect(canvasElement.querySelector('code')).toHaveTextContent(`@{${ANNA_ID}}`);
  },
};

/** Two texts with footnotes on one page, like two comments: their IDs and links do not clash. */
export const FootnotesInTwoTexts: Story = {
  args: { children: 'A note[^1].\n\n[^1]: The first footnote.' },
  render: (args) => (
    <div className="flex max-w-prose flex-col gap-6">
      <Markdown {...args} />
      <Markdown {...args}>{'Another note[^1].\n\n[^1]: The second footnote.'}</Markdown>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const ids = [...canvasElement.querySelectorAll('[id]')].map(({ id }) => id);
    await expect(new Set(ids).size).toBe(ids.length);
    const [, second] = within(canvasElement).getAllByRole('link', { name: '1' });
    const target = second!.getAttribute('href')!.slice(1);
    await expect(document.getElementById(target)).toHaveTextContent('The second footnote.');
  },
};

export const Phone: Story = {
  globals: viewport('phone'),
  args: { children: `${HELP_PAGE}\n${MENTION_TEXT}`, mentions: MENTIONS },
};

export const Tablet: Story = {
  globals: viewport('tablet'),
  args: { children: `${HELP_PAGE}\n${MENTION_TEXT}`, mentions: MENTIONS },
};

export const Desktop: Story = {
  globals: viewport('desktop'),
  args: { children: `${HELP_PAGE}\n${MENTION_TEXT}`, mentions: MENTIONS },
};
