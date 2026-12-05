import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  REVIEW_DAYS,
  SLOTS,
  audit,
  auditInput,
  entryOf,
  main,
  packageOf,
  readEntries,
  readInputs,
} from './audit-exceptions.js';
import { SERVICES } from './trivy-policy.js';

// The shape of a Trivy 0.76.0 JSON report written with TRIVY_SHOW_SUPPRESSED: a result with a
// finding that is not accepted beside a suppressed one, and a result with nothing suppressed. The
// real output of Trivy is checked in trivy-policy.spec.js.
const SUPPRESSED = {
  Type: 'vulnerability',
  Status: 'ignored',
  Statement: 'Filtered by Rego',
  Source: '/home/runner/work/_temp/no-fix.rego',
  Finding: {
    VulnerabilityID: 'CVE-2026-6653',
    PkgName: 'libxml2',
    PkgIdentifier: {
      PURL: 'pkg:deb/debian/libxml2@2.12.7%2Bdfsg%2Breally2.9.14-2.1%2Bdeb13u3?arch=amd64&distro=debian-13.7',
    },
  },
};
const REPORT = {
  SchemaVersion: 2,
  ArtifactName: 'trybun-scan/postgres:main',
  Results: [
    {
      Target: 'trybun-scan/postgres:main (debian 13.7)',
      Class: 'os-pkgs',
      Type: 'debian',
      Vulnerabilities: [{ VulnerabilityID: 'CVE-2026-0001', PkgName: 'openssl' }],
      ExperimentalModifiedFindings: [SUPPRESSED],
    },
    {
      Target: 'usr/local/bin/gosu',
      Class: 'lang-pkgs',
      Type: 'gobinary',
      Vulnerabilities: [{ VulnerabilityID: 'CVE-2026-0002', PkgName: 'stdlib' }],
    },
  ],
};
const SCAN = { service: 'postgres', slot: 'main', image: 'trybun-scan/postgres:main' };

const FEED = JSON.parse(readFileSync(new URL('./fixtures/kev/feed.json', import.meta.url), 'utf8'));
const NOW = new Date('2026-12-04T12:00:00Z');
const FETCHED = { feed: FEED, source: 'https://example.test/kev.json', errors: [] };
const IN_KEV = FEED.vulnerabilities[0].cveID;

// The accepted findings of the images in the forms of .trivy/: one of each kind for postgres.
const NO_FIX = {
  id: 'CVE-2026-6653',
  purl: 'pkg:deb/debian/libxml2',
  reviewed: '2026-12-04',
  reason: 'No fix.',
};
const FALSE_POSITIVE = {
  id: 'CVE-2025-68121',
  paths: ['usr/local/bin/gosu'],
  statement: 'gosu does not use crypto/tls.',
  reviewed: '2026-12-04',
  ends: 'the release without gosu (#646)',
};
const noEntries = () => Object.fromEntries(SERVICES.map((s) => [s, { noFix: [], ignore: [] }]));
const entriesWith = (postgres) => ({
  ...noEntries(),
  postgres: { noFix: [], ignore: [], ...postgres },
});

/** A suppressed finding of the ignore file of postgres. */
const ignored = (id = FALSE_POSITIVE.id, statement = FALSE_POSITIVE.statement) => ({
  Type: 'vulnerability',
  Status: 'ignored',
  Statement: statement,
  Source: '.trivy/postgres/ignore.yaml',
  Finding: {
    VulnerabilityID: id,
    PkgName: 'stdlib',
    PkgIdentifier: { PURL: 'pkg:golang/stdlib@v1.24.6' },
  },
});

/** The inputs of every slot of every image: nothing suppressed, unless given for postgres. */
const allSlots = (postgres = {}) =>
  SERVICES.flatMap((service) =>
    SLOTS.map((slot) =>
      service === 'postgres' && postgres[slot]
        ? {
            service,
            slot,
            image: `x/${service}:${slot}`,
            Results: [{ Target: 't', ExperimentalModifiedFindings: postgres[slot] }],
          }
        : { service, slot, image: null },
    ),
  );

const work = mkdtempSync(join(tmpdir(), 'audit-exceptions-'));
afterAll(() => rmSync(work, { recursive: true, force: true }));

