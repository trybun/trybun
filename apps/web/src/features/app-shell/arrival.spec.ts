// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setArrival, takeArrival } from './arrival.js';

afterEach(() => {
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('arrival', () => {
  it('gives the record once, on the pathname of its target, its query left out', () => {
    setArrival('/projects/p1/settings?tab=members', { kind: 'heading' });

    expect(takeArrival('/projects/p1/settings')).toEqual({
      kind: 'heading',
      pathname: '/projects/p1/settings',
    });
    // Read once: a reload or Back finds nothing.
    expect(takeArrival('/projects/p1/settings')).toBeNull();
  });

  it('keeps the message of a banner', () => {
    setArrival('/projects', { kind: 'banner', message: 'Project ERP deleted' });

    expect(takeArrival('/projects')).toEqual({
      kind: 'banner',
      message: 'Project ERP deleted',
      pathname: '/projects',
    });
  });

  it('drops the record on another pathname, where the navigation went instead', () => {
    setArrival('/tickets/ERP-12', { kind: 'heading' });

    expect(takeArrival('/sign-in')).toBeNull();
    expect(takeArrival('/tickets/ERP-12')).toBeNull();
  });

  it('ignores a record that is not one', () => {
    sessionStorage.setItem('trybun.arrival', '{"kind":"banner","pathname":"/projects"}');
    expect(takeArrival('/projects')).toBeNull();
    sessionStorage.setItem('trybun.arrival', 'not json');
    expect(takeArrival('/projects')).toBeNull();
  });

  it('navigates without an arrival where the storage refuses it', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });

    expect(() => setArrival('/projects', { kind: 'heading' })).not.toThrow();
    expect(takeArrival('/projects')).toBeNull();
  });
});
