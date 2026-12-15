import { describe, expect, it } from 'vitest';
import {
  type BrowserError,
  failedResponse,
  failuresOf,
  isAllowed,
  isAt,
  isDeclared,
  isFailedResponseOf,
} from './browser-errors.js';

const ORIGIN = new URL('http://localhost:3000');

const consoleError = (text: string, source = ''): BrowserError => ({
  kind: 'console',
  text,
  source,
  page: 'http://localhost:3000/tickets',
});
const notFound = consoleError(
  'Failed to load resource: the server responded with a status of 404 (Not Found)',
  'http://localhost:3000/api/v1/invitations/token-verification',
);
// WebKit's message, as Playwright splits it at its first colon (#734).
const cancelledFetch = (address: string): BrowserError => ({
  kind: 'pageerror',
  text: `Fetch API cannot load http: ${address.replace(/^http:/, '')} due to access control checks.`,
  source: '',
  page: 'http://localhost:3000/help',
});

describe('the rules of the browser-error check of the E2E tests (#730)', () => {
  describe('isAt', () => {
    it('compares the path of an address, without its query', () => {
      expect(isAt('http://localhost:3000/no-such-page?x=1', '/no-such-page')).toBe(true);
      expect(isAt('http://localhost:3000/no-such-page/2', '/no-such-page')).toBe(false);
      expect(
        isAt(
          'http://localhost:3000/api/v1/organizations/01a2',
          /^\/api\/v1\/organizations\/[\w-]+$/,
        ),
      ).toBe(true);
    });

    it('never matches a location that is no address', () => {
      expect(isAt('', '/')).toBe(false);
      expect(isAt('debugger eval code', '/')).toBe(false);
    });
  });

  describe('a declared error', () => {
    it('matches its status and path, from the resource or else the page', () => {
      expect(
        isDeclared(notFound, failedResponse(404, '/api/v1/invitations/token-verification')),
      ).toBe(true);
      expect(
        isDeclared(notFound, failedResponse(409, '/api/v1/invitations/token-verification')),
      ).toBe(false);
      expect(isDeclared(notFound, failedResponse(404, '/api/v1/setup/token-verification'))).toBe(
        false,
      );
      expect(isDeclared({ ...notFound, source: '' }, failedResponse(404, '/tickets'))).toBe(true);
    });
  });

  describe('the allowlist', () => {
    it("allows WebKit's report of a cancelled fetch of the application's own origin (#734)", () => {
      const prefetch = cancelledFetch('http://localhost:3000/tickets?_rsc=abc');

      expect(isAllowed(prefetch, 'webkit', ORIGIN)).toBe(true);
      expect(
        isAllowed(
          cancelledFetch('http://localhost:3000/api/v1/invitations?projectId=1'),
          'webkit',
          ORIGIN,
        ),
      ).toBe(true);
    });

    it('fails the same report from another origin, or in another browser', () => {
      expect(isAllowed(cancelledFetch('http://localhost:8080/auth/x'), 'webkit', ORIGIN)).toBe(
        false,
      );
      expect(isAllowed(cancelledFetch('http://evil.example.com/x'), 'webkit', ORIGIN)).toBe(false);
      expect(isAllowed(cancelledFetch('http://localhost:3000/tickets'), 'chromium', ORIGIN)).toBe(
        false,
      );
    });
  });

  describe('failuresOf', () => {
    const options = { browser: 'chromium', origin: ORIGIN, hasPassed: true } as const;

    it('fails on an error neither declared nor allowed', () => {
      const error = consoleError('Something broke');

      expect(
        failuresOf(
          [error, notFound],
          [failedResponse(404, '/api/v1/invitations/token-verification')],
          options,
        ),
      ).toEqual({
        unexpected: [error],
        undelivered: [],
      });
    });

    it('does not fail on an error of a page that was being left (#768)', () => {
      const staying: BrowserError = {
        kind: 'pageerror',
        text: 'TypeError: Load failed',
        source: '',
        page: 'http://localhost:3000/portal/tickets/CP-9',
      };
      const leaving: BrowserError = { ...staying, whileLeaving: true };

      expect(failuresOf([leaving], [], { ...options, browser: 'webkit' }).unexpected).toEqual([]);
      expect(failuresOf([staying], [], { ...options, browser: 'webkit' }).unexpected).toEqual([
        staying,
      ]);
    });

    it('fails a passed test on a declared error that did not come, but not a failed one', () => {
      const declared = failedResponse(404, '/no-such-page');

      expect(failuresOf([], [declared], options).undelivered).toEqual([declared]);
      expect(failuresOf([], [declared], { ...options, hasPassed: false }).undelivered).toEqual([]);
    });
  });

  describe('isFailedResponseOf', () => {
    it("takes the browser's report of a failed response at that address", () => {
      expect(isFailedResponseOf(notFound, notFound.source)).toBe(true);
    });

    it('takes another address, another message or an exception as something else', () => {
      expect(isFailedResponseOf(notFound, 'http://localhost:3000/tickets')).toBe(false);
      expect(
        isFailedResponseOf(consoleError('Something broke', notFound.source), notFound.source),
      ).toBe(false);
      expect(isFailedResponseOf({ ...notFound, kind: 'pageerror' }, notFound.source)).toBe(false);
    });
  });
});
