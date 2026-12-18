import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../errors/api-error-class.js';
import { holdWhileConfirming, refreshUnlessConfirming } from './held-refresh.js';

const GONE = new ApiError(404, 'request.not_found');
const FAILURE = new ApiError(500, 'server.internal_error');

// §18 situation map, question 26.
describe('refreshUnlessConfirming', () => {
  it('reads the page again after a change, with no confirmation open', () => {
    const refresh = vi.fn();
    refreshUnlessConfirming(GONE, refresh);
    refreshUnlessConfirming(null, refresh);

    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('holds the refresh while a confirmation shows a refusal no retry can overcome', () => {
    const release = holdWhileConfirming();
    const refresh = vi.fn();

    refreshUnlessConfirming(GONE, refresh);
    expect(refresh).not.toHaveBeenCalled();
    // Any other refusal, and a success, read the page again at once.
    refreshUnlessConfirming(FAILURE, refresh);
    refreshUnlessConfirming(null, refresh);
    expect(refresh).toHaveBeenCalledTimes(2);

    release();
    refreshUnlessConfirming(GONE, refresh);
    expect(refresh).toHaveBeenCalledTimes(3);
  });
});
