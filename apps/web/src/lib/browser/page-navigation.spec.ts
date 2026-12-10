// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { pageNavigation } from './page-navigation.js';

// jsdom implements the navigation within the document only, so the tests navigate to a fragment;
// `reload()` loads another document and is left to the browser.
describe('pageNavigation', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('opens an address as a new entry of the history', () => {
    const entries = window.history.length;

    pageNavigation.assign('/#token=abc');

    expect(window.location.hash).toBe('#token=abc');
    expect(window.history.length).toBe(entries + 1);
  });

  it('opens an address in place of the current entry', () => {
    const entries = window.history.length;

    pageNavigation.replace('/#token=abc');

    expect(window.location.hash).toBe('#token=abc');
    expect(window.history.length).toBe(entries);
  });
});
