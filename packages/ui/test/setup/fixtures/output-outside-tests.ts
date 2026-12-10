import { describe, it } from 'vitest';

// A fixture of `fail-on-console.spec.ts`: output in a `describe` body, outside every test, which only
// the `afterAll` hook of the console check sees (#730).
describe('a file that writes outside its tests', () => {
  console.error('An error outside the tests');

  it('passes by itself', () => undefined);
});
