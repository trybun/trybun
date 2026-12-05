import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import {
  ATTEMPTS,
  FEEDS,
  checkKev,
  feedProblems,
  fetchFeed,
  main,
  suppressedFindings,
} from './kev.js';

// Derived from the real catalog of 2026-12-03 (version 2026.12.03): its header and first three
// entries, with `count` set to 3.
const FEED = JSON.parse(readFileSync(new URL('./fixtures/kev/feed.json', import.meta.url), 'utf8'));
const NOW = new Date('2026-12-04T12:00:00Z');
const feedWith = (fields) => ({ ...structuredClone(FEED), ...fields });
const listing = (...ids) =>
  feedWith({
    count: FEED.count + ids.length,
    vulnerabilities: [...FEED.vulnerabilities, ...ids.map((cveID) => ({ cveID }))],
  });

// The shape of `ExperimentalModifiedFindings` in Trivy 0.76.0 JSON (TRIVY_SHOW_SUPPRESSED), as the
// release scan of postgres writes it: one finding of the policy, one of the ignore file.
const POSTGRES_REPORT = {
  Results: [
    {
      Target: 'ghcr.io/trybun/postgres:0.4 (debian 13.7)',
      ExperimentalModifiedFindings: [
        {
          Type: 'vulnerability',
          Status: 'ignored',
          Statement: 'Filtered by Rego',
          Source: '/home/runner/work/_temp/no-fix.rego',
          Finding: { VulnerabilityID: 'CVE-2026-6653', PkgName: 'libxml2' },
        },
      ],
    },
    {
      Target: 'usr/local/bin/gosu',
      Vulnerabilities: [],
      ExperimentalModifiedFindings: [
        {
          Type: 'vulnerability',
          Status: 'ignored',
          Statement: 'gosu does not use crypto/tls.',
          Source: '.trivy/postgres/ignore.yaml',
          Finding: { VulnerabilityID: 'CVE-2025-68121', PkgName: 'stdlib' },
        },
      ],
    },
  ],
};
const SUPPRESSED = suppressedFindings('postgres', POSTGRES_REPORT);
const fetched = (feed) => ({ feed, source: FEEDS[0], errors: [] });

describe('suppressedFindings', () => {
  it('reads the findings of the policy and of the ignore file, with the file of their entry', () => {
    expect(SUPPRESSED).toEqual([
      {
        service: 'postgres',
        id: 'CVE-2026-6653',
        pkg: 'libxml2',
        entry: '.trivy/postgres/no-fix.json',
      },
      {
        service: 'postgres',
        id: 'CVE-2025-68121',
        pkg: 'stdlib',
        entry: '.trivy/postgres/ignore.yaml',
      },
    ]);
  });

  it('reads a report without suppressed findings', () => {
    expect(suppressedFindings('web', { Results: [{ Vulnerabilities: [] }] })).toEqual([]);
    expect(suppressedFindings('web', {})).toEqual([]);
  });
});

describe('feedProblems', () => {
  it('accepts the real catalog', () => {
    expect(feedProblems(FEED, NOW)).toEqual([]);
  });

  it.each([
    [feedWith({ catalogVersion: undefined }), 'no "catalogVersion"'],
    [feedWith({ vulnerabilities: undefined }), 'no list "vulnerabilities"'],
    [feedWith({ count: 0, vulnerabilities: [] }), '"count" is not a number above 0'],
    [feedWith({ count: 4 }), '"count" is 4, but the catalog has 3 entries'],
    [feedWith({ dateReleased: 'yesterday' }), 'no valid "dateReleased"'],
    [
      feedWith({ dateReleased: '2026-12-05T00:00:00Z' }),
      '"dateReleased" 2026-12-05T00:00:00Z is in the future',
    ],
    [
      feedWith({ dateReleased: '2026-11-19T11:59:59Z' }),
      '"dateReleased" 2026-11-19T11:59:59Z is older than 14 days',
    ],
    [listing('not-a-cve'), 'an entry without a valid "cveID"'],
    ['<html>', 'the catalog is not a JSON object'],
  ])('rejects a catalog: %#', (feed, problem) => {
    expect(feedProblems(feed, NOW).map((found) => found.detail)).toContain(problem);
  });

  it.each([
    [feedWith({ count: 4 }), '"count" does not match the entries'],
    [feedWith({ dateReleased: '2026-12-05T00:00:00Z' }), '"dateReleased" is in the future'],
    [feedWith({ dateReleased: '2026-11-19T11:59:59Z' }), '"dateReleased" is older than 14 days'],
  ])('gives a fixed reason without the values of the catalog: %#', (feed, reason) => {
    expect(feedProblems(feed, NOW).map((found) => found.reason)).toContain(reason);
  });

  it('accepts a catalog released exactly 14 days ago', () => {
    expect(feedProblems(feedWith({ dateReleased: '2026-11-20T12:00:00Z' }), NOW)).toEqual([]);
  });
});

