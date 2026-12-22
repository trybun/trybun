import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useState, type ComponentProps } from 'react';
import { expect, fn, waitFor } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { announcementsWritten } from '../../.storybook/announcements.js';
import { Announcer } from './announcer.js';
import { AttachmentItem, AttachmentList, type AttachmentState } from './attachment-list.js';

// A thumbnail without a network request.
const THUMBNAIL = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"><rect width="4" height="3" fill="#2563eb"/><circle cx="1" cy="1" r="0.6" fill="#ffffff"/></svg>',
)}`;

type Item = Omit<ComponentProps<typeof AttachmentItem>, 'onDelete'> & { id: string };

const ITEMS: Item[] = [
  {
    id: '1',
    fileName: 'screenshot.png',
    size: 482_133,
    contentType: 'image/png',
    href: '#screenshot',
    state: 'available',
    thumbnailUrl: THUMBNAIL,
  },
  {
    id: '2',
    fileName: 'server-log-2026-11-06.txt',
    size: 1_572_864,
    contentType: 'text/plain',
    href: '#log',
    state: 'available',
  },
  {
    id: '3',
    fileName: 'invoice.pdf',
    size: 98_304,
    contentType: 'application/pdf',
    href: '#invoice',
    state: 'uploading',
  },
  {
    id: '4',
    fileName: 'report.xlsx',
    size: 24_576,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    href: '#report',
    state: 'checking',
  },
  {
    id: '5',
    fileName: 'setup.zip',
    size: 3_145_728,
    contentType: 'application/zip',
    href: '#setup',
    state: 'infected',
  },
  {
    id: '6',
    fileName: 'archive.7z',
    size: 734,
    contentType: 'application/x-7z-compressed',
    href: '#archive',
    state: 'rejected',
  },
];

interface DemoProps {
  items?: Item[];
  /** Omits Delete, as for a reader without the `delete` action. */
  readOnly?: boolean;
  onDelete?: (fileName: string) => void;
}

/** A list whose Delete removes the item, as the feature does after its confirmation. */
function AttachmentListDemo({ items = ITEMS, readOnly = false, onDelete }: DemoProps) {
  const [shown, setShown] = useState(items);
  return (
    <AttachmentList aria-label="Attachments">
      {shown.map(({ id, ...item }) => (
        <AttachmentItem
          key={id}
          {...item}
          onDelete={
            readOnly
              ? undefined
              : () => {
                  onDelete?.(item.fileName);
                  setShown((current) => current.filter((other) => other.id !== id));
                }
          }
        />
      ))}
    </AttachmentList>
  );
}

const meta = {
  title: 'Components/AttachmentList',
  component: AttachmentListDemo,
  args: { onDelete: fn() },
} satisfies Meta<typeof AttachmentListDemo>;

export default meta;

type Story = StoryObj<typeof meta>;

const only = (state: AttachmentState, image = false) =>
  ITEMS.filter((item) => item.state === state && (item.thumbnailUrl !== undefined) === image);

// Every state carries a text and an icon; a removed file is no link.
export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('link', { name: 'screenshot.png (opens in a new tab)' }),
    ).toHaveAttribute('href', '#screenshot');
    await expect(canvas.getByText('Uploading…')).toBeVisible();
    await expect(canvas.getByText('Checking…')).toBeVisible();
    await expect(canvas.getByText('File removed: malware detected')).toBeVisible();
    await expect(canvas.getByText('File removed: could not be checked')).toBeVisible();
    for (const name of ['invoice.pdf', 'report.xlsx', 'setup.zip', 'archive.7z']) {
      await expect(canvas.queryByRole('link', { name })).not.toBeInTheDocument();
    }
    await expect(canvas.getByText('1.5 MB')).toBeVisible();
    await expect(canvas.getByText('734 bytes')).toBeVisible();
    // The name in medium UI text, as a link or not; the size and the state as short metadata.
    for (const name of [
      canvas.getByRole('link', { name: 'screenshot.png (opens in a new tab)' }),
      canvas.getByText('invoice.pdf'),
    ]) {
      await expect([getComputedStyle(name).fontSize, getComputedStyle(name).fontWeight]).toEqual([
        '14px',
        '500',
      ]);
    }
    for (const metadata of [canvas.getByText('734 bytes'), canvas.getByText('Uploading…')]) {
      await expect([
        getComputedStyle(metadata).fontSize,
        getComputedStyle(metadata).fontWeight,
      ]).toEqual(['12px', '500']);
    }
  },
};

export const Uploading: Story = { args: { items: only('uploading') } };

export const Checking: Story = { args: { items: only('checking') } };

// An image opens in a new tab, so the application tab stays, and says so (§13.3, WCAG G201).
export const AvailableImage: Story = {
  args: { items: only('available', true) },
  play: async ({ canvas }) => {
    const link = canvas.getByRole('link', { name: 'screenshot.png (opens in a new tab)' });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(canvas.getByRole('presentation')).toHaveAttribute('src', THUMBNAIL);
  },
};

// Any other file is a download: a link in the same tab, without the new-tab hint. Without a media
// type a file counts as a download too.
export const AvailableFile: Story = {
  args: {
    items: [
      ...only('available'),
      {
        id: '8',
        fileName: 'contract.pdf',
        size: 98_304,
        contentType: 'application/pdf',
        href: '#contract',
        state: 'available',
      },
      { id: '7', fileName: 'notes', size: 512, href: '#notes', state: 'available' },
    ],
  },
  play: async ({ canvas }) => {
    for (const name of ['server-log-2026-11-06.txt', 'contract.pdf', 'notes']) {
      const link = canvas.getByRole('link', { name });
      await expect(link).not.toHaveAttribute('target');
      await expect(link).not.toHaveAttribute('rel');
    }
  },
};

export const Infected: Story = { args: { items: only('infected') } };

export const Rejected: Story = { args: { items: only('rejected') } };

// Without the `delete` action the caller passes no `onDelete`, and no Delete is shown.
export const ReadOnly: Story = {
  args: { readOnly: true },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('button')).not.toBeInTheDocument();
  },
};

// Delete by keyboard only: the button is named after the file.
export const DeleteByKeyboard: Story = {
  args: { items: only('available') },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'server-log-2026-11-06.txt' })).toHaveFocus();
    await userEvent.tab();
    const remove = canvas.getByRole('button', { name: 'Delete server-log-2026-11-06.txt' });
    await expect(remove).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onDelete).toHaveBeenCalledWith('server-log-2026-11-06.txt');
    await expect(canvas.queryByText('server-log-2026-11-06.txt')).not.toBeInTheDocument();
  },
};

/**
 * An upload checked and released, as the polling of the feature delivers it: `says` names the
 * files of the person's own upload, which say their states; the others are read again in the
 * background. `isSplit` puts the second file in a list of its own, as a comment's under a ticket's.
 */
function StateChangeDemo({
  says,
  isSplit = false,
  stepMs = 200,
}: {
  says: { screenshot: boolean; setup: boolean };
  isSplit?: boolean;
  /** How long each state lasts. */
  stepMs?: number;
}) {
  const [state, setState] = useState<AttachmentState>('uploading');
  // Files of this story only: a state of a file is said once per page, which the stories share.
  const [id] = useState(() => crypto.randomUUID());
  useEffect(() => {
    const next: Partial<Record<AttachmentState, AttachmentState>> = {
      uploading: 'checking',
      checking: 'available',
    };
    const following = next[state];
    if (following === undefined) {
      return undefined;
    }
    const timer = setTimeout(() => setState(following), stepMs);
    return () => clearTimeout(timer);
  }, [state, stepMs]);
  const screenshot = (
    <AttachmentItem
      saysState={says.screenshot}
      fileName="screenshot.png"
      size={482_133}
      contentType="image/png"
      href={`#screenshot-${id}`}
      state={state}
      thumbnailUrl={THUMBNAIL}
    />
  );
  const setup = (
    <AttachmentItem
      saysState={says.setup}
      fileName="setup.zip"
      size={3_145_728}
      contentType="application/zip"
      href={`#setup-${id}`}
      state={state === 'available' ? 'infected' : 'checking'}
    />
  );
  return (
    <>
      <Announcer />
      {isSplit ? (
        <>
          <AttachmentList aria-label="Attachments">{screenshot}</AttachmentList>
          <AttachmentList aria-label="Attachments of the comment">{setup}</AttachmentList>
        </>
      ) : (
        <AttachmentList aria-label="Attachments">
          {screenshot}
          {setup}
        </AttachmentList>
      )}
    </>
  );
}

