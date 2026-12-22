'use client';

import { useRender } from '@base-ui/react/use-render';
import { cva } from 'class-variance-authority';
import { useKeepFocusInList } from '@trybun/ui/hooks/use-keep-focus-in-list';
import { announce } from '@trybun/ui/lib/announce';
import { loadMoreItem } from '@trybun/ui/lib/load-more-item';
import { cn } from '@trybun/ui/lib/utils';
import {
  FileArchiveIcon,
  FileCodeIcon,
  FileHeadphoneIcon,
  FileIcon,
  FileImageIcon,
  FilePlayIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  LoaderCircleIcon,
  ScanSearchIcon,
  ShieldAlertIcon,
  ShieldQuestionMarkIcon,
  TrashIcon,
  type LucideIcon,
} from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { createContext, use, useCallback, useEffect, useRef, type ComponentProps } from 'react';
import { Button } from '@trybun/ui/components/button';
import { useFormBusy } from '@trybun/ui/components/form';

/**
 * The states of an attachment in a list (§13.3): being uploaded, being checked for malware,
 * available, or removed by the check (`infected`, `rejected`). A rejected upload is no item – its
 * message is a toast of the caller.
 */
type AttachmentState = 'uploading' | 'checking' | 'available' | 'infected' | 'rejected';

const REMOVED_STATES: ReadonlySet<AttachmentState> = new Set(['infected', 'rejected']);

/** The icon of each state that is not `available`; with its text, colour is never the only cue. */
const STATE_ICONS: Record<Exclude<AttachmentState, 'available'>, LucideIcon> = {
  uploading: LoaderCircleIcon,
  checking: ScanSearchIcon,
  infected: ShieldAlertIcon,
  rejected: ShieldQuestionMarkIcon,
};

const TYPE_ICONS = {
  image: FileImageIcon,
  video: FilePlayIcon,
  audio: FileHeadphoneIcon,
  spreadsheet: FileSpreadsheetIcon,
  archive: FileArchiveIcon,
  code: FileCodeIcon,
  text: FileTextIcon,
  other: FileIcon,
} satisfies Record<string, LucideIcon>;