describe('checkKev', () => {
  it('passes when no accepted finding is in the catalog', () => {
    const { passed, report } = checkKev(SUPPRESSED, fetched(FEED), NOW);
    expect(passed).toBe(true);
    expect(report).toContain('none of the 2 accepted findings is in the catalog 2026.12.03');
  });

  it('fails on an accepted finding in the catalog, naming it and its entry', () => {
    const { passed, report } = checkKev(SUPPRESSED, fetched(listing('CVE-2026-6653')), NOW);
    expect(passed).toBe(false);
    expect(report).toContain(
      '- CVE-2026-6653 (libxml2, image postgres): remove its entry from `.trivy/postgres/no-fix.json`',
    );
    expect(report).not.toContain('CVE-2025-68121 (');
  });

  it('fails closed when the catalog cannot be fetched or is not valid', () => {
    const unreachable = checkKev(SUPPRESSED, { errors: ['https://… (attempt 1): HTTP 503'] }, NOW);
    expect(unreachable.passed).toBe(false);
    expect(unreachable.report).toContain('it could not be fetched');
    expect(unreachable.report).toContain('retry it once the catalog is back');
    expect(unreachable.report).toContain('- https://… (attempt 1): HTTP 503');
    const stale = checkKev([], fetched(feedWith({ dateReleased: '2026-10-01T00:00:00Z' })), NOW);
    expect(stale.passed).toBe(false);
  });

  it('lists accepted findings that only have a GHSA ID, which the catalog cannot list', () => {
    const ghsa = { service: 'server', id: 'GHSA-ghv9-86vm-4v8m', pkg: 'cross-spawn', entry: 'x' };
    const { passed, report } = checkKev([ghsa], fetched(FEED), NOW);
    expect(passed).toBe(true);
    expect(report).toContain('- GHSA-ghv9-86vm-4v8m (cross-spawn, image server)');
  });

  it('lists a finding of several slots once', () => {
    const twice = [...SUPPRESSED, ...SUPPRESSED];
    const inKev = checkKev(twice, fetched(listing('CVE-2026-6653')), NOW).report;
    expect(inKev.split('- CVE-2026-6653 (libxml2, image postgres)')).toHaveLength(2);
    const ghsa = { service: 'server', id: 'GHSA-ghv9-86vm-4v8m', pkg: 'cross-spawn', entry: 'x' };
    const unmatchable = checkKev([ghsa, ghsa], fetched(FEED), NOW).report;
    expect(unmatchable.split('- GHSA-ghv9-86vm-4v8m (cross-spawn, image server)')).toHaveLength(2);
  });
});

