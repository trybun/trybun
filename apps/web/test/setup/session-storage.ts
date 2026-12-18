import { afterEach } from 'vitest';

/**
 * Every test starts with an empty `sessionStorage` (jsdom keeps it for the whole file): an action
 * writes the arrival of the page it leads to there (`setArrival`), which another test of the file
 * must not find. Tests that run in Node have no storage.
 */
afterEach(() => {
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.clear();
  }
});
