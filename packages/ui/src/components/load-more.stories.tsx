import type { Meta, StoryObj } from '@storybook/react-vite';
import { loadMoreItem } from '@trybun/ui/lib/load-more-item';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { expect, screen, spyOn, waitFor } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { Announcer } from './announcer.js';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './dialog.js';
import { LoadMore } from './load-more.js';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHeader,
} from './table.js';

const PAGE = 3;

type Layout = 'texts' | 'links' | 'table' | 'cardsAndTable' | 'picker';

/** The tickets of the pages read so far, as the layout shows them. */
function TicketRecords({ layout, ids }: { layout: Layout; ids: readonly number[] }) {
  const cards = (className?: string) => (
    <ul aria-label="Tickets" className={`flex flex-col gap-2 ${className ?? ''}`}>
      {ids.map((id) => (
        <li key={id} className="rounded-container border border-border p-3 type-body">
          {layout === 'links' ? (
            <a
              href={`#ticket-${id}`}
              className="inline-flex min-h-11 items-center"
              {...loadMoreItem(String(id))}
            >
              Ticket {id}
            </a>
          ) : (
            <span {...loadMoreItem(String(id))}>Ticket {id}</span>
          )}
          <button type="button" className="ml-2 min-h-11 px-2">
            Remove {id}
          </button>
        </li>
      ))}
    </ul>
  );
  const table = (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Ticket</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {ids.map((id) => (
          <TableRow key={id}>
            <TableRowHeader {...loadMoreItem(String(id))}>Ticket {id}</TableRowHeader>
            <TableCell>Open</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
  if (layout === 'table') {
    return table;
  }
  if (layout === 'cardsAndTable') {
    // Both are in the page, as in the lists of the application; one of them is shown.
    return (
      <>
        {cards('md:hidden')}
        <div className="hidden md:block">{table}</div>
      </>
    );
  }
  return cards();
}

/**
 * A state and a ref that always holds its latest value: the buttons of a story are clicked one
 * after another before React renders, so each must see what the click before it did.
 */
function useMirrored<T>(initial: T) {
  const [value, setValue] = useState(initial);
  const latest = useRef(initial);
  const set = (next: T) => {
    latest.current = next;
    setValue(next);
  };
  return [value, latest, set] as const;
}

/**
 * A list of `pages` pages whose next page comes when the story lets it. `archived` records stand
 * after the paged ones, as in a list of two queries; `emptyLastPage` ends with a page of nothing.
 * `invitations` is a second marked list on the page, before the paged one. `instant` reads bring
 * their page in the same update as the press, so no render shows the read under way: a fast or
 * cached response that the query library reports together with its start (#677).
 *
 * The harness is a place in general: `LoadMore` does not depend on a query library, so the stories
 * check its contract with the props a place may give. Here `isPaused` follows the connection.
 * TanStack Query sets it only while a read is paused, and its behaviour is checked with a real
 * `useInfiniteQuery` in `query-load-more.spec.tsx` of the web application ("keeps reading a page
 * whose read lost the connection, …", "says that nothing new was loaded when another read of the
 * list cancelled the read …", "keeps the error of the earlier failure away while the retry waits
 * for the connection, …", "decides a press made offline, which a read of the list replaced before
 * it started, …").
 *
 * The reads follow that library where the stories rely on it. A read made while the connection is
 * lost starts paused – not fetching – and resumes by itself when the connection returns: the read
 * of the press as a page being read, a read in the background as a read in the background, which
 * the story then ends; a press made offline replaces a paused read in the background. The promise
 * of a press settles as that of `fetchNextPage`, and only after the outcome has rendered: when its
 * page arrives or fails, or its read brings nothing new; when it is cancelled with no other read
 * of the list; and, when a read in the background replaced it – cancelled during that read, or
 * not yet started –, when that read has ended. The buttons branch on what the clicks before them
 * did (`useMirrored`).
 */
function Tickets({
  layout = 'texts',
  pages = 3,
  fails = false,
  archived = false,
  emptyLastPage = false,
  invitations = false,
  instant = false,
  label,
}: {
  layout?: Layout;
  pages?: number;
  fails?: boolean;
  archived?: boolean;
  emptyLastPage?: boolean;
  invitations?: boolean;
  instant?: boolean;
  label?: string;
}) {
  const list = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLButtonElement>(null);
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(PAGE);
  const [reads, setReads] = useState(0);
  const [isLoading, loading, setIsLoading] = useMirrored(false);
  const [isBusy, busy, setIsBusy] = useMirrored(false);
  const [isPaused, offline, setIsPaused] = useMirrored(false);
  const [isReading, setIsReading] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [invited, setInvited] = useState(1);
  /** The read of the press: its promise settles once its outcome has rendered. */
  const read = useRef<{ settle: () => void; joined: boolean } | null>(null);
  /** A read in the background made while the connection is lost waits for it. */
  const waitingRead = useRef(false);
  const [toSettle, setToSettle] = useState(0);
  const [promise, setPromise] = useState<'none' | 'pending' | 'settled'>('none');
  useEffect(() => {
    if (toSettle > 0 && read.current !== null) {
      read.current.settle();
      read.current = null;
      setPromise('settled');
    }
  }, [toSettle]);
  const endTheRead = () => {
    if (read.current !== null) {
      setToSettle((value) => value + 1);
    }
  };
  const ids = [
    ...Array.from({ length: count }, (_, index) => index + 1),
    ...(archived ? [101, 102] : []),
  ];
  const shared = {
    hasNextPage: page < pages,
    isLoading,
    isBusy,
    isPaused,
    onReadingChange: setIsReading,
    hasFailed,
    onLoadMore: () =>
      new Promise<void>((settle) => {
        read.current = { settle, joined: false };
        setPromise('pending');
        setReads((value) => value + 1);
        setHasFailed(false);
        if (instant) {
          setPage((value) => value + 1);
          setCount((value) => value + PAGE);
          endTheRead();
          return;
        }
        // Without the connection the read starts paused, and takes the place of a paused read in
        // the background, which it cancels.
        if (offline.current) {
          waitingRead.current = false;
        }
        setIsLoading(!offline.current);
      }),
    ...(label === undefined ? {} : { label }),
  };
  return (
    <div className="flex max-w-md flex-col gap-4">
      {invitations && (
        <ul aria-label="Invitations">
          {Array.from({ length: invited }, (_, index) => (
            <li key={index}>
              <span {...loadMoreItem(`invitation-${index}`)}>Invitation {index + 1}</span>
            </li>
          ))}
        </ul>
      )}
      {layout === 'picker' ? (
        <button ref={picker} type="button" className="min-h-11 border border-border px-3 text-left">
          Choose a project ({count})
        </button>
      ) : (
        <div ref={list} className="contents">
          <TicketRecords layout={layout} ids={ids} />
        </div>
      )}
      {layout === 'picker' ? (
        <LoadMore {...shared} itemCount={count} fallbackFocus={picker} />
      ) : (
        <LoadMore {...shared} list={list} />
      )}
      <output aria-label="Reads">{reads}</output>
      <output aria-label="Read of the press">{isReading ? 'under way' : 'none'}</output>
      <output aria-label="Promise of the press">{promise}</output>
      <button
        type="button"
        onClick={() => {
          setIsLoading(false);
          endTheRead();
          if (fails) {
            setHasFailed(true);
            return;
          }
          setPage((value) => value + 1);
          if (!(emptyLastPage && page + 1 === pages)) {
            setCount((value) => value + PAGE);
          }
        }}
      >
        The page arrives
      </button>
      <button
        type="button"
        onClick={() => {
          if (busy.current) {
            // The read in the background ends, and with it a read of the press that it replaced.
            if (read.current?.joined === true) {
              endTheRead();
            }
            setIsBusy(false);
            return;
          }
          if (read.current !== null && !loading.current) {
            // It replaces a read of the press that has not started (the browser was offline).
            read.current.joined = true;
          }
          if (offline.current) {
            // It starts paused: not fetching until the connection returns.
            waitingRead.current = true;
            return;
          }
          setIsBusy(true);
        }}
      >
        Read again in the background
      </button>
      <button type="button" onClick={() => setIsLoading(true)}>
        The read starts
      </button>
      <button
        type="button"
        onClick={() => {
          setIsLoading(false);
          if (read.current === null) {
            return;
          }
          if (busy.current) {
            // Cancelled by the read in the background: it ends with that read.
            read.current.joined = true;
          } else if (!offline.current) {
            // Cancelled with no other read of the list.
            endTheRead();
          }
          // Offline this models an attempt that failed and waits for the connection: a read that
          // a place cancels while it waits ends at once, which no story needs.
        }}
      >
        The read is cancelled
      </button>
      <button
        type="button"
        onClick={() => {
          // E.g. every record of the page is already shown.
          setIsLoading(false);
          endTheRead();
        }}
      >
        The read brings nothing new
      </button>
      <button type="button" onClick={() => setCount((value) => value + 1)}>
        A record is added elsewhere
      </button>
      <button type="button" onClick={() => setPage(pages)}>
        The list ends
      </button>
      <button type="button" onClick={() => setHasFailed((value) => !value)}>
        An error is shown
      </button>
      <button
        type="button"
        onClick={() => {
          if (!offline.current) {
            setIsPaused(true);
            return;
          }
          setIsPaused(false);
          // The reads that wait resume by themselves.
          if (waitingRead.current) {
            waitingRead.current = false;
            setIsBusy(true);
          } else if (read.current !== null && !read.current.joined && !loading.current) {
            setIsLoading(true);
          }
        }}
      >
        The connection changes
      </button>
      <button type="button" onClick={() => setPage(1)}>
        The list has pages again
      </button>
      <button
        type="button"
        onClick={() => {
          // A place that breaks the contract: the promise settles before its outcome shows.
          read.current?.settle();
          read.current = null;
        }}
      >
        The read ends before its outcome shows
      </button>
      <button type="button" onClick={() => setInvited((value) => value + 1)}>
        An invitation arrives
      </button>
    </div>
  );
}

/** The list in a modal dialog, as the edit history of a comment. */
function TicketsInADialog({ children }: { children: ReactNode }) {
  return (
    <Dialog defaultOpen>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tickets</DialogTitle>
          <DialogDescription>The tickets of the project.</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

const meta = {
  title: 'Components/LoadMore',
  component: LoadMore,
  args: {
    hasNextPage: true,
    isLoading: false,
    onLoadMore: () => Promise.resolve(),
    list: { current: null },
  },
  render: () => <Tickets />,
} satisfies Meta<typeof LoadMore>;

export default meta;

type Story = StoryObj<typeof meta>;

const showMore = () => screen.getByRole('button', { name: /Show more|Loading/ });
const status = () => screen.getByRole('status', { name: '' });
const reads = () => screen.getByRole('status', { name: 'Reads' });
const promiseOfThePress = () => screen.getByRole('status', { name: 'Promise of the press' });

/** Presses the button of the list, as a person on it does. */
async function press() {
  const button = showMore();
  button.focus();
  button.click();
  // The button stays pending with its label; its status says what is read (ADR 0023).
  await waitFor(() => expect(button).toHaveAttribute('data-pending'));
  await expect(button).toHaveTextContent('Show more');
}

function arrive() {
  screen.getByRole('button', { name: 'The page arrives' }).click();
}

function demo(name: string) {
  screen.getByRole('button', { name }).click();
}

/** Presses the button of the list and lets its page arrive. */
async function loadPage() {
  await press();
  arrive();
}

// While its page is read the button says so, cannot be pressed again and keeps the focus: it is
// `aria-disabled`, not `disabled`, which would drop the focus to the document.
export const Loading: Story = {
  play: async ({ userEvent }) => {
    const button = showMore();
    await expect(status()).toBeEmptyDOMElement();
    // The status is for screen readers only.
    await expect(status().getBoundingClientRect().width).toBeLessThanOrEqual(1);
    await press();
    // The status says it too: the changed name of a focused button is not announced reliably.
    await expect(status()).toHaveTextContent('Loading…');
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    await expect(button).not.toHaveAttribute('disabled');
    await expect(button).toHaveFocus();
    // It looks disabled – dimmed only as far as its text keeps a contrast of 4.5:1 (ADR 0018) –,
    // and a click still reaches it, so the focus stays on it (#741).
    await waitFor(() => expect(getComputedStyle(button).opacity).toBe('0.8'));
    await expect(getComputedStyle(button).pointerEvents).not.toBe('none');
    // A second press reads nothing more, and a double click with the pointer leaves the focus on
    // the button.
    await expect(reads()).toHaveTextContent('1');
    button.click();
    await userEvent.dblClick(button);
    await expect(reads()).toHaveTextContent('1');
    await expect(button).toHaveFocus();
  },
};

// When the page has come, the focus is on the name of its first record – never on the button
// inside it that removes the record – with the focus indicator of the library, and nothing is
// announced: the record is the message.
export const FocusOnTheFirstNewRecord: Story = {
  play: async () => {
    await loadPage();
    const firstNew = await screen.findByText('Ticket 4');
    await waitFor(() => expect(firstNew).toHaveFocus());
    await expect(firstNew).toHaveAttribute('tabindex', '-1');
    await expect(status()).toBeEmptyDOMElement();
    await waitFor(() => expect(getComputedStyle(firstNew).outlineStyle).toBe('solid'));
    await expect(getComputedStyle(firstNew).outlineWidth).toBe('2px');
    // The button is back for the next page.
    await expect(showMore()).toHaveAttribute('aria-disabled', 'false');
    // The text was focusable for the script only, and only until the focus left it. A window that
    // loses the focus blurs it too, but keeps it as the active element: it stays focusable, so
    // the person who returns finds their place.
    firstNew.dispatchEvent(new FocusEvent('blur'));
    await expect(firstNew).toHaveAttribute('tabindex', '-1');
    showMore().focus();
    await expect(firstNew).not.toHaveAttribute('tabindex');
  },
};

// A click gives the button the focus where the browser does not (Safari), so the person who
// clicked is still "on the button" when the page comes.
export const PressedWithoutFocus: Story = {
  play: async () => {
    await expect(document.body).toHaveFocus();
    showMore().click();
    await waitFor(() => expect(showMore()).toHaveAttribute('data-pending'));
    arrive();
    await waitFor(() => expect(screen.getByText('Ticket 4')).toHaveFocus());
  },
};

// A record with a link takes the focus on its link, which keeps its own tab stop.
export const FocusOnTheLinkOfTheRecord: Story = {
  render: () => <Tickets layout="links" />,
  play: async () => {
    await loadPage();
    const link = await screen.findByRole('link', { name: 'Ticket 4' });
    await waitFor(() => expect(link).toHaveFocus());
    await expect(link).not.toHaveAttribute('tabindex');
  },
};

// In a table the row header of the first new row takes the focus; its indicator is inside the cell.
export const TableRows: Story = {
  render: () => <Tickets layout="table" />,
  play: async () => {
    await loadPage();
    const header = await screen.findByRole('rowheader', { name: 'Ticket 4' });
    await waitFor(() => expect(header).toHaveFocus());
    await waitFor(() => expect(getComputedStyle(header).outlineOffset).toBe('-2px'));
  },
};

// A list rendered as cards and as a table: the focus goes to the one that is shown.
export const CardsAndTableOnDesktop: Story = {
  render: () => <Tickets layout="cardsAndTable" />,
  globals: viewport('desktop'),
  play: async () => {
    await loadPage();
    const header = await screen.findByRole('rowheader', { name: 'Ticket 4' });
    await waitFor(() => expect(header).toHaveFocus());
  },
};

export const CardsAndTableOnAPhone: Story = {
  render: () => <Tickets layout="cardsAndTable" />,
  globals: viewport('phone'),
  play: async () => {
    await loadPage();
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(2 * PAGE));
    await waitFor(() => expect(document.activeElement).toHaveTextContent('Ticket 4'));
    await expect(document.activeElement?.closest('li')).not.toBeNull();
  },
};

// New records that come before records already shown – a list of two queries – are found by
// their IDs, not by their place: the focus is on the first of them.
export const NewRecordsBeforeOldOnes: Story = {
  render: () => <Tickets archived />,
  play: async () => {
    await loadPage();
    await waitFor(() => expect(screen.getByText('Ticket 4')).toHaveFocus());
    await expect(screen.getAllByRole('listitem').at(-1)).toHaveTextContent('Ticket 102');
  },
};

// The last page removes the button only after the focus has left it: the focus is on the first new
// record, not lost to the document.
export const LastPage: Story = {
  play: async () => {
    await loadPage();
    await waitFor(() => expect(screen.getByText('Ticket 4')).toHaveFocus());
    await press();
    // The button that stays until the focus has left it can never be pressed for a page that
    // does not exist: it is not enabled again, not even for the one render before it goes.
    const enabledAgain: MutationRecord[] = [];
    const observer = new MutationObserver((records) => enabledAgain.push(...records));
    observer.observe(showMore(), { attributes: true, attributeFilter: ['aria-disabled'] });
    arrive();
    await waitFor(() => expect(screen.getByText('Ticket 7')).toHaveFocus());
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull());
    enabledAgain.push(...observer.takeRecords());
    observer.disconnect();
    await expect(enabledAgain).toHaveLength(0);
    await expect(screen.getByText('Ticket 7')).toHaveFocus();
    await expect(status()).toBeEmptyDOMElement();
  },
};

// In a modal dialog the last page leaves the focus on the first new record, not on the dialog.
export const LastPageInADialog: Story = {
  render: () => (
    <TicketsInADialog>
      <Tickets pages={2} />
    </TicketsInADialog>
  ),
  play: async () => {
    await waitFor(() => expect(screen.getByRole('dialog')).toBeVisible());
    await loadPage();
    await waitFor(() => expect(screen.getByText('Ticket 4')).toHaveFocus());
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull());
    // Also after the frame in which the dialog restores a lost focus to itself.
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await expect(screen.getByText('Ticket 4')).toHaveFocus();
  },
};

// A last page that shows nothing new: the focus goes to the last record, and the status says that
// all are shown.
export const LastPageWithNothingNew: Story = {
  render: () => <Tickets pages={2} emptyLastPage />,
  play: async () => {
    await loadPage();
    await waitFor(() => expect(screen.getByText('Ticket 3')).toHaveFocus());
    await waitFor(() => expect(status()).toHaveTextContent('All items are shown'));
    await expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
  },
};

// A list that is not on the page – the options of a closed picker: the focus stays on the button
// and the status says how many came; the last page leaves the focus on the picker.
export const ListOutOfThePage: Story = {
  render: () => <Tickets layout="picker" label="Show more projects" />,
  play: async () => {
    const button = screen.getByRole('button', { name: 'Show more projects' });
    button.focus();
    button.click();
    await waitFor(() => expect(button).toHaveAttribute('data-pending'));
    arrive();
    await waitFor(() => expect(status()).toHaveTextContent('3 more items loaded'));
    await expect(button).toHaveFocus();
    button.click();
    // A press replaces the status, so the same text is announced again.
    await waitFor(() => expect(status()).toHaveTextContent('Loading…'));
    await waitFor(() => expect(button).toHaveAttribute('data-pending'));
    arrive();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Choose a project (9)' })).toHaveFocus(),
    );
    await waitFor(() => expect(status()).toHaveTextContent('3 more items loaded'));
    await expect(screen.queryByRole('button', { name: /Show more/ })).toBeNull();
  },
};

// A page that comes in the same update as the press – no render shows its read under way – is
// decided as any other: the focus goes to its first record, and the button takes the next press
// (#677).
export const PageBeforeALoadingRender: Story = {
  render: () => <Tickets instant />,
  play: async () => {
    const button = showMore();
    button.focus();
    button.click();
    await waitFor(() => expect(screen.getByText('Ticket 4')).toHaveFocus());
    await expect(status()).toBeEmptyDOMElement();
    await expect(showMore()).toHaveAttribute('aria-disabled', 'false');
    showMore().focus();
    showMore().click();
    await waitFor(() => expect(screen.getByText('Ticket 7')).toHaveFocus());
    await expect(reads()).toHaveTextContent('2');
  },
};

// A promise that settles while the place still shows the read under way does not decide the press:
// its outcome does, once it shows.
export const ReadThatEndsBeforeItsOutcomeShows: Story = {
  play: async () => {
    await press();
    demo('The read ends before its outcome shows');
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await expect(showMore()).toHaveAttribute('data-pending');
    await expect(showMore()).toHaveFocus();
    await expect(status()).toHaveTextContent('Loading…');
    arrive();
    await waitFor(() => expect(screen.getByText('Ticket 4')).toHaveFocus());
    await expect(status()).toBeEmptyDOMElement();
  },
};

/** A button whose read the story ends after the list has gone from the page. */
function ListThatGoes() {
  const [isShown, setIsShown] = useState(true);
  const [reads, setReads] = useState(0);
  const settle = useRef<() => void>(() => {});
  return (
    <div className="flex flex-col gap-2">
      {isShown && (
        <LoadMore
          hasNextPage
          isLoading={false}
          onLoadMore={() =>
            new Promise<void>((resolve) => {
              setReads((value) => value + 1);
              settle.current = resolve;
            })
          }
          list={{ current: null }}
        />
      )}
      <button type="button" onClick={() => setIsShown(false)}>
        The list goes
      </button>
      <button type="button" onClick={() => settle.current()}>
        The read ends
      </button>
      <output aria-label="Reads">{reads}</output>
    </div>
  );
}

// Until its read has ended the press is not decided, also when the place shows no read under way –
// the page has rendered before its promise settled: the button takes no second press, which would
// take the place of the first.
export const PressNotDecidedYet: Story = {
  render: () => <ListThatGoes />,
  play: async () => {
    const button = showMore();
    button.focus();
    button.click();
    await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'true'));
    button.click();
    await expect(reads()).toHaveTextContent('1');
    demo('The read ends');
    await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'false'));
  },
};

