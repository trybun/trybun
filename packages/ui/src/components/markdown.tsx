import { cn } from '@trybun/ui/lib/utils';
import { useId, type ComponentProps } from 'react';
import {
  markdownRehypePlugins,
  markdownRemarkRehypeOptions,
  type MentionedPerson,
} from '@trybun/markdown';
import ReactMarkdown, { defaultUrlTransform, type UrlTransform } from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';

// GitHub Flavored Markdown with the elements styled by the design tokens (§14.2). The rules of
// @trybun/markdown sanitize the HTML, so raw HTML in the source never renders (§13.5), and show
// only allowed attachments as images (§6.2). Code is highlighted last, after sanitizing, so its
// classes are trusted; the colours are the highlight tokens of `globals.css`.
// The classes are written through `cn`, so the lint and Prettier read them (§18.6).
const ELEMENT_STYLES = cn(
  '[&_ol]:flex [&_ol]:list-decimal [&_ol]:flex-col [&_ol]:gap-1 [&_ol]:pl-6',
  '[&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1 [&_ul]:pl-6',
  '[&_a]:rounded-inner [&_a]:font-medium [&_a]:text-link [&_a]:underline [&_a]:underline-offset-4 [&_a]:focus-visible:ring-2 [&_a]:focus-visible:ring-ring [&_a]:focus-visible:outline-hidden',
  '[&_blockquote]:border-l-4 [&_blockquote]:border-border [&_blockquote]:pl-4 [&_blockquote]:text-muted-foreground',
  // Code and tables are a step smaller than the text around them, at either size; the steps do
  // not multiply (code in a table). A footnote reference keeps the 12 px floor; it is `text-xs`, not
  // `type-caption`, as a mark inside prose keeps the weight of the text around it.
  '[&_sup]:text-xs [&_sup]:leading-none',
  '[&_code]:rounded-inner [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:prose-small',
  '[&_pre]:overflow-x-auto [&_pre]:rounded-container [&_pre]:bg-sunken [&_pre]:p-4 [&_pre]:prose-small [&_pre]:leading-normal [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:prose-same',
  '[&_table]:block [&_table]:max-w-full [&_table]:border-collapse [&_table]:overflow-x-auto [&_table]:prose-small [&_table]:leading-normal [&_table_code]:prose-same',
  '[&_td]:border [&_td]:border-border [&_td]:px-3 [&_td]:py-2 [&_th]:border [&_th]:border-border [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold',
  '[&_hr]:border-border',
  // A heading that opens the text, a quote or a list item has no space above it, as in GitHub's
  // `markdown-body`.
  '[&_:is(blockquote,li)>:first-child]:mt-0 [&>:first-child]:mt-0',
  '[&_img]:max-w-full [&_img]:rounded-container',
  '[&_.mention]:rounded-inner [&_.mention]:bg-muted [&_.mention]:px-1 [&_.mention]:font-medium',
  '[&_.contains-task-list]:list-none [&_.contains-task-list]:pl-0 [&_input]:mr-1.5 [&_input]:align-middle',
);

// The text and its headings by size (design-system foundations, Typography). Both keep a line
// height of 1.5, as prose does in GitHub and Plane; the headings scale with the text.
const SIZE_STYLES = {
  // Reading text, 16/24: descriptions, help pages and the customer portal.
  reading: cn(
    'type-body-reading',
    '[&_h1]:mt-4 [&_h1]:type-title-section [&_h2]:mt-4 [&_h2]:type-title-section',
    '[&_:is(h3,h4,h5,h6)]:mt-2 [&_:is(h3,h4,h5,h6)]:type-title-group',
  ),
  // UI text for prose, 14/21: comments in the team view.
  compact: cn(
    'type-body-prose',
    '[&_h1]:mt-4 [&_h1]:type-title-group [&_h2]:mt-4 [&_h2]:type-title-group',
    '[&_:is(h3,h4,h5,h6)]:mt-2 [&_:is(h3,h4,h5,h6)]:font-semibold',
  ),
};

interface MarkdownProps extends Omit<ComponentProps<'div'>, 'children'> {
  /** The Markdown source (GFM). */
  children: string;
  /**
   * `reading` (default) for a description, a help page and the customer portal; `compact` for a
   * comment in the team view.
   */
  size?: keyof typeof SIZE_STYLES;
  /** Changes the target of every link and image, e.g. to resolve relative links. */
  urlTransform?: UrlTransform;
  /**
   * IDs of the attachments shown as images, e.g. those of the ticket (§13.3); every other image is
   * a link. Default: none.
   */
  attachmentImageIds?: readonly string[];
  /**
   * The people whose tokens `@{<id>}` render as `@Name` (S1-12), e.g. those of the API's response;
   * any other token stays text. Default: none.
   */
  mentions?: ReadonlyArray<MentionedPerson>;
}

/**
 * Rendered GitHub Flavored Markdown, e.g. a help page or a comment (§14.2), at the size of where
 * it is read (`size`). It renders in Server Components, so highlighting adds no JavaScript to a
 * page.
 */
function Markdown({
  children,
  size = 'reading',
  className,
  urlTransform,
  attachmentImageIds = [],
  mentions,
  ...props
}: MarkdownProps) {
  // Footnote IDs unique per text, so several comments with footnotes on one page do not repeat them.
  const idPrefix = useId();
  return (
    <div
      data-slot="markdown"
      data-size={size}
      className={cn(
        'flex flex-col gap-3 break-words',
        SIZE_STYLES[size],
        ELEMENT_STYLES,
        className,
      )}
      {...props}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        remarkRehypeOptions={markdownRemarkRehypeOptions({ idPrefix })}
        rehypePlugins={[
          ...markdownRehypePlugins({ allowedIds: attachmentImageIds, mentions, idPrefix }),
          rehypeHighlight,
        ]}
        // The project's transform runs after the default one, which removes unsafe protocols.
        urlTransform={(url, key, node) => {
          const safe = defaultUrlTransform(url);
          return urlTransform === undefined ? safe : urlTransform(safe, key, node);
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}

export { Markdown };
export type { MarkdownProps };
