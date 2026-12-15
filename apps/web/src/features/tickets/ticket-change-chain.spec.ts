import { describe, expect, it } from 'vitest';
import {
  createTicketChangeChain,
  isDroppedAfterRefusal,
  recordOwnChange,
  versionToSend,
} from './ticket-change-chain.js';

describe('the chain of the own changes of a ticket (#775)', () => {
  it('sends the version the person saw when no own change has ended since', () => {
    expect(versionToSend(createTicketChangeChain(), 3)).toBe(3);
  });

  it('carries the version forward through the own changes that ended since', () => {
    const chain = createTicketChangeChain();
    recordOwnChange(chain, 3, 4);
    recordOwnChange(chain, 4, 5);

    expect(versionToSend(chain, 3)).toBe(5);
    expect(versionToSend(chain, 4)).toBe(5);
  });

  it("never takes someone else's newer version: the chain stops where theirs began", () => {
    const chain = createTicketChangeChain();
    // The person's change 3 → 4; then someone else's 4 → 7, which the chain does not hold.
    recordOwnChange(chain, 3, 4);

    expect(versionToSend(chain, 3)).toBe(4);
  });

  it('drops a change queued before a refusal, and not one queued after it', () => {
    const chain = createTicketChangeChain();
    const queuedBefore = chain.refusals;
    chain.refusals += 1;

    expect(isDroppedAfterRefusal(chain, queuedBefore)).toBe(true);
    expect(isDroppedAfterRefusal(chain, chain.refusals)).toBe(false);
  });
});