/** A button whose read fails as `read` does: its promise rejects, or it throws. */
function ReadThatFails({ read }: { read: () => Promise<unknown> }) {
  return <LoadMore hasNextPage isLoading={false} onLoadMore={read} list={{ current: null }} />;
}

// A read whose promise rejects, or that throws, ends all the same: the press is decided, and the
// button takes the next press.
export const ReadWhosePromiseRejects: Story = {
  render: () => <ReadThatFails read={() => Promise.reject(new Error('The read failed.'))} />,
  play: async () => {
    showMore().focus();
    showMore().click();
    await waitFor(() => expect(status()).toHaveTextContent('Nothing new was loaded. Try again.'));
    await expect(showMore()).toHaveAttribute('aria-disabled', 'false');
    await expect(showMore()).toHaveFocus();
  },
};

const THROWN = new Error('The place could not start the read.');

// A throw is an error of the place – a read never throws –: it is reported, and the press ends.
export const ReadThatThrows: Story = {
  render: () => (
    <ReadThatFails
      read={() => {
        throw THROWN;
      }}
    />
  ),
  play: async (context) => {
    // The report is stubbed: a reported error would fail the story in the test runner and in the
    // catalogue, which both collect the errors of the window.
    const reported = spyOn(window, 'reportError').mockImplementation(() => {});
    try {
      await ReadWhosePromiseRejects.play?.(context);
      await expect(reported).toHaveBeenCalledTimes(1);
      await expect(reported).toHaveBeenCalledWith(THROWN);
    } finally {
      reported.mockRestore();
    }
  },
};

