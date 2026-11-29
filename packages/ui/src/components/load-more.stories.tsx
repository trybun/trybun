import type { Meta, StoryObj } from '@storybook/react-vite';
import { useRef, useState } from 'react';
import { expect, waitFor } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { LoadMore } from './load-more.js';

const PAGE = 3;

/** A list of three pages whose next page comes when the story lets it. */
function Tickets({
  links = false,
  fails = false,
  withoutList = false,
  label,
}: {
  links?: boolean;
  fails?: boolean;
  withoutList?: boolean;
  label?: string;
}) {
  const list = useRef<HTMLUListElement>(null);
  const [count, setCount] = useState(PAGE);
  const [isLoading, setIsLoading] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  return (
    <div className="flex max-w-md flex-col gap-4">
      <ul ref={list} aria-label="Tickets" className="flex flex-col gap-2">
        {Array.from({ length: count }, (_, index) => (
          <li key={index} className="rounded-container border border-border p-3 type-body">
            {links ? (
              <a href={`#ticket-${index + 1}`} className="inline-flex min-h-11 items-center">
                Ticket {index + 1}
              </a>
            ) : (
              `Ticket ${index + 1}`
            )}
            <button type="button" className="ml-2 min-h-11 px-2">
              Remove {index + 1}
            </button>
          </li>
        ))}
      </ul>
      <LoadMore
        hasNextPage={count < 3 * PAGE}
        isLoading={isLoading}
        isBusy={isBusy}
        onLoadMore={() => setIsLoading(true)}
        itemCount={count}
        {...(withoutList ? {} : { list })}
        {...(label === undefined ? {} : { label })}
      />
      <button
        type="button"
        onClick={() => {
          setIsLoading(false);
          if (!fails) {
            setCount((value) => value + PAGE);
          }
        }}
      >
        The page arrives
      </button>
      <button type="button" onClick={() => setIsBusy((value) => !value)}>
        Read again in the background
      </button>
    </div>
  );
}

const meta = {
  title: 'Components/LoadMore',
  component: LoadMore,
  args: { hasNextPage: true, isLoading: false, onLoadMore: () => {}, itemCount: PAGE },
  render: () => <Tickets />,
} satisfies Meta<typeof LoadMore>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Presses the button of the list and lets its page arrive. */
async function loadPage(canvas: Parameters<NonNullable<Story['play']>>[0]['canvas']) {
  const button = canvas.getByRole('button', { name: /Show more|Loading/ });
  button.focus();
  button.click();
  await waitFor(() => expect(button).toHaveTextContent('Loading…'));
  canvas.getByRole('button', { name: 'The page arrives' }).click();
}

// While its page is read the button says so, cannot be pressed again and keeps the focus: it is
// `aria-disabled`, not `disabled`, which would drop the focus to the document.
export const Loading: Story = {
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Show more' });
    await expect(canvas.getByRole('status')).toBeEmptyDOMElement();
    button.focus();
    button.click();
    await waitFor(() => expect(button).toHaveTextContent('Loading…'));
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    await expect(button).not.toHaveAttribute('disabled');
    await expect(button).toHaveFocus();
    // It looks disabled and takes no pointer.
    await waitFor(() => expect(getComputedStyle(button).opacity).toBe('0.5'));
    await expect(getComputedStyle(button).pointerEvents).toBe('none');
    // A second press reads nothing more: the list still has its three items.
    button.click();
    await expect(canvas.getAllByRole('listitem')).toHaveLength(PAGE);
  },
};

// When the page has come, a polite status says how many items it added and the focus is on the
// first of them – the item itself here, never the button inside it that removes the record.
export const FocusOnTheFirstNewItem: Story = {
  play: async ({ canvas }) => {
    await loadPage(canvas);
    await waitFor(() => expect(canvas.getAllByRole('listitem')).toHaveLength(2 * PAGE));
    await waitFor(() =>
      expect(canvas.getByRole('status')).toHaveTextContent('3 more items loaded'),
    );
    const firstNew = canvas.getAllByRole('listitem')[PAGE]!;
    await expect(firstNew).toHaveFocus();
    await expect(firstNew).toHaveAttribute('tabindex', '-1');
    await expect(firstNew).toHaveTextContent('Ticket 4');
    // The button is back for the next page.
    const button = canvas.getByRole('button', { name: 'Show more' });
    await expect(button).toHaveAttribute('aria-disabled', 'false');
  },
};

