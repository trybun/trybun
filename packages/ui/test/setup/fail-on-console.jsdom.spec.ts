// @vitest-environment jsdom
import { describe, it } from 'vitest';

// The console check under jsdom (#730): jsdom reports what it does not implement to its virtual
// console, not to `console`, and the check counts it like the output of the test.
describe('the console check of the tests under jsdom', () => {
  it.fails('fails a test on an error that jsdom reports', () => {
    window.alert('jsdom does not implement alerts');
  });
});