// A read that ends after its button has gone from the page – the person left the list – does
// nothing: no error, and the focus is left where it is.
export const ReadThatEndsAfterTheListHasGone: Story = {
  render: () => <ListThatGoes />,
  play: async () => {
    const errors: unknown[] = [];
    const onError = (event: ErrorEvent) => errors.push(event.error);
    window.addEventListener('error', onError);
    showMore().focus();
    showMore().click();
    demo('The list goes');
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /Show more|Loading/ })).toBeNull(),
    );
    const elsewhere = screen.getByRole('button', { name: 'The read ends' });
    elsewhere.focus();
    elsewhere.click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    window.removeEventListener('error', onError);
    await expect(errors).toEqual([]);
    await expect(elsewhere).toHaveFocus();
  },
};

// The same for a list that is not on the page: the status says how many came.
export const PageBeforeALoadingRenderOutOfThePage: Story = {
  render: () => <Tickets layout="picker" label="Show more projects" instant />,
  play: async () => {
    const button = screen.getByRole('button', { name: 'Show more projects' });
    button.focus();
    button.click();
    await waitFor(() => expect(status()).toHaveTextContent('3 more items loaded'));
    await expect(button).toHaveFocus();
  },
};

// A page that fails says nothing here – the place shows the error – and the focus stays on the
// button for the retry.
export const FailedPage: Story = {
  render: () => <Tickets fails />,
  play: async () => {
    await loadPage();
    const button = showMore();
    await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'false'));
    await expect(button).toHaveFocus();
    await expect(status()).toBeEmptyDOMElement();
    await expect(screen.getAllByRole('listitem')).toHaveLength(PAGE);
  },
};