describe('fetchFeed', () => {
  const ok = (body) => ({ ok: true, status: 200, json: async () => body });
  const sleep = vi.fn(async () => {});

  it('takes the catalog of CISA, without a cache', async () => {
    const fetchImpl = vi.fn(async () => ok(FEED));
    expect(await fetchFeed(fetchImpl, sleep)).toEqual({ feed: FEED, source: FEEDS[0], errors: [] });
    expect(fetchImpl).toHaveBeenCalledWith(
      FEEDS[0],
      expect.objectContaining({ cache: 'no-store' }),
    );
  });

  it('tries CISA three times, then the mirror', async () => {
    const fetchImpl = vi.fn(async (url) =>
      url === FEEDS[0] ? { ok: false, status: 503 } : ok(FEED),
    );
    const result = await fetchFeed(fetchImpl, sleep);
    expect(result.source).toBe(FEEDS[1]);
    expect(result.errors).toHaveLength(ATTEMPTS);
    expect(fetchImpl).toHaveBeenCalledTimes(ATTEMPTS + 1);
  });

  it('returns no catalog when both sources fail, with every error', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error('getaddrinfo ENOTFOUND');
    });
    const result = await fetchFeed(fetchImpl, sleep);
    expect(result.feed).toBeUndefined();
    expect(result.errors).toHaveLength(2 * ATTEMPTS);
  });

  it('treats a body that is not JSON as a failed attempt', async () => {
    const fetchImpl = vi.fn(async (url) =>
      url === FEEDS[0]
        ? { ok: true, status: 200, json: async () => JSON.parse('<html>') }
        : ok(FEED),
    );
    expect((await fetchFeed(fetchImpl, sleep)).source).toBe(FEEDS[1]);
  });
});

describe('main (the command line of the release)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kev-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const report = join(dir, 'trivy-postgres.json');
  writeFileSync(report, JSON.stringify(POSTGRES_REPORT));
  const run = (args, feed) => {
    const summary = join(dir, `summary-${Math.random()}.md`);
    const out = vi.fn();
    const err = vi.fn();
    const fetchImpl = vi.fn(async () =>
      feed ? { ok: true, status: 200, json: async () => feed } : { ok: false, status: 503 },
    );
    return main(args, { fetchImpl, sleep: async () => {}, now: NOW, summary, out, err }).then(
      (code) => ({
        code,
        out: out.mock.calls.join(''),
        err: err.mock.calls.join(''),
        summary: (() => {
          try {
            return readFileSync(summary, 'utf8');
          } catch {
            return '';
          }
        })(),
      }),
    );
  };

  it('passes, and writes the result to the output and the job summary', async () => {
    const result = await run([`postgres:${report}`], FEED);
    expect(result.code).toBe(0);
    expect(result.out).toContain('KEV check passed');
    expect(result.summary).toBe(result.out);
  });

  it('fails on an accepted finding in the catalog, and when the catalog cannot be fetched', async () => {
    const listed = await run([`postgres:${report}`], listing('CVE-2025-68121'));
    expect(listed.code).toBe(1);
    expect(listed.summary).toContain('remove its entry from `.trivy/postgres/ignore.yaml`');
    expect((await run([`postgres:${report}`], undefined)).code).toBe(1);
  });

  it('fails closed, naming the report, when a report is missing or not JSON', async () => {
    const notJson = join(dir, 'not-json.json');
    writeFileSync(notJson, '<html>');
    for (const path of [join(dir, 'missing.json'), notJson]) {
      const result = await run([`postgres:${report}`, `server:${path}`], FEED);
      expect(result.code).toBe(1);
      expect(result.err).toContain(`the report of the image server (${path}) cannot be read`);
      expect(result.summary).toBe(result.err);
      expect(result.out).toBe('');
    }
  });

  it('rejects arguments without a known image or without a report', async () => {
    for (const args of [[], [report], ['postgres:'], [`caddy:${report}`], [`Postgres:${report}`]]) {
      const result = await run(args, FEED);
      expect(result.code, String(args)).toBe(2);
      expect(result.err).toContain('Usage');
    }
  });

  it('sets the exit code of the process', () => {
    const result = spawnSync(process.execPath, ['scripts/kev.js'], { encoding: 'utf8' });
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('Usage: node scripts/kev.js');
  });
});
