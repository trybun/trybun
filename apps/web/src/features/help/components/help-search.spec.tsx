// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import MiniSearch from 'minisearch';
import { afterEach, describe, expect, it } from 'vitest';
import { renderInApp } from '../../../../test/dom/render.js';
import { HELP_SEARCH_OPTIONS, type HelpSearchDocument } from '../search-options.js';
import { HelpSearch } from './help-search.js';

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

  it('announces the number of results politely and links to them', async () => {
    renderInApp(
      <HelpSearch index={index()}>
        <p>All topics</p>
      </HelpSearch>,
    );

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search the help' }), 'browser');

    const count = screen.getByText('1 help page found');
    expect(count.getAttribute('aria-live')).toBe('polite');
    expect(screen.getByRole('link', { name: /Getting started/ })).toBeDefined();
    expect(screen.queryByText('All topics')).toBeNull();
  });
});