// An error that the place shows is not that of a page that came – it is of another query of the
// list, or an old one –: the page is treated as any other.
export const PageBesideAnError: Story = {
  play: async () => {
    await press();
    demo('An error is shown');
    arrive();
    await waitFor(() => expect(screen.getByText('Ticket 4')).toHaveFocus());
  },
};

// A retry that another read of the list cancels is decided when that read has ended, although
// the error of the earlier failure is shown until then: here that read succeeds.
export const CancelledRetry: Story = {
  play: async () => {
    await press();
    demo('An error is shown');
    demo('Read again in the background');
    demo('The read is cancelled');
    await waitFor(() => expect(showMore()).toHaveTextContent('Show more'));
    await expect(status()).toBeEmptyDOMElement();
    await expect(promiseOfThePress()).toHaveTextContent('pending');
    demo('An error is shown');
    demo('Read again in the background');
    await waitFor(() => expect(status()).toHaveTextContent('Nothing new was loaded. Try again.'));
    await expect(showMore()).toHaveFocus();
  },
};

// A read that loses the connection waits for it and continues by itself: the button keeps reading,
// the status says what it waits for, and the page is decided when it has come.
export const ReadThatWaitsForTheConnection: Story = {
  play: async () => {
    await press();
    demo('The connection changes');
    demo('The read is cancelled');
    const button = showMore();
    await waitFor(() =>
      expect(status()).toHaveTextContent(
        "You're offline – loading resumes when the connection returns.",
      ),
    );
    await expect(button).toHaveAttribute('data-pending');
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    await expect(button).toHaveFocus();
    await expect(promiseOfThePress()).toHaveTextContent('pending');
    // The place is told that the read goes on, so it keeps the error of an earlier failure away.
    const readOfThePress = screen.getByRole('status', { name: 'Read of the press' });
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await expect(readOfThePress).toHaveTextContent('under way');
    // The read resumes by itself with the connection.
    demo('The connection changes');
    await waitFor(() => expect(status()).toHaveTextContent('Loading…'));
    await expect(readOfThePress).toHaveTextContent('under way');
    arrive();
    await waitFor(() => expect(screen.getByText('Ticket 4')).toHaveFocus());
    await expect(status()).toBeEmptyDOMElement();
    await waitFor(() => expect(readOfThePress).toHaveTextContent('none'));
  },
};