/** The kind of a file by its media type, for its icon; the first match wins. */
const FILE_KINDS: [RegExp, keyof typeof TYPE_ICONS][] = [
  [/^image\//, 'image'],
  [/^video\//, 'video'],
  [/^audio\//, 'audio'],
  [/(?:^text\/csv$)|(?:spreadsheet|excel)/, 'spreadsheet'],
  [/zip|compressed|tar|gzip/, 'archive'],
  [/json|xml|javascript|yaml/, 'code'],
  [/(?:^text\/)|(?:pdf|word|opendocument\.text|rtf)/, 'text'],
];

/**
 * The media types the content endpoint serves inline – raster images (§13.3). An available one
 * opens in a new tab, so the application tab stays; every other file is a download.
 */
const INLINE_CONTENT_TYPES: ReadonlySet<string> = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
]);

function fileKind(contentType: string | undefined): keyof typeof TYPE_ICONS {
  return FILE_KINDS.find(([pattern]) => pattern.test(contentType ?? ''))?.[1] ?? 'other';
}

const SIZE_UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const;

/** A size in bytes as a value and the unit to show it in, in steps of 1024. */
function fileSize(bytes: number): { value: number; unit: (typeof SIZE_UNITS)[number] } {
  let value = bytes;
  let index = 0;
  while (value >= 1024 && index < SIZE_UNITS.length - 1) {
    value /= 1024;
    index += 1;
  }
  return { value, unit: SIZE_UNITS[index] ?? 'byte' };
}

// The state changes of one update, of every list on the page, said together once the update is
// done: the region of the page holds one message, which a second one would replace.
let pendingStates: string[] = [];

function announceState(text: string) {
  pendingStates.push(text);
  if (pendingStates.length === 1) {
    queueMicrotask(() => {
      const texts = pendingStates;
      pendingStates = [];
      announce(texts.join(' '));
    });
  }
}

/** How far a file is: it never returns to an earlier stage. */
const STAGES: Record<AttachmentState, number> = {
  uploading: 0,
  checking: 1,
  available: 2,
  infected: 2,
  rejected: 2,
};

// The last state shown of each file that says its states, by its path. One file moves between
// places – a form, then the comment or the ticket it became – and two of them may show it for a
// moment: whichever shows a later state first says it, also a place that opens with it, and the
// others, or a place still behind, say nothing.
const shownStates = new Map<string, AttachmentState>();

interface AttachmentListContextProps {
  announce: (message: string) => void;
}

const AttachmentListContext = createContext<AttachmentListContextProps>({ announce: () => {} });

/**
 * A list of attachments: one column on phones, two from the tablet breakpoint on. The state
 * changes of its items that say them (`saysState`: the files of the person's own upload, whose
 * check is a later result of their action, also after the form was sent) are said through the
 * one live region of the page (`announce()`) in the words the items show ("screenshot.png:
 * Available"), those of one update together, each state of a file once, by the place that shows it
 * first; the files of others, read again in the background, say nothing (§18 situation map, item
 * 47; questions 12 and 14). A file removed while it holds the focus gives the focus to the same control of the next file, else of
 * the one before, else to the heading of the list's section – or, for the files of a form, to its
 * field (`onEmpty`) – (`keepFocusInList`, §18 situation map, the focus table).
 */
function AttachmentList({
  className,
  children,
  ref,
  onEmpty,
  ...props
}: ComponentProps<'ul'> & {
  /** Moves the focus when the last file leaves while it holds it: the field of a form's files. */
  onEmpty?: () => void;
}) {
  const list = useRef<HTMLUListElement>(null);
  useKeepFocusInList(list, onEmpty);

  const listElement = useRender({
    defaultTagName: 'ul',
    ref: ref === undefined ? list : [ref, list],
    props: {
      'data-slot': 'attachment-list',
      className: cn('grid grid-cols-1 gap-2 md:grid-cols-2', className),
      children,
      ...props,
    },
  });

  return (
    <AttachmentListContext value={{ announce: announceState }}>{listElement}</AttachmentListContext>
  );
}

const attachmentStateVariants = cva('flex min-w-0 items-center gap-1', {
  variants: {
    state: {
      uploading: 'text-muted-foreground [&>svg]:motion-safe:animate-spin',
      checking: 'text-muted-foreground',
      available: 'text-muted-foreground',
      infected: 'text-destructive',
      rejected: 'text-destructive',
    },
  },
});

interface AttachmentItemProps extends Omit<ComponentProps<'li'>, 'children'> {
  /** The name of the file, shown and used in the accessible names. */
  fileName: string;
  /** The size in bytes, shown in the units of the locale. */
  size: number;
  /** The media type; decides the type icon. */
  contentType?: string;
  /** The stable content path; a link only while the file is `available`. */
  href: string;
  state: AttachmentState;
  /** A thumbnail of an available image (the content path, given by the caller). */
  thumbnailUrl?: string;
  /**
   * Shown only when given – the caller passes it when `allowedActions` contains `delete`. In a form
   * that is being sent it takes no press: the file goes with the form (`Form`).
   */
  onDelete?: () => void;
  /** The ID of the file in a list read page by page: its name takes the focus (`LoadMore`). */
  loadMoreId?: string;
  /**
   * Says its state changes: a file of the person's own upload (§18 situation map, item 47). The
   * files of others, read again in the background, say nothing.
   */
  saysState?: boolean;
}

/**
 * An attachment: type icon or thumbnail, name, size and state as text and icon (§13.4). An
 * available file is a link whose hit area is the whole item; a removed file is no link.
 */
function AttachmentItem({
  fileName,
  size,
  contentType,
  href,
  state,
  thumbnailUrl,
  onDelete,
  loadMoreId,
  saysState = false,
  className,
  ...props
}: AttachmentItemProps) {
  const t = useTranslations('ui.attachmentList');
  const format = useFormatter();
  const { announce } = use(AttachmentListContext);
  const isBusy = useFormBusy();
  // The state this item showed before, for a file without a path yet (being uploaded).
  const previousState = useRef(state);
  const status = t(state);

  useEffect(() => {
    const shown = shownStates.get(href) ?? previousState.current;
    previousState.current = state;
    if (!saysState || STAGES[state] < STAGES[shown]) {
      return;
    }
    if (href !== '') {
      shownStates.set(href, state);
    }
    if (STAGES[state] > STAGES[shown]) {
      announce(t('announcement', { name: fileName, status }));
    }
  }, [announce, fileName, href, saysState, state, status, t]);

  const paging = loadMoreId === undefined ? {} : loadMoreItem(loadMoreId);
  // The name is a text until the check ends, and a link after it – another element. A name that
  // holds the focus (the first file of a new page, `LoadMore`) hands it to the link, or it would
  // fall to the document. `useCallback`: the identity must stay, or React would detach and attach
  // the element – and focus it again – on every render (§18.5, the escape hatch).
  const hadFocus = useRef(false);
  const name = useCallback((element: HTMLElement | null) => {
    if (element === null) {
      return;
    }
    if (hadFocus.current) {
      hadFocus.current = false;
      element.focus();
    }
    return () => {
      hadFocus.current = document.activeElement === element;
    };
  }, []);
  const isAvailable = state === 'available';
  const isRemoved = REMOVED_STATES.has(state);
  const isInlineImage = contentType !== undefined && INLINE_CONTENT_TYPES.has(contentType);
  const TypeIcon = TYPE_ICONS[fileKind(contentType)];
  const StateIcon = isAvailable ? undefined : STATE_ICONS[state];
  const { value, unit } = fileSize(size);
  const formattedSize = format.number(value, {
    style: 'unit',
    unit,
    // "734 bytes", but "1.5 MB": the short form of a byte is "byte" in English.
    unitDisplay: unit === 'byte' ? 'long' : 'short',
    maximumFractionDigits: unit === 'byte' ? 0 : 1,
  });

  return (
    <li
      data-slot="attachment-item"
      data-state={state}
      className={cn(
        'relative flex min-w-0 items-center gap-3 rounded-container border border-border bg-card p-2 type-body text-card-foreground',
        className,
      )}
      {...props}
    >
      {isAvailable && thumbnailUrl !== undefined ? (
        <img
          src={thumbnailUrl}
          alt=""
          className="size-11 shrink-0 rounded-inner bg-muted object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className="flex size-11 shrink-0 items-center justify-center rounded-inner bg-muted text-muted-foreground"
        >
          <TypeIcon className="size-icon-nav" />
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {isAvailable ? (
          // The `after` element stretches the link over the item: a 44 px target (§2.9). An image
          // opens in a new tab and says so in its accessible name (WCAG G201, §13.3).
          <a
            ref={name}
            {...paging}
            href={href}
            target={isInlineImage ? '_blank' : undefined}
            rel={isInlineImage ? 'noopener noreferrer' : undefined}
            className="truncate type-body-strong text-link underline-offset-4 focus-unmarked after:absolute after:inset-0 after:rounded-container hover:underline focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:outline-hidden"
          >
            {fileName}
            {/* The space stays outside the hidden text: some name computations trim a child's text. */}
            {isInlineImage && (
              <>
                {' '}
                <span className="sr-only">({t('opensInNewTab')})</span>
              </>
            )}
          </a>
        ) : (
          <span
            ref={name}
            {...paging}
            className={cn('truncate type-body-strong', isRemoved && 'text-muted-foreground')}
          >
            {fileName}
          </span>
        )}
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 type-caption text-muted-foreground">
          <span className="whitespace-nowrap">{formattedSize}</span>
          {StateIcon !== undefined && (
            <span className={attachmentStateVariants({ state })}>
              <StateIcon aria-hidden="true" className="size-icon-compact shrink-0" />
              {status}
            </span>
          )}
        </span>
      </div>
      {onDelete !== undefined && (
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={t('delete', { name: fileName })}
          disabled={isBusy}
          focusableWhenDisabled
          onClick={onDelete}
        >
          <TrashIcon />
        </Button>
      )}
    </li>
  );
}

export { AttachmentItem, AttachmentList, attachmentStateVariants, type AttachmentState };