// A record with a link takes the focus on its link.
export const FocusOnTheLinkOfTheRecord: Story = {
  render: () => <Tickets links />,
  play: async ({ canvas }) => {
    await loadPage(canvas);
    await waitFor(() => expect(canvas.getByRole('link', { name: 'Ticket 4' })).toHaveFocus());
  },
};

// The last page removes the button; the focus is on the first new item, not lost to the document.
export const LastPage: Story = {
  play: async ({ canvas }) => {
    await loadPage(canvas);
    await waitFor(() => expect(canvas.getAllByRole('listitem')).toHaveLength(2 * PAGE));
    await loadPage(canvas);
    await waitFor(() => expect(canvas.getAllByRole('listitem')).toHaveLength(3 * PAGE));
    await expect(canvas.queryByRole('button', { name: 'Show more' })).toBeNull();
    await expect(canvas.getAllByRole('listitem')[2 * PAGE]).toHaveFocus();
    await expect(canvas.getByRole('status')).toHaveTextContent('3 more items loaded');
    await expect(document.activeElement).not.toBe(document.body);
  },
};

// Without a list the focus stays on the button, and goes to the status when the button is gone.
export const WithoutAList: Story = {
  render: () => <Tickets withoutList label="Show more projects" />,
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Show more projects' });
    button.focus();
    button.click();
    canvas.getByRole('button', { name: 'The page arrives' }).click();
    await waitFor(() =>
      expect(canvas.getByRole('status')).toHaveTextContent('3 more items loaded'),
    );
    await expect(button).toHaveFocus();
    button.click();
    canvas.getByRole('button', { name: 'The page arrives' }).click();
    await waitFor(() => expect(canvas.queryByRole('button', { name: /Show more/ })).toBeNull());
    await waitFor(() => expect(canvas.getByRole('status')).toHaveFocus());
  },
};

// A page that fails adds nothing: no status, and the focus stays on the button for the retry.
export const FailedPage: Story = {
  render: () => <Tickets fails />,
  play: async ({ canvas }) => {
    await loadPage(canvas);
    const button = canvas.getByRole('button', { name: 'Show more' });
    await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'false'));
    await expect(button).toHaveFocus();
    await expect(canvas.getByRole('status')).toBeEmptyDOMElement();
    await expect(canvas.getAllByRole('listitem')).toHaveLength(PAGE);
  },
};

// The focus is moved only for the person who is still on the button.
export const FocusElsewhere: Story = {
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Show more' });
    button.focus();
    button.click();
    const elsewhere = canvas.getByRole('button', { name: 'Remove 1' });
    elsewhere.focus();
    canvas.getByRole('button', { name: 'The page arrives' }).click();
    await waitFor(() => expect(canvas.getAllByRole('listitem')).toHaveLength(2 * PAGE));
    await expect(elsewhere).toHaveFocus();
    await expect(canvas.getByRole('status')).toHaveTextContent('3 more items loaded');
  },
};

// While the list is read again in the background the button cannot be pressed, and keeps its text.
export const BusyInTheBackground: Story = {
  play: async ({ canvas }) => {
    canvas.getByRole('button', { name: 'Read again in the background' }).click();
    const button = canvas.getByRole('button', { name: 'Show more' });
    await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'true'));
    button.click();
    await expect(button).toHaveTextContent('Show more');
  },
};

// A list of one page has no button and no status.
export const OnePage: Story = {
  render: () => (
    <LoadMore hasNextPage={false} isLoading={false} onLoadMore={() => {}} itemCount={2} />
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