// A press made while the connection is lost: its read has not started, and waits all the same.
export const PressWithoutAConnection: Story = {
  play: async () => {
    demo('The connection changes');
    const button = showMore();
    button.focus();
    button.click();
    await waitFor(() =>
      expect(status()).toHaveTextContent(
        "You're offline – loading resumes when the connection returns.",
      ),
    );
    await expect(button).toHaveAttribute('data-pending');
    await waitFor(() =>
      expect(screen.getByRole('status', { name: 'Read of the press' })).toHaveTextContent(
        'under way',
      ),
    );
  },
};

// A list that waits for the connection without a press of this button is not being read by it.
export const ConnectionLostWithoutAPress: Story = {
  play: async () => {
    demo('The connection changes');
    // A read in the background waits too, without fetching: the button still takes a press.
    demo('Read again in the background');
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await expect(showMore()).toHaveTextContent('Show more');
    await expect(showMore()).toHaveAttribute('aria-disabled', 'false');
    await expect(status()).toBeEmptyDOMElement();
  },
};

// Nor is it after a press whose page has come: that read is decided.
export const ConnectionLostAfterThePage: Story = {
  play: async () => {
    await loadPage();
    await waitFor(() => expect(screen.getByText('Ticket 4')).toHaveFocus());
    demo('The connection changes');
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await expect(showMore()).toHaveTextContent('Show more');
    await expect(showMore()).toHaveAttribute('aria-disabled', 'false');
    await expect(status()).toBeEmptyDOMElement();
  },
};

