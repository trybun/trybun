import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchOrNetworkError, NetworkError } from './network-error.js';

afterEach(() => vi.unstubAllGlobals());

describe('fetchOrNetworkError', () => {
  it('gives the answer of the server, also a refusal', async () => {
    const answer = new Response(null, { status: 409 });
    vi.stubGlobal('fetch', () => Promise.resolve(answer));

    await expect(fetchOrNetworkError(new Request('http://localhost/api'))).resolves.toBe(answer);
  });

  it('tells a failed connection as a NetworkError, with its cause', async () => {
    const failure = new TypeError('Failed to fetch');
    vi.stubGlobal('fetch', () => Promise.reject(failure));

    const error = await fetchOrNetworkError(new Request('http://localhost/api')).catch(
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(NetworkError);
    expect((error as NetworkError).cause).toBe(failure);
  });

  it('leaves an abort as it is', async () => {
    const abort = new DOMException('The operation was aborted.', 'AbortError');
    vi.stubGlobal('fetch', () => Promise.reject(abort));

    await expect(fetchOrNetworkError(new Request('http://localhost/api'))).rejects.toBe(abort);
  });
});
