// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import MiniSearch from 'minisearch';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { announced, renderAnnouncer } from '../../../../test/dom/pending.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { HELP_SEARCH_OPTIONS, type HelpSearchDocument } from '../search-options.js';
import { COUNT_PAUSE_MS, HelpSearch } from './help-search.js';

const PAGES: HelpSearchDocument[] = [
  {
    slug: 'getting-started',
    title: 'Getting started',
    description: 'Sign in and find your way around.',
    text: 'Open the address of Trybun in your browser.',
  },
  {
    slug: 'tickets',
    title: 'Tickets',
    description: 'Report a problem.',
    text: 'A ticket describes one problem.',
  },
];

function index() {
  const search = new MiniSearch<HelpSearchDocument>(HELP_SEARCH_OPTIONS);
  search.addAll(PAGES);
  return JSON.parse(JSON.stringify(search)) as Parameters<typeof HelpSearch>[0]['index'];
}

afterEach(cleanup);

describe('HelpSearch', () => {
  it('names the search field by its visible label and shows all topics without a query', () => {
    renderInApp(
      <HelpSearch index={index()}>
        <p>All topics</p>
      </HelpSearch>,
    );

    expect(screen.getByRole('searchbox', { name: 'Search the help' })).toBeDefined();
    expect(screen.getByText('All topics')).toBeDefined();
  });

  it(
    'says the number of results once the person pauses typing, with its words, and links to them',
    { timeout: 10_000 },
    async () => {
      renderInApp(
        <HelpSearch index={index()}>
          <p>All topics</p>
        </HelpSearch>,
      );
      renderAnnouncer();

      await userEvent.type(screen.getByRole('searchbox', { name: 'Search the help' }), 'browser');
      const typed = Date.now();

      // No live region of its own (item 47), and nothing right after the last key.
      const count = screen.getByText('1 help page found', { ignore: '[data-slot="announcer"]' });
      expect(count.hasAttribute('aria-live')).toBe(false);
      expect(announced() ?? '').toBe('');
      await waitFor(() => expect(announced()).toContain('1 help page found'), {
        timeout: COUNT_PAUSE_MS * 2,
      });
      expect(Date.now() - typed).toBeGreaterThanOrEqual(COUNT_PAUSE_MS - 100);
      expect(screen.getByRole('link', { name: /Getting started/ })).toBeDefined();
      expect(screen.queryByText('All topics')).toBeNull();
    },
  );

  it('says only the count of the last query, after a pause', { timeout: 10_000 }, async () => {
    renderInApp(
      <HelpSearch index={index()}>
        <p>All topics</p>
      </HelpSearch>,
    );
    renderAnnouncer();
    const search = screen.getByRole('searchbox', { name: 'Search the help' });

    await userEvent.type(search, 'browser');
    await userEvent.clear(search);
    await userEvent.type(search, 'nothing-matches');

    await waitFor(() => expect(announced()).toContain('No help page matches your search.'), {
      timeout: COUNT_PAUSE_MS * 2,
    });
    expect(announced()).not.toContain('1 help page found');
  });

  it('withdraws a count not said yet when the person types on', () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    renderInApp(
      <HelpSearch index={index()}>
        <p>All topics</p>
      </HelpSearch>,
    );
    renderAnnouncer();
    const search = screen.getByRole('searchbox', { name: 'Search the help' });
    const wait = (time: number) => {
      act(() => {
        vi.advanceTimersByTime(time);
      });
    };

    fireEvent.change(search, { target: { value: 'browser' } });
    wait(COUNT_PAUSE_MS + 50);
    fireEvent.change(search, { target: { value: 'nothing-matches' } });
    wait(COUNT_PAUSE_MS - 50);
    expect(announced()).toBe('');

    wait(500);
    expect(announced()).toBe('No help page matches your search.');
  });
});
