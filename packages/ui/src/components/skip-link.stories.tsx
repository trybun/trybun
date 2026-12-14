import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';
import { SkipLink } from './skip-link.js';

const meta = {
  title: 'Components/SkipLink',
  component: SkipLink,
  args: { targetId: 'story-main', children: 'Skip to main content' },
  render: (args) => (
    // The story keeps the frame of the test runner at its address: a fragment navigation there
    // closes the runner's connection. The link's own click still runs; the fragment navigation is
    // checked in the application (`e2e/app-shell.spec.ts`).
    <div
      onClick={(event) => {
        if ((event.target as Element).closest('a') !== null) {
          event.preventDefault();
        }
      }}
    >
      <SkipLink {...args} />
      <nav aria-label="Main navigation">
        <a href="#one">One</a> <a href="#two">Two</a>
      </nav>
      <main id="story-main" className="focus-unmarked">
        <h1>Page</h1>
        <button type="button">Before</button>
        <p>
          <span data-testid="text">Some text of the page</span>
        </p>
        <button type="button">After</button>
      </main>
    </div>
  ),
} satisfies Meta<typeof SkipLink>;

export default meta;

type Story = StoryObj<typeof meta>;

// Hidden until the keyboard reaches it; then shown at the top left with its ring.
export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const link = canvas.getByRole('link', { name: 'Skip to main content' });
    await expect(link.getBoundingClientRect().width).toBeLessThanOrEqual(1);
    await userEvent.tab();
    await expect(link).toHaveFocus();
    await expect(link.getBoundingClientRect().width).toBeGreaterThan(1);
    await expect(link).toHaveAttribute('href', '#story-main');
  },
};

// The link moves the focus to the main content for a moment, and the next Tab reaches its first
// control; the main content keeps no tabindex of its own (ADR 0024, #762).
export const SkipsToTheMainContent: Story = {
  play: async ({ canvas, userEvent }) => {
    const main = canvas.getByRole('main');
    await expect(main).not.toHaveAttribute('tabindex');
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(main).toHaveFocus());
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Before' })).toHaveFocus();
    await expect(main).not.toHaveAttribute('tabindex');
  },
};

// A click in the content after the skip link and the next Shift+Tab depend on the start of the
// keyboard navigation of the browser, which the simulated keyboard of a story does not follow: they
// are checked with a real keyboard in `apps/web/e2e/app-shell.spec.ts` (#762).
