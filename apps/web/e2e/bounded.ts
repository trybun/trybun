/** What a bounded reading gives when it fails or takes too long, with the reason. */
export interface Unreadable {
  unreadable: string;
}

/**
 * The value of `work`, or why there is none: its error, or that it gave no answer within `ms`.
 * It never rejects, so one failed reading cannot erase the others, and it clears its timer, so a
 * fast answer leaves nothing running (#713).
 */
export async function bounded<T>(work: Promise<T>, ms: number): Promise<T | Unreadable> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<Unreadable>((resolve) => {
    timer = setTimeout(() => resolve({ unreadable: `no answer within ${ms} ms` }), ms);
  });
  try {
    return await Promise.race([work, late]);
  } catch (error) {
    return { unreadable: String(error) };
  } finally {
    clearTimeout(timer);
  }
}
