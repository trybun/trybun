/**
 * A request that never reached Trybun: the browser is offline, or the connection failed before an
 * answer came (§18 situation map, question 28). A module of its own, without Zod, like `ApiError`.
 * Its message says to check the connection (`errors.client.network`), as the cause is the network,
 * not the change.
 */
export class NetworkError extends Error {
  override readonly name = 'NetworkError';

  constructor(options?: ErrorOptions) {
    super('The request did not reach Trybun', options);
  }
}

/** The code of a `NetworkError` where only a code is kept, as in the error of a form. */
export const NETWORK_ERROR_CODE = 'client.network';

/**
 * `fetch` that tells a failed connection – the only rejection of `fetch` other than an abort – as
 * a `NetworkError`, so its message is never mistaken for a fault of the program.
 */
export async function fetchOrNetworkError(request: Request): Promise<Response> {
  try {
    return await globalThis.fetch(request);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new NetworkError({ cause: error });
  }
}