/** The live region of the page (`Announcer`). */
function announcer() {
  return document.querySelector<HTMLElement>('[data-slot="announcer"]')!;
}

// The files of the person's own upload say each change through the live region of the page, two
// items of one update together; the first render is not said, and the list has no region of its
// own (§18 situation map, item 47).
export const StateChanges: Story = {
  render: () => <StateChangeDemo says={{ screenshot: true, setup: true }} />,
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('status')).not.toBeInTheDocument();
    await expect(announcer()).toBeEmptyDOMElement();
    await waitFor(() => expect(announcer()).toHaveTextContent('screenshot.png: Checking…'));
    await waitFor(() =>
      expect(announcer()).toHaveTextContent(
        'screenshot.png: Available. setup.zip: File removed: malware detected',
      ),
    );
    await expect(
      canvas.getByRole('link', { name: 'screenshot.png (opens in a new tab)' }),
    ).toBeVisible();
  },
};

// A check that ends before "Checking…" is said withdraws it: only the outcome is said.
export const StateThatEndsAtOnce: Story = {
  render: () => <StateChangeDemo says={{ screenshot: true, setup: false }} stepMs={20} />,
  play: async () => {
    await waitFor(() => expect(announcer()).toHaveTextContent('screenshot.png: Available'));
    await expect(announcer()).not.toHaveTextContent('Checking…');
  },
};