describe('auditInput', () => {
  it('keeps the suppressed findings of each result and leaves out every other finding', () => {
    const input = auditInput(SCAN, REPORT);
    expect(input).toEqual({
      ...SCAN,
      Results: [
        {
          Target: 'trybun-scan/postgres:main (debian 13.7)',
          Class: 'os-pkgs',
          Type: 'debian',
          ExperimentalModifiedFindings: [SUPPRESSED],
        },
      ],
    });
    // The findings that are not accepted stay in code scanning, visible to maintainers only.
    expect(JSON.stringify(input)).not.toMatch(/Vulnerabilities|CVE-2026-0001|CVE-2026-0002/);
  });

  it('keeps a scan that suppressed nothing, with no results', () => {
    expect(auditInput(SCAN, { Results: [REPORT.Results[1]] })).toEqual({ ...SCAN, Results: [] });
    expect(auditInput(SCAN, {})).toEqual({ ...SCAN, Results: [] });
  });

  it('writes the marker of a slot without an image', () => {
    for (const image of ['', null, undefined]) {
      expect(auditInput({ service: 'web', slot: 'previous', image })).toEqual({
        service: 'web',
        slot: 'previous',
        image: null,
      });
    }
  });
});

describe('packageOf', () => {
  it('drops the version, qualifiers and subpath, as package_of of .trivy/no-fix.rego', () => {
    expect(packageOf(SUPPRESSED.Finding.PkgIdentifier.PURL)).toBe('pkg:deb/debian/libxml2');
    expect(packageOf('pkg:npm/%40prisma/dev@0.1.0#lib')).toBe('pkg:npm/%40prisma/dev');
    expect(packageOf('pkg:golang/stdlib')).toBe('pkg:golang/stdlib');
  });
});

describe('entryOf', () => {
  const entries = entriesWith({ noFix: [NO_FIX], ignore: [FALSE_POSITIVE] });

  it('finds the entry of the policy by ID and the package of the URL', () => {
    expect(entryOf(SUPPRESSED, entries.postgres)).toEqual({ kind: 'noFix', index: 0 });
    const other = structuredClone(SUPPRESSED);
    other.Finding.PkgIdentifier.PURL = 'pkg:deb/debian/libxml2-utils@1.0';
    expect(entryOf(other, entries.postgres)).toBeUndefined();
    delete other.Finding.PkgIdentifier;
    expect(entryOf(other, entries.postgres)).toBeUndefined();
  });

  it('finds the entry of the ignore file by ID and the statement Trivy recorded', () => {
    expect(entryOf(ignored(), entries.postgres)).toEqual({ kind: 'ignore', index: 0 });
    expect(entryOf(ignored(FALSE_POSITIVE.id, 'Another.'), entries.postgres)).toBeUndefined();
    expect(entryOf(ignored('CVE-2025-1'), entries.postgres)).toBeUndefined();
  });

  it('tells entries with one ID apart by their statements', () => {
    const second = { ...FALSE_POSITIVE, paths: ['usr/bin/other'], statement: 'Other.' };
    const { postgres } = entriesWith({ ignore: [FALSE_POSITIVE, second] });
    expect(entryOf(ignored(FALSE_POSITIVE.id, 'Other.'), postgres)).toEqual({
      kind: 'ignore',
      index: 1,
    });
  });
});

