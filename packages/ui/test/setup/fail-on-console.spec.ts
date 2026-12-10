import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createVitest } from 'vitest/node';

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

  it.fails('fails a test that leaves a console method replaced', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it.fails('checks the tests after one that left a method replaced', () => {
    console.error('An error the test does not expect');
  });

  it('lets through the reviewed messages of its allowlist', () => {
    console.error('The tag <search> is unrecognized in this browser. If you meant to render…');
  });

  it('fails a file that writes outside its tests', async () => {
    // A run of its own on a fixture: a failure of `afterAll` belongs to the file, not to a test.
    const vitest = await createVitest('test', {
      root: join(import.meta.dirname, '../..'),
      config: false,
      include: ['test/setup/fixtures/output-outside-tests.ts'],
      setupFiles: ['test/setup/fail-on-console.ts'],
      reporters: [],
      watch: false,
      // No results cache in the source tree of the package.
      cache: false,
    });
    try {
      const { testModules } = await vitest.start();

      expect(testModules.map((module) => module.state())).toEqual(['failed']);
      expect(testModules[0]!.errors().map((error) => error.message)).toEqual([
        expect.stringContaining('Unexpected output to the console outside the tests of this file'),
      ]);
      expect([...testModules[0]!.children.allTests()].map((test) => test.result().state)).toEqual([
        'passed',
      ]);
    } finally {
      await vitest.close();
    }
  });
});
