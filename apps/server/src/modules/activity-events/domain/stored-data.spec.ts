// The data of an event as it is written (§4.5, #727).
import { describe, expect, it } from 'vitest';
import { storedActivityEventDataSchema } from './stored-data.js';

const ID = '0190f2f4-7c1e-7000-8000-000000000001';

describe('storedActivityEventDataSchema', () => {
  it.each([
    ['an enum change', { from: 'low', to: 'high' }],
    ['a snapshot of a person or a file', { from: null, to: { id: ID, displayName: 'Ewa' } }],
    [
      'a status change into a duplicate',
      {
        from: 'todo',
        to: 'duplicate',
        reopen: false,
        waitingReason: null,
        duplicateOf: { id: ID, number: 7, projectKey: 'ERP' },
      },
    ],
    ['a comment event', { commentId: ID, kind: 'internal' }],
  ])('accepts %s', (_case, data) => {
    expect(storedActivityEventDataSchema.parse(data)).toEqual(data);
  });

  it.each([
    ['the reference of a person', { isAnonymized: false, githubLogin: 'ewa' }],
    ['a field of an account', { state: 'active', kind: 'team' }],
  ])('refuses a snapshot with %s, which only a response reads', (_case, extra) => {
    expect(() =>
      storedActivityEventDataSchema.parse({
        from: null,
        to: { id: ID, displayName: 'Ewa', ...extra },
      }),
    ).toThrow();
  });
});