describe('audit', () => {
  const run = (inputs, entries, fetched = FETCHED, now = NOW) =>
    audit({ inputs, entries, fetched, now });

  it('passes with no section when every entry hid a finding and none is in KEV', () => {
    const result = run(
      allSlots({ current: [SUPPRESSED, ignored()] }),
      entriesWith({ noFix: [NO_FIX], ignore: [FALSE_POSITIVE] }),
    );
    expect(result).toMatchObject({
      passed: true,
      sections: { kev: [], overdue: [], stale: [] },
      incomplete: [],
      problems: [],
    });
    expect(result.summary).toMatch(/KEV check passed: none of the 2 accepted findings/);
  });

  it(`reports a review more than ${REVIEW_DAYS} days ago, and keeps the scan green`, () => {
    const result = run(
      allSlots({ current: [SUPPRESSED, ignored()] }),
      entriesWith({
        noFix: [{ ...NO_FIX, reviewed: '2026-11-03' }],
        ignore: [{ ...FALSE_POSITIVE, reviewed: '2026-11-04' }],
      }),
    );
    expect(result.passed).toBe(true);
    expect(result.sections.overdue).toEqual([
      '- `.trivy/postgres/no-fix.json`: CVE-2026-6653, reviewed 2026-11-03, review due 2026-12-03.',
    ]);
  });

  it('reports an entry of either file that hid nothing in any slot of a complete image', () => {
    const result = run(
      allSlots({ main: [], current: [] }),
      entriesWith({ noFix: [NO_FIX], ignore: [FALSE_POSITIVE] }),
    );
    expect(result.passed).toBe(true);
    expect(result.incomplete).toEqual([]);
    expect(result.sections.stale).toEqual([
      '- `.trivy/postgres/no-fix.json`: CVE-2026-6653: it hid nothing in any slot of the image.',
      '- `.trivy/postgres/ignore.yaml`: CVE-2025-68121: it hid nothing in any slot of the image.',
    ]);
  });

  it('does not report an entry that hid a finding in one slot only', () => {
    const result = run(allSlots({ previous: [SUPPRESSED] }), entriesWith({ noFix: [NO_FIX] }));
    expect(result.sections.stale).toEqual([]);
  });

  it('reports no stale entry of an image with a missing artifact, and names the image', () => {
    const inputs = allSlots().filter(
      (input) => !(input.service === 'postgres' && input.slot === 'previous'),
    );
    const result = run(inputs, entriesWith({ noFix: [NO_FIX], ignore: [FALSE_POSITIVE] }));
    expect(result.incomplete).toEqual(['postgres']);
    expect(result.sections.stale).toEqual([]);
    expect(result.summary).toMatch(/stale entries are not reported: postgres\./);
  });

  it('reports an extension from the day its expired_at begins, also of an incomplete image', () => {
    const extension = (expiredAt) => ({
      id: 'CVE-2026-1234',
      purls: ['pkg:npm/foo@1.0.0'],
      statement: 'Fixed in 1.0.1 (https://example.test).',
      reviewed: '2026-12-01',
      fix_available: '2026-11-30',
      expired_at: expiredAt,
    });
    const inputs = allSlots().filter((input) => input.service !== 'postgres');
    const result = run(inputs, entriesWith({ ignore: [extension('2026-12-04')] }));
    expect(result.sections.stale).toEqual([
      '- `.trivy/postgres/ignore.yaml`: CVE-2026-1234: the extension expired on 2026-12-04.',
    ]);
    expect(run(inputs, entriesWith({ ignore: [extension('2026-12-05')] })).sections.stale).toEqual(
      [],
    );
  });

  it('fails on an accepted finding in KEV and names the file of its entry', () => {
    const inKev = ignored(IN_KEV, 'In KEV.');
    const result = run(
      allSlots({ main: [inKev] }),
      entriesWith({ ignore: [{ ...FALSE_POSITIVE, id: IN_KEV, statement: 'In KEV.' }] }),
    );
    expect(result.passed).toBe(false);
    expect(result.sections.kev).toEqual([
      `- ${IN_KEV} (image postgres) is known to be exploited: remove its entry from \`.trivy/postgres/ignore.yaml\` and fix the finding.`,
    ]);
    expect(result.summary).toMatch(/\*\*KEV check failed:\*\* accepted findings are known/);
  });

  it('gives one line for an accepted finding in KEV of several slots and packages', () => {
    const inKev = ignored(IN_KEV, 'In KEV.');
    const otherPackage = { ...inKev, Finding: { ...inKev.Finding, PkgName: 'other' } };
    const result = run(
      allSlots({ main: [inKev], current: [inKev, otherPackage] }),
      entriesWith({ ignore: [{ ...FALSE_POSITIVE, id: IN_KEV, statement: 'In KEV.' }] }),
    );
    expect(result.sections.kev).toEqual([
      `- ${IN_KEV} (image postgres) is known to be exploited: remove its entry from \`.trivy/postgres/ignore.yaml\` and fix the finding.`,
    ]);
  });

  it('fails when the KEV catalog cannot be used, with the stable reason in the section', () => {
    const result = run(allSlots(), noEntries(), { errors: ['https://x (attempt 1): HTTP 503'] });
    expect(result.passed).toBe(false);
    expect(result.sections.kev).toEqual([
      '- The KEV catalog cannot be used (it could not be fetched), so no accepted finding was checked; the next run retries.',
    ]);
  });

  it('keeps the values of the KEV catalog out of the section, and shows them in the summary', () => {
    // Date.parse accepts text in parentheses, so this value passes as a date (m1 of PR #684).
    const released = 'Nov 1 2026 (@octocat [click](https://evil.example))';
    const result = run(allSlots(), noEntries(), {
      ...FETCHED,
      feed: { ...FETCHED.feed, dateReleased: released },
    });
    expect(result.passed).toBe(false);
    expect(result.sections.kev).toEqual([
      '- The KEV catalog cannot be used ("dateReleased" is older than 14 days), so no accepted finding was checked; the next run retries.',
    ]);
    expect(result.summary).toContain(released);
  });

  it('fails on a suppressed finding without its entry, and shows only a valid ID', () => {
    const unknown = ignored('CVE-2025-68121', 'Changed statement.');
    const forged = ignored('<img src=x>', 'x');
    const result = run(allSlots({ main: [unknown, forged] }), entriesWith({ ignore: [] }));
    expect(result.passed).toBe(false);
    expect(result.problems).toEqual([
      'The suppressed finding CVE-2025-68121 of postgres (main) matches no entry of `.trivy/postgres/`: has the output of Trivy changed?',
      'The suppressed finding (invalid ID) of postgres (main) matches no entry of `.trivy/postgres/`: has the output of Trivy changed?',
    ]);
  });

  it('never puts the package name of a report in the sections of the issue', () => {
    const inKev = ignored(IN_KEV, 'In KEV.');
    inKev.Finding.PkgName = '[link](https://evil.test) @someone';
    const result = run(
      allSlots({ main: [inKev] }),
      entriesWith({ ignore: [{ ...FALSE_POSITIVE, id: IN_KEV, statement: 'In KEV.' }] }),
    );
    expect(JSON.stringify(result.sections)).not.toMatch(/evil|@someone/);
  });
});

