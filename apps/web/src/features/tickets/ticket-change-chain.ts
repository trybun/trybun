/**
 * The own changes of one ticket in this tab, which run one after another (#775): the version each
 * change was sent with and the version it returned, and how many changes were refused.
 *
 * A change is sent with the version the person saw when they made it (§17.2), carried forward
 * through the changes of their own that ended before it. A change of someone else in between is
 * not one of them, so the server still refuses it with `412`.
 */
export interface TicketChangeChain {
  /** The version each own change was sent with → the version it returned. */
  readonly versions: Map<number, number>;
  /** How many changes of the ticket were refused or failed. */
  refusals: number;
}

export function createTicketChangeChain(): TicketChangeChain {
  return { versions: new Map(), refusals: 0 };
}

/**
 * The version to send for a change made while the person saw `seen`: `seen`, carried forward
 * through the own changes that ended since. Versions only grow, so the walk ends.
 */
export function versionToSend(chain: TicketChangeChain, seen: number): number {
  let version = seen;
  for (
    let next = chain.versions.get(version);
    next !== undefined;
    next = chain.versions.get(version)
  ) {
    version = next;
  }
  return version;
}

/** Records an own change that was sent with `sent` and returned `returned`. */
export function recordOwnChange(chain: TicketChangeChain, sent: number, returned: number): void {
  chain.versions.set(sent, returned);
}

/**
 * Whether a change queued while `refusalsWhenQueued` changes had been refused must be dropped: a
 * change before it was refused, so it would build on a state the person never saw. As React's
 * `useActionState` does for its queue, the queued changes are dropped, not sent.
 */
export function isDroppedAfterRefusal(
  chain: TicketChangeChain,
  refusalsWhenQueued: number,
): boolean {
  return chain.refusals > refusalsWhenQueued;
}