// Two lists of one page – a ticket's and a comment's – whose own files change in one update say
// them in one message, which neither replaces.
export const StateChangesOfTwoLists: Story = {
  render: () => <StateChangeDemo says={{ screenshot: true, setup: true }} isSplit />,
  play: async () => {
    await waitFor(() =>
      expect(announcer()).toHaveTextContent(
        'screenshot.png: Available. setup.zip: File removed: malware detected',
      ),
    );
  },
};

/** One file in two places at once, whose check ends in the first before the second. */
function FileInTwoPlacesDemo() {
  const [href] = useState(() => `#log-${crypto.randomUUID()}`);
  const [ended, setEnded] = useState(0);
  const place = (order: number) => (
    <AttachmentList aria-label={`Place ${order}`}>
      <AttachmentItem
        saysState
        fileName="setup.log"
        size={24_576}
        href={href}
        state={ended >= order ? 'available' : 'checking'}
      />
    </AttachmentList>
  );
  return (
    <>
      <Announcer />
      {place(1)}
      {place(2)}
      <button type="button" onClick={() => setEnded((count) => count + 1)}>
        The check ends in the next place
      </button>
    </>
  );
}

// A form being sent and the comment it became show the same file, each with its own read: the end
// of its check is said once, by the first.
export const StateOfAFileInTwoPlaces: Story = {
  render: () => <FileInTwoPlacesDemo />,
  play: async ({ canvas, userEvent }) => {
    const next = canvas.getByRole('button', { name: 'The check ends in the next place' });
    await userEvent.click(next);
    await waitFor(() => expect(announcer()).toHaveTextContent('setup.log: Available'));
    announcer().textContent = '';
    await userEvent.click(next);
    await waitFor(() => expect(canvas.getAllByRole('link')).toHaveLength(2));
    await announcementsWritten();
    await expect(announcer()).toBeEmptyDOMElement();
  },
};

/** A file whose form leaves while it is being checked, and whose next place opens after the check. */
function FileMovedDemo() {
  const [href] = useState(() => `#log-${crypto.randomUUID()}`);
  const [place, setPlace] = useState<'form' | 'none' | 'ticket'>('form');
  return (
    <>
      <Announcer />
      {place !== 'none' && (
        <AttachmentList key={place} aria-label={place}>
          <AttachmentItem
            saysState
            fileName="setup.log"
            size={24_576}
            href={href}
            state={place === 'form' ? 'checking' : 'available'}
          />
        </AttachmentList>
      )}
      <button type="button" onClick={() => setPlace(place === 'form' ? 'none' : 'ticket')}>
        Next
      </button>
    </>
  );
}

// A new ticket's file whose check ends while the ticket is created: its page opens with the file
// available, and says so.
export const StateReachedBetweenTwoPlaces: Story = {
  render: () => <FileMovedDemo />,
  play: async ({ canvas, userEvent }) => {
    const next = canvas.getByRole('button', { name: 'Next' });
    await userEvent.click(next);
    await announcementsWritten();
    await expect(announcer()).toBeEmptyDOMElement();
    await userEvent.click(next);
    await waitFor(() => expect(announcer()).toHaveTextContent('setup.log: Available'));
  },
};

// Only the person's own file says its state; another person's file, read again in the background,
// says nothing.
export const StateChangesOfOwnFileOnly: Story = {
  render: () => <StateChangeDemo says={{ screenshot: true, setup: false }} />,
  play: async () => {
    await waitFor(() => expect(announcer()).toHaveTextContent('screenshot.png: Available'));
    await announcementsWritten();
    await expect(announcer()).not.toHaveTextContent('setup.zip');
  },
};

