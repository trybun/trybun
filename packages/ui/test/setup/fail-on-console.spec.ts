/* eslint-disable no-console -- the tests write to the console the check watches (#730) */
import { describe, expect, it, vi } from 'vitest';

// The console check of the unit and component tests (#730, the set-up file of this project) on
// itself: a test that writes to the console unexpectedly must fail – `it.fails` passes only when it
// does.
describe('the console check of the tests', () => {
  it.fails('fails a test that writes an error it does not expect', () => {
    console.error('An error the test does not expect');
  });

  it.fails('fails a test that writes a warning it does not expect', () => {
    console.warn('A warning the test does not expect');
  });

  it('lets a test that expects an error replace the method and assert the call', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    console.error('An error the test expects');
    expect(error).toHaveBeenCalledWith('An error the test expects');
    error.mockRestore();
  });

  it('lets through the reviewed messages of its allowlist', () => {
    console.error('The tag <search> is unrecognized in this browser. If you meant to render…');
  });
});