// A page that has come is not held back by a read of the list that waits for the connection –
// that of another query of a list of two.
export const PageBesideAWaitForTheConnection: Story = {
  play: async () => {
    await press();
    demo('The connection changes');
    arrive();
    await waitFor(() => expect(screen.getByText('Ticket 4')).toHaveFocus());
    await expect(showMore()).toHaveTextContent('Show more');
  },
};

// A read that fails when no page is left: the error is the message, so the status says nothing,
// and the focus goes to the last record before the button is removed.
export const FailedReadOfAListThatEnded: Story = {
  render: () => <Tickets fails />,
  play: async () => {
    await press();
    demo('The list ends');
    arrive();
    await waitFor(() => expect(screen.getByText('Ticket 3')).toHaveFocus());
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull());
    await expect(status()).toBeEmptyDOMElement();
  },
};

// A read in the background that takes the place of a read not yet started – both wait for the
// connection – is decided as a cancelled one, when that read has ended.
export const ReadReplacedBeforeItStarted: Story = {
  play: async () => {
    demo('The connection changes');
    const button = showMore();
    button.focus();
    button.click();
    await waitFor(() => expect(reads()).toHaveTextContent('1'));
    demo('Read again in the background');
    await waitFor(() =>
      expect(status()).toHaveTextContent(
        "You're offline – loading resumes when the connection returns.",
      ),
    );
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    // The connection returns: the read in the background resumes, and the press waits for it.
    demo('The connection changes');
    await waitFor(() => expect(button).toHaveTextContent('Show more'));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    await expect(promiseOfThePress()).toHaveTextContent('pending');
    demo('Read again in the background');
    await waitFor(() => expect(status()).toHaveTextContent('Nothing new was loaded. Try again.'));
    await expect(button).toHaveFocus();
  },
};

// The focus of a person who moved on during the read is left alone; the status tells them how
// many records came.
export const FocusElsewhere: Story = {
  play: async () => {
    await press();
    const elsewhere = screen.getByRole('button', { name: 'Remove 1' });
    elsewhere.focus();
    arrive();
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(2 * PAGE));
    await waitFor(() => expect(status()).toHaveTextContent('3 more items loaded'));
    await expect(elsewhere).toHaveFocus();
  },
};

// A focus that is on nothing – the person clicked beside the list during the read – is not on the
// button: it is left alone, and the status speaks.
export const FocusOnNothing: Story = {
  play: async () => {
    await press();
    showMore().blur();
    await expect(document.body).toHaveFocus();
    arrive();
    await waitFor(() => expect(status()).toHaveTextContent('3 more items loaded'));
    await expect(document.body).toHaveFocus();
  },
};

// Only the records of its own list count: a record that another marked list of the page gains
// during the read neither takes the focus nor is counted.
export const AnotherMarkedList: Story = {
  render: () => <Tickets invitations />,
  play: async () => {
    await press();
    demo('An invitation arrives');
    arrive();
    await waitFor(() => expect(screen.getByText('Ticket 4')).toHaveFocus());
    await press();
    const elsewhere = screen.getByRole('button', { name: 'Remove 1' });
    elsewhere.focus();
    demo('An invitation arrives');
    arrive();
    await waitFor(() => expect(status()).toHaveTextContent('3 more items loaded'));
  },
};

// A read that another read of the list cancelled ends without a page and without an error: the
// status says that nothing new was loaded, and the focus stays on the button, which reads again.
export const CancelledRead: Story = {
  play: async () => {
    await press();
    demo('The read is cancelled');
    const button = showMore();
    await waitFor(() => expect(status()).toHaveTextContent('Nothing new was loaded. Try again.'));
    await expect(button).toHaveTextContent('Show more');
    await expect(button).toHaveFocus();
    await expect(screen.getAllByRole('listitem')).toHaveLength(PAGE);
    await loadPage();
    await waitFor(() => expect(screen.getByText('Ticket 4')).toHaveFocus());
    await expect(status()).toBeEmptyDOMElement();
  },
};

// The read that cancelled it is still running: the button takes no press, so nothing is said until
// that read has ended – then the button reads again.
export const CancelledByAReadInTheBackground: Story = {
  play: async () => {
    await press();
    demo('Read again in the background');
    demo('The read is cancelled');
    const button = showMore();
    await waitFor(() => expect(button).toHaveTextContent('Show more'));
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    await expect(status()).toBeEmptyDOMElement();
    // The read of the press goes on as the read that cancelled it.
    await expect(promiseOfThePress()).toHaveTextContent('pending');
    demo('Read again in the background');
    await waitFor(() => expect(status()).toHaveTextContent('Nothing new was loaded. Try again.'));
    await expect(promiseOfThePress()).toHaveTextContent('settled');
    await expect(button).toHaveAttribute('aria-disabled', 'false');
    await expect(button).toHaveFocus();
  },
};