// Files of others only: nothing is said.
export const StateChangesUnsaid: Story = {
  render: () => <StateChangeDemo says={{ screenshot: false, setup: false }} />,
  play: async ({ canvas }) => {
    await waitFor(() =>
      expect(
        canvas.getByRole('link', { name: 'screenshot.png (opens in a new tab)' }),
      ).toBeVisible(),
    );
    await announcementsWritten();
    await expect(announcer()).toBeEmptyDOMElement();
  },
};

/** A file of a paged list whose check ends when the story lets it. */
function CheckedFileDemo() {
  const [state, setState] = useState<AttachmentState>('checking');
  return (
    <>
      <AttachmentList aria-label="Attachments">
        <AttachmentItem
          fileName="report.xlsx"
          size={24_576}
          href="#report"
          state={state}
          loadMoreId="4"
        />
      </AttachmentList>
      <button type="button" onClick={() => setState('available')}>
        The check ends
      </button>
    </>
  );
}

// The name of a file that holds the focus as the first of a new page (`LoadMore`) keeps it when
// the check ends and the name becomes a link, which is another element.
export const FocusedNameBecomesALink: Story = {
  render: () => <CheckedFileDemo />,
  play: async ({ canvas }) => {
    const name = canvas.getByText('report.xlsx');
    name.tabIndex = -1;
    name.focus();
    await expect(name).toHaveFocus();
    canvas.getByRole('button', { name: 'The check ends' }).click();
    const link = await canvas.findByRole('link', { name: 'report.xlsx' });
    await waitFor(() => expect(link).toHaveFocus());
  },
};

// A name without the focus takes none when it becomes a link: the person is elsewhere.
export const NameBecomesALinkWithTheFocusElsewhere: Story = {
  render: () => <CheckedFileDemo />,
  play: async ({ canvas }) => {
    const elsewhere = canvas.getByRole('button', { name: 'The check ends' });
    elsewhere.focus();
    elsewhere.click();
    await canvas.findByRole('link', { name: 'report.xlsx' });
    await expect(elsewhere).toHaveFocus();
  },
};

// The texts of the component come from the catalogues, also in Polish (§18.6).
export const Polish: Story = {
  globals: { locale: 'pl' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Przesyłanie…')).toBeVisible();
    await expect(canvas.getByText('Sprawdzanie…')).toBeVisible();
    await expect(canvas.getByText('Plik usunięty: wykryto złośliwe oprogramowanie')).toBeVisible();
    await expect(canvas.getByText('Plik usunięty: nie można go sprawdzić')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Usuń invoice.pdf' })).toBeVisible();
    await expect(
      canvas.getByRole('link', { name: 'screenshot.png (otwiera się w nowej karcie)' }),
    ).toHaveAttribute('target', '_blank');
    await expect(canvas.getByText('1,5 MB')).toBeVisible();
  },
};

/** The hit area of a link: its `after` element stretched over the item. */
function hitHeight(link: HTMLElement) {
  return Number.parseFloat(getComputedStyle(link, '::after').height);
}

// One column on phones; Delete and the links are 44 px targets on phones and tablets (§2.9).
export const Phone: Story = {
  globals: viewport('phone'),
  play: async ({ canvas }) => {
    const lefts = canvas
      .getAllByRole('listitem')
      .map((item) => Math.round(item.getBoundingClientRect().left));
    await expect(new Set(lefts).size).toBe(1);
    for (const button of canvas.getAllByRole('button')) {
      await expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
      await expect(button.getBoundingClientRect().width).toBeGreaterThanOrEqual(44);
    }
    for (const link of canvas.getAllByRole('link')) {
      await expect(hitHeight(link)).toBeGreaterThanOrEqual(44);
    }
  },
};

export const Tablet: Story = {
  globals: viewport('tablet'),
  play: async ({ canvas }) => {
    for (const button of canvas.getAllByRole('button')) {
      await expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    }
    for (const link of canvas.getAllByRole('link')) {
      await expect(hitHeight(link)).toBeGreaterThanOrEqual(44);
    }
  },
};

export const Desktop: Story = {
  globals: viewport('desktop'),
  play: async ({ canvas }) => {
    for (const link of canvas.getAllByRole('link')) {
      await expect(hitHeight(link)).toBeGreaterThanOrEqual(44);
    }
  },
};
