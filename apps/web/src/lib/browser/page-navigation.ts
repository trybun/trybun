/**
 * The navigations that load a new document, which leave the client state of the application behind:
 * after an invitation was accepted and before a sign-in with a new session, and the reload of an
 * address whose fragment a link would only scroll to (#433). Navigation inside the application uses
 * the router of Next.js.
 *
 * They live in one module so that a component test replaces it and asserts where the page goes:
 * jsdom does not implement the navigation to another document (#730).
 */
export const pageNavigation = {
  /** Opens `url` as a new entry of the history. */
  assign(url: string): void {
    window.location.assign(url);
  },
  /** Opens `url` in place of the current entry of the history. */
  replace(url: string): void {
    window.location.replace(url);
  },
  /** Loads the current document again. */
  reload(): void {
    window.location.reload();
  },
};
