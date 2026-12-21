import { describe, expect, it } from 'vitest';
import {
  commentIdsWithoutKind,
  readActivityEventDataSchema,
  withCommentKind,
} from './comment-kinds.js';

const NOTE = '0199a3f0-0000-7000-8000-000000000001';
const COMMENT = '0199a3f0-0000-7000-8000-000000000002';

describe('the kind of a comment in the data of its events (S1-22 PR 6a2)', () => {
  it('reads an edit stored before the kind, and a change of a field', () => {
    expect(readActivityEventDataSchema.parse({ commentId: NOTE })).toEqual({ commentId: NOTE });
    expect(readActivityEventDataSchema.parse({ from: 'a', to: 'b' })).toEqual({
      from: 'a',
      to: 'b',
    });
  });

  it('lists each comment stored without its kind once', () => {
    expect(
      commentIdsWithoutKind([
        { commentId: NOTE },
        { commentId: NOTE },
        { commentId: COMMENT, kind: 'public' },
        { from: 'a', to: 'b' },
        null,
      ]),
    ).toEqual([NOTE]);
  });

  it('keeps a stored kind and adds the one read for an event without it', () => {
    const kinds = new Map([[NOTE, 'internal' as const]]);

    expect(withCommentKind({ commentId: NOTE }, kinds)).toEqual({
      commentId: NOTE,
      kind: 'internal',
    });
    expect(withCommentKind({ commentId: COMMENT, kind: 'public' }, kinds)).toEqual({
      commentId: COMMENT,
      kind: 'public',
    });
    expect(withCommentKind({ from: 'a', to: 'b' }, kinds)).toEqual({ from: 'a', to: 'b' });
    expect(withCommentKind(null, kinds)).toBeNull();
  });

  it('refuses a comment whose kind is nowhere: a broken invariant', () => {
    expect(() => withCommentKind({ commentId: COMMENT }, new Map())).toThrow(COMMENT);
  });
});