describe('readInputs and readEntries', () => {
  it('reads the artifacts and rejects files that are not the input of their service and slot', () => {
    const dir = join(work, 'inputs');
    mkdirSync(dir);
    writeFileSync(join(dir, 'audit-web-main.json'), JSON.stringify(auditInput(SCAN, REPORT)));
    writeFileSync(join(dir, 'audit-postgres-main.json'), JSON.stringify(auditInput(SCAN, REPORT)));
    writeFileSync(
      join(dir, 'audit-web-previous.json'),
      JSON.stringify(auditInput({ service: 'web', slot: 'previous', image: '' })),
    );
    writeFileSync(join(dir, 'audit-web-current.json'), '{');
    writeFileSync(join(dir, 'notes.txt'), 'ignored');
    const { inputs, problems } = readInputs(dir);
    expect(inputs.map((input) => `${input.service} ${input.slot}`)).toEqual([
      'postgres main',
      'web previous',
    ]);
    expect(problems).toEqual([
      expect.stringMatching(/^The artifact audit-web-current\.json cannot be read: /),
      'The artifact audit-web-main.json is not the input of the audit of its service and slot.',
    ]);
  });

  it('reads no input when no scan job left an artifact, so every image is incomplete', () => {
    const { inputs, problems } = readInputs(join(work, 'no-artifacts'));
    expect({ inputs, problems }).toEqual({ inputs: [], problems: [] });
    const result = audit({ inputs, entries: noEntries(), fetched: FETCHED, now: NOW });
    expect(result.incomplete).toEqual(SERVICES);
  });

  it('reads the accepted findings of every image of the repository', async () => {
    const entries = await readEntries();
    expect(Object.keys(entries)).toEqual(SERVICES);
    for (const service of SERVICES) {
      expect(Array.isArray(entries[service].noFix)).toBe(true);
      expect(Array.isArray(entries[service].ignore)).toBe(true);
    }
  });
});