// In a list of two queries the read of the press can end with nothing new while the other query
// is read in the background: nothing is said while the button takes no press – then it reads again.
export const NothingNewBesideAnotherRead: Story = {
  play: async () => {
    await press();
    demo('Read again in the background');
    demo('The read brings nothing new');
    await waitFor(() => expect(promiseOfThePress()).toHaveTextContent('settled'));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await expect(status()).toBeEmptyDOMElement();
    await expect(showMore()).toHaveAttribute('aria-disabled', 'true');
    demo('Read again in the background');
    await waitFor(() => expect(status()).toHaveTextContent('Nothing new was loaded. Try again.'));
    await expect(showMore()).toHaveAttribute('aria-disabled', 'false');
    await expect(showMore()).toHaveFocus();
  },
};

// The same while the other query waits for the connection: the status says what is awaited.
export const NothingNewBesideAWaitForTheConnection: Story = {
  play: async () => {
    await press();
    // The other query is read again without the connection: its read waits.
    demo('The connection changes');
    demo('Read again in the background');
    demo('The read brings nothing new');
    await waitFor(() => expect(promiseOfThePress()).toHaveTextContent('settled'));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await expect(status()).toHaveTextContent(
      "You're offline – loading resumes when the connection returns.",
    );
    // The connection returns: that read resumes, and the press waits until it has ended.
    demo('The connection changes');
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await expect(status()).toBeEmptyDOMElement();
    await expect(showMore()).toHaveAttribute('aria-disabled', 'true');
    demo('Read again in the background');
    await waitFor(() => expect(status()).toHaveTextContent('Nothing new was loaded. Try again.'));
    await expect(showMore()).toHaveFocus();
  },
};

// A press made while a read in the background waits for the connection takes the place of that
// read: it resumes with the connection as the read of the press, and its page takes the focus.
export const PressThatReplacesAPausedRead: Story = {
  play: async () => {
    demo('The connection changes');
    demo('Read again in the background');
    showMore().focus();
    showMore().click();
    await waitFor(() => expect(reads()).toHaveTextContent('1'));
    demo('The connection changes');
    await waitFor(() => expect(status()).toHaveTextContent('Loading…'));
    arrive();
    await waitFor(() => expect(screen.getByText('Ticket 4')).toHaveFocus());
    await expect(promiseOfThePress()).toHaveTextContent('settled');
  },
};

// A guard of the contract: a place may report `isPaused` that is not that of the read of the press
// (TanStack Query does not, from one query). While a page is read the button stays with the focus
// and says so, also as the list has ended meanwhile.
export const ConnectionLostWhileTheLastPageIsRead: Story = {
  play: async () => {
    await press();
    demo('The connection changes');
    demo('The list ends');
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await expect(showMore()).toHaveFocus();
    await expect(showMore()).toHaveAttribute('data-pending');
    await expect(promiseOfThePress()).toHaveTextContent('pending');
  },
};

// A page that has come is not held back by a read that starts right after it.
export const PageFollowedByAReadInTheBackground: Story = {
  play: async () => {
    await press();
    demo('Read again in the background');
    arrive();
    await waitFor(() => expect(screen.getByText('Ticket 4')).toHaveFocus());
    await expect(showMore()).toHaveAttribute('aria-disabled', 'true');
  },
};

// When that read ends the list, the focus goes to the last record before the button is removed.
export const CancelledByAReadThatEndsTheList: Story = {
  play: async () => {
    await press();
    demo('Read again in the background');
    demo('The read is cancelled');
    demo('The list ends');
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await expect(showMore()).toHaveFocus();
    await expect(promiseOfThePress()).toHaveTextContent('pending');
    demo('Read again in the background');
    await waitFor(() => expect(screen.getByText('Ticket 3')).toHaveFocus());
    await waitFor(() => expect(status()).toHaveTextContent('All items are shown'));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull());
  },
};

// A read in the background that ends the list under the person who rests on the button, without
// a press, moves the focus to the last record too; the button of a person elsewhere just goes.
export const ListThatEndsUnderTheButton: Story = {
  play: async () => {
    showMore().focus();
    // A window that loses the focus blurs the button, which stays the active element: it is kept.
    showMore().dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    const statusBefore = status();
    demo('The list ends');
    await waitFor(() => expect(screen.getByText('Ticket 3')).toHaveFocus());
    await waitFor(() => expect(status()).toHaveTextContent('All items are shown'));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull());
    // The status is the element that was there before its text came (ARIA22), not a new one.
    await expect(status()).toBe(statusBefore);
  },
};

// While a read is under way the button stays, also when the list has ended meanwhile: the end of
// the read decides.
export const ListThatEndsDuringARead: Story = {
  play: async () => {
    showMore().focus();
    demo('The read starts');
    await waitFor(() => expect(showMore()).toHaveAttribute('data-pending'));
    demo('The list ends');
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await expect(showMore()).toHaveFocus();
    await expect(status()).toHaveTextContent('Loading…');
    demo('The read is cancelled');
    await waitFor(() => expect(screen.getByText('Ticket 3')).toHaveFocus());
    await waitFor(() => expect(status()).toHaveTextContent('All items are shown'));
  },
};

// A press whose read has not started yet – it waits for the connection –, and then the list ends:
// the button does not stay until the connection returns, the focus goes to the last record.
export const ListThatEndsBeforeTheReadStarts: Story = {
  play: async () => {
    demo('The connection changes');
    const button = showMore();
    button.focus();
    button.click();
    await waitFor(() => expect(reads()).toHaveTextContent('1'));
    demo('The list ends');
    await waitFor(() => expect(screen.getByText('Ticket 3')).toHaveFocus());
    await waitFor(() => expect(status()).toHaveTextContent('All items are shown'));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull());
    // The press is over with its list: its read, which resumes when the connection returns and
    // ends with nothing new, decides nothing, and what the list gains later is not taken for its
    // page.
    demo('The connection changes');
    demo('The read brings nothing new');
    await waitFor(() => expect(promiseOfThePress()).toHaveTextContent('settled'));
    demo('The list has pages again');
    demo('Read again in the background');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Show more' })).toHaveAttribute(
        'aria-disabled',
        'true',
      ),
    );
    demo('A record is added elsewhere');
    await screen.findByText('Ticket 4');
    demo('Read again in the background');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Show more' })).toHaveAttribute(
        'aria-disabled',
        'false',
      ),
    );
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await expect(status()).toHaveTextContent('All items are shown');
  },
};

