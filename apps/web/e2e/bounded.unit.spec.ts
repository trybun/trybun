import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bounded } from './bounded.js';

describe('bounded (#713)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('gives the value of the work and leaves no timer running', async () => {
    await expect(bounded(Promise.resolve({ recovered: 300 }), 1000)).resolves.toEqual({
      recovered: 300,
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('gives the error of the work instead of rejecting, and leaves no timer running', async () => {
    const work = Promise.reject(new Error('locator.evaluate: Timeout 1000ms exceeded'));

    await expect(bounded(work, 1000)).resolves.toEqual({
      unreadable: 'Error: locator.evaluate: Timeout 1000ms exceeded',
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('gives up when the work has no answer within the bound', async () => {
    const reading = bounded(new Promise<number>(() => undefined), 1000);

    await vi.advanceTimersByTimeAsync(999);
    let isSettled = false;
    void reading.then(() => (isSettled = true));
    await Promise.resolve();
    expect(isSettled).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(isSettled).toBe(true);
    await expect(reading).resolves.toEqual({ unreadable: 'no answer within 1000 ms' });
  });
});
