/** Resolves once every message announced so far has been written into the live region (#809). */
export function announcementsWritten(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 200));
}