export const ListThatEndsWithTheFocusElsewhere: Story = {
  play: async () => {
    const elsewhere = screen.getByRole('button', { name: 'Remove 1' });
    elsewhere.focus();
    demo('The list ends');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull());
    await expect(elsewhere).toHaveFocus();
    await expect(screen.queryByRole('status', { name: '' })).toBeNull();
  },
};

// A read that has not started – the browser is offline, and the query waits – ends nothing: what
// changes meanwhile is not taken for its page, and the page that comes when the connection has
// returned is.
export const ReadThatStartsLater: Story = {
  render: () => <Tickets layout="picker" />,
  play: async () => {
    demo('The connection changes');
    const button = showMore();
    button.focus();
    button.click();
    await waitFor(() => expect(reads()).toHaveTextContent('1'));
    demo('A record is added elsewhere');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Choose a project (4)' })).toBeVisible(),
    );
    await expect(status()).toHaveTextContent(
      "You're offline – loading resumes when the connection returns.",
    );
    // The read resumes by itself with the connection.
    demo('The connection changes');
    await waitFor(() => expect(status()).toHaveTextContent('Loading…'));
    arrive();
    await waitFor(() => expect(status()).toHaveTextContent('4 more items loaded'));
  },
};

// A page is announced once: what the list gains later, without a press, is not.
export const ChangeAfterThePage: Story = {
  render: () => <Tickets layout="picker" />,
  play: async () => {
    await loadPage();
    await waitFor(() => expect(status()).toHaveTextContent('3 more items loaded'));
    demo('A record is added elsewhere');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Choose a project (7)' })).toBeVisible(),
    );
    await expect(status()).toHaveTextContent('3 more items loaded');
  },
};

// While the list is read again in the background the button cannot be pressed, and keeps its text;
// no read of its own is under way, so it shows no spinner (ADR 0023).
export const BusyInTheBackground: Story = {
  play: async () => {
    screen.getByRole('button', { name: 'Read again in the background' }).click();
    const button = screen.getByRole('button', { name: 'Show more' });
    await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'true'));
    button.click();
    await expect(button).toHaveTextContent('Show more');
    await expect(button).not.toHaveAttribute('data-pending');
    await expect(button.querySelector('[data-slot="button-spinner"]')).toBeNull();
    await expect(reads()).toHaveTextContent('0');
  },
};

// While its page is read the button keeps its label and shows the spinner in place of an icon; the
// announcer of the page says nothing, as the status of the list says what is read (ADR 0023).
export const PendingWhileItsPageIsRead: Story = {
  render: () => (
    <>
      <Tickets />
      <Announcer />
    </>
  ),
  play: async () => {
    await press();
    const button = showMore();
    await expect(button.querySelector('[data-slot="button-spinner"]')).not.toBeNull();
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    await expect(button).not.toHaveAttribute('disabled');
    await expect(button).toHaveFocus();
    await expect(status()).toHaveTextContent('Loading…');
    const announcer = document.querySelector('[data-slot="announcer"]');
    await expect(announcer).not.toBeNull();
    await expect(announcer?.textContent).toBe('');
    arrive();
    await waitFor(() => expect(showMore()).not.toHaveAttribute('data-pending'));
  },
};

// A list of one page has no button and no status.
export const OnePage: Story = {
  render: () => (
    <LoadMore
      hasNextPage={false}
      isLoading={false}
      onLoadMore={() => Promise.resolve()}
      list={{ current: null }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('button')).toBeNull();
    await expect(canvas.queryByRole('status')).toBeNull();
  },
};

// On a phone the button is as wide as the list and 44 px high; from the tablet width on it is as
// wide as its text.
export const Phone: Story = {
  globals: viewport('phone'),
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Show more' });
    const list = canvas.getByRole('list', { name: 'Tickets' });
    await expect(Math.round(button.getBoundingClientRect().width)).toBe(
      Math.round(list.getBoundingClientRect().width),
    );
    await expect(Math.round(button.getBoundingClientRect().height)).toBe(44);
  },
};

// The width is the button's own, also where its parent does not stretch it, and `className`
// reaches it.
export const PhoneInAPlainParent: Story = {
  globals: viewport('phone'),
  render: () => (
    <div data-testid="parent">
      <LoadMore
        hasNextPage
        isLoading={false}
        onLoadMore={() => Promise.resolve()}
        list={{ current: null }}
        className="mt-4"
      />
    </div>
  ),
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Show more' });
    await expect(Math.round(button.getBoundingClientRect().width)).toBe(
      Math.round(canvas.getByTestId('parent').getBoundingClientRect().width),
    );
    await expect(getComputedStyle(button).marginTop).toBe('16px');
  },
};

export const Tablet: Story = {
  globals: viewport('tablet'),
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Show more' });
    const list = canvas.getByRole('list', { name: 'Tickets' });
    await expect(button.getBoundingClientRect().width).toBeLessThan(
      list.getBoundingClientRect().width,
    );
    await expect(Math.round(button.getBoundingClientRect().left)).toBe(
      Math.round(list.getBoundingClientRect().left),
    );
  },
};

export const Desktop: Story = { ...Tablet, globals: viewport('desktop') };