describe('main', () => {
  const run = async (args, io = {}) => {
    const errors = [];
    const output = [];
    const code = await main(args, {
      err: (text) => errors.push(text),
      out: (text) => output.push(text),
      summary: '',
      ...io,
    });
    return { code, errors: errors.join(''), output: output.join('') };
  };
  const report = join(work, 'report.json');
  writeFileSync(report, JSON.stringify(REPORT));

  it('writes the input of the audit of a scan', async () => {
    const out = join(work, 'audit-postgres-main.json');
    expect(await run(['extract', 'postgres', 'main', SCAN.image, report, out])).toMatchObject({
      code: 0,
      errors: '',
    });
    expect(JSON.parse(readFileSync(out, 'utf8'))).toEqual(auditInput(SCAN, REPORT));
  });

  it('writes the marker of a slot without an image without reading a report', async () => {
    const out = join(work, 'audit-web-previous.json');
    const missing = join(work, 'missing.json');
    expect((await run(['extract', 'web', 'previous', '', missing, out])).code).toBe(0);
    expect(JSON.parse(readFileSync(out, 'utf8'))).toEqual({
      service: 'web',
      slot: 'previous',
      image: null,
    });
  });

  it('fails, writing nothing, when the report of an image cannot be read', async () => {
    const out = join(work, 'audit-server-current.json');
    const image = 'ghcr.io/trybun/server:0.4';
    const missing = join(work, 'missing.json');
    const { code, errors } = await run(['extract', 'server', 'current', image, missing, out]);
    expect(code).toBe(1);
    expect(errors).toMatch(/report of server \(current\) cannot be read/);
    expect(() => readFileSync(out)).toThrow();
  });

  it.each([
    [[]],
    [['scan', 'postgres', 'main', SCAN.image, report, 'out.json']],
    [['extract', 'mail', 'main', SCAN.image, report, 'out.json']],
    [['extract', 'postgres', 'next', SCAN.image, report, 'out.json']],
    [['extract', 'postgres', 'main', SCAN.image, report]],
    [['extract', 'postgres', 'main', SCAN.image, report, '']],
    [['audit', 'dir']],
    [['audit', '', 'result.json']],
  ])('prints the usage for the arguments %j', async (args) => {
    const { code, errors } = await run(args);
    expect(code).toBe(2);
    expect(errors).toMatch(/^Usage: node scripts\/audit-exceptions\.js extract/);
  });

  /** A repository root with the given postgres files, and the artifacts of every slot. */
  function setUp(name, { noFix = [], ignore = 'vulnerabilities: []\n', postgres = {} }) {
    const root = join(work, name);
    for (const service of SERVICES) {
      mkdirSync(join(root, `.trivy/${service}`), { recursive: true });
      const own = service === 'postgres';
      writeFileSync(join(root, `.trivy/${service}/no-fix.json`), JSON.stringify(own ? noFix : []));
      writeFileSync(
        join(root, `.trivy/${service}/ignore.yaml`),
        own ? ignore : 'vulnerabilities: []\n',
      );
    }
    const dir = join(root, 'artifacts');
    mkdirSync(dir);
    for (const input of allSlots(postgres)) {
      writeFileSync(join(dir, `audit-${input.service}-${input.slot}.json`), JSON.stringify(input));
    }
    return { root, dir, result: join(root, 'result.json') };
  }
  const feed = async () => ({ ok: true, status: 200, json: async () => FEED });

  it('audits the artifacts with the YAML of the ignore files and writes the result', async () => {
    const { root, dir, result } = setUp('passing', {
      noFix: [NO_FIX],
      ignore: `vulnerabilities:\n  - id: ${FALSE_POSITIVE.id}\n    paths: [usr/local/bin/gosu]\n    statement: ${FALSE_POSITIVE.statement}\n    reviewed: 2026-12-04\n    ends: later\n`,
      postgres: { current: [SUPPRESSED, ignored()] },
    });
    const { code, output } = await run(['audit', dir, result], { root, fetchImpl: feed, now: NOW });
    expect(code).toBe(0);
    expect(output).toMatch(/KEV check passed/);
    expect(JSON.parse(readFileSync(result, 'utf8'))).toMatchObject({
      passed: true,
      sections: { kev: [], overdue: [], stale: [] },
    });
  });

  it('writes the result before it fails on an accepted finding in KEV', async () => {
    const { root, dir, result } = setUp('kev', {
      noFix: [{ ...NO_FIX, id: IN_KEV }],
      postgres: {
        main: [{ ...SUPPRESSED, Finding: { ...SUPPRESSED.Finding, VulnerabilityID: IN_KEV } }],
      },
    });
    const summary = join(root, 'summary.md');
    const { code } = await run(['audit', dir, result], {
      root,
      fetchImpl: feed,
      now: NOW,
      summary,
    });
    expect(code).toBe(1);
    expect(JSON.parse(readFileSync(result, 'utf8')).sections.kev).toEqual([
      `- ${IN_KEV} (image postgres) is known to be exploited: remove its entry from \`.trivy/postgres/no-fix.json\` and fix the finding.`,
    ]);
    expect(readFileSync(summary, 'utf8')).toMatch(/\*\*KEV check failed:\*\*/);
  });

  it('fails on an artifact that is not valid, and counts its image as incomplete', async () => {
    const { root, dir, result } = setUp('broken', { noFix: [NO_FIX] });
    writeFileSync(join(dir, 'audit-postgres-main.json'), '{');
    const { code, output } = await run(['audit', dir, result], {
      root,
      fetchImpl: feed,
      now: NOW,
    });
    expect(code).toBe(1);
    expect(output).toMatch(/\*\*Audit failed:\*\* The artifact audit-postgres-main\.json/);
    expect(JSON.parse(readFileSync(result, 'utf8'))).toMatchObject({
      passed: false,
      incomplete: ['postgres'],
      sections: { stale: [] },
    });
  });
});
