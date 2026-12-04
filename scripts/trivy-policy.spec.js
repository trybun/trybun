// Test of the accepted findings with Trivy itself (§2.10, job "Trivy policy" of ci.yml): the policy
// of each image and its ignore file are applied with `trivy convert` to raw reports, as the release
// and the daily image scan apply them. Trivy runs with Docker from its image in compose.tools.yaml,
// pinned by digest and updated by Dependabot, whose tag must equal the version of the scans.
//
// Fixtures: `trivy image --scanners vuln --severity CRITICAL --ignorefile '' -f json` of the
// published images ghcr.io/trybun/postgres:0.4 and ghcr.io/trybun/server:0.4 with Trivy 0.76.0,
// unchanged; regenerate them with each update of the pinned Trivy version while the images exist.
// `convert` reuses their Status and FixedVersion, so the test cannot cover a change of detection by
// trivy-db. Cases that no real report has are derived from them in `derived` below.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import { auditInput, entryOf, readEntries } from './audit-exceptions.js';
import { policy } from './trivy-policy.js';

const IMAGE = parseYaml(readFileSync('compose.tools.yaml', 'utf8')).services.trivy.image;
const FIXTURES = new URL('./fixtures/trivy-policy/', import.meta.url);
const raw = (name) => JSON.parse(readFileSync(new URL(name, FIXTURES), 'utf8'));

let work;

beforeAll(() => {
  work = mkdtempSync(join(tmpdir(), 'trivy-policy-'));
});

afterAll(() => {
  if (work) {
    rmSync(work, { recursive: true, force: true });
  }
});

let runs = 0;

/**
 * Runs the scan step on a report: the files of an image applied with `trivy convert`.
 * @param {object} report a raw Trivy report
 * @param {object} files `policy` (Rego) and `ignore` (YAML) as text
 * @returns {{ result: any, trivy: Function }} the JSON of the scan step, and Trivy run in its
 *   directory
 */
function scan(report, { policy: rego, ignore }) {
  const dir = join(work, String((runs += 1)));
  mkdirSync(dir);
  writeFileSync(join(dir, 'report.json'), JSON.stringify(report));
  writeFileSync(join(dir, 'no-fix.rego'), rego);
  writeFileSync(join(dir, 'ignore.yaml'), ignore);
  const trivy = (...args) =>
    spawnSync(
      'docker',
      [
        'run',
        '--rm',
        '--network',
        'none',
        '--user',
        `${process.getuid()}:${process.getgid()}`,
        '--env',
        'HOME=/tmp',
        '--env',
        'TRIVY_SHOW_SUPPRESSED=true',
        '--volume',
        `${dir}:/work`,
        '--workdir',
        '/work',
        IMAGE,
        'convert',
        '--quiet',
        ...args,
      ],
      { encoding: 'utf8' },
    );
  // The scan step: the ignore file and the policy of the image, JSON with the suppressed findings.
  const run = trivy(
    '--ignorefile',
    'ignore.yaml',
    '--ignore-policy',
    'no-fix.rego',
    '--format',
    'json',
    '--output',
    'scan.json',
    'report.json',
  );
  expect(run.status, run.stderr).toBe(0);
  return { result: JSON.parse(readFileSync(join(dir, 'scan.json'), 'utf8')), trivy };
}

/**
 * Applies the files of an image to a report with `trivy convert`.
 * @param {object} report a raw Trivy report
 * @param {object} files `policy` (Rego) and `ignore` (YAML) as text
 * @returns {{ hidden: string[], reported: string[], gate: number }} the IDs of the suppressed and of
 *   the remaining findings, as `CVE package`, and the exit code of the gate of the release
 */
function apply(report, files) {
  const { result, trivy } = scan(report, files);
  // The gate of the release, converted from that JSON.
  const gate = trivy('--ignorefile', '', '--exit-code', '1', '--format', 'table', 'scan.json');
  const name = (finding) => `${finding.VulnerabilityID} ${finding.PkgName}`;
  return {
    hidden: result.Results.flatMap((r) => r.ExperimentalModifiedFindings ?? []).map((m) =>
      name(m.Finding),
    ),
    reported: result.Results.flatMap((r) => r.Vulnerabilities ?? []).map(name),
    gate: gate.status,
  };
}

/** The files of an image of the repository. */
const filesOf = (service) => ({
  policy: policy(service),
  ignore: readFileSync(`.trivy/${service}/ignore.yaml`, 'utf8'),
});

/** The shared rule with other "no fix" entries, and no ignore file entries. */
function withEntries(entries) {
  const root = join(work, `root-${(runs += 1)}`);
  mkdirSync(join(root, '.trivy/postgres'), { recursive: true });
  cpSync('.trivy/no-fix.rego', join(root, '.trivy/no-fix.rego'));
  writeFileSync(join(root, '.trivy/postgres/no-fix.json'), JSON.stringify(entries));
  return { policy: policy('postgres', root), ignore: 'vulnerabilities: []\n' };
}

const entry = (id, purl) => ({ id, purl, reviewed: '2026-12-04', reason: 'test' });

const LIBXML2 = 'CVE-2026-6653 libxml2';
const GOSU = 'CVE-2025-68121 stdlib';
const CROSS_SPAWN = 'CVE-2026-137199 cross-spawn';

/**
 * Derived fixtures: the real report of postgres:0.4 with its libxml2 finding (status `affected`,
 * no fixed version) or gosu finding (with a fixed version) changed by `change`, or with a copy of
 * the libxml2 finding added.
 */
const derived = {
  libxml2(change) {
    const report = raw('postgres-0.4.json');
    const finding = report.Results[0].Vulnerabilities[0];
    expect(finding.VulnerabilityID).toBe('CVE-2026-6653');
    change(finding);
    return report;
  },
  gosu(change) {
    const report = raw('postgres-0.4.json');
    const finding = report.Results[1].Vulnerabilities[0];
    expect(finding.VulnerabilityID).toBe('CVE-2025-68121');
    change(finding);
    return report;
  },
  addLibxml2Copy(change) {
    const report = raw('postgres-0.4.json');
    const copy = structuredClone(report.Results[0].Vulnerabilities[0]);
    change(copy);
    report.Results[0].Vulnerabilities.push(copy);
    return report;
  },
};

describe('the Trivy of the test (compose.tools.yaml)', () => {
  it('is pinned to a digest and is the version of the release and the daily image scan', () => {
    const [, tag] = /^aquasec\/trivy:(\d+\.\d+\.\d+)@sha256:[0-9a-f]{64}$/.exec(IMAGE) ?? [];
    expect(tag, IMAGE).toBeDefined();
    for (const workflow of ['release.yml', 'image-scan.yml']) {
      const { jobs } = parseYaml(readFileSync(`.github/workflows/${workflow}`, 'utf8'));
      const versions = Object.values(jobs)
        .flatMap((job) => job.steps ?? [])
        .filter((step) => step.uses?.startsWith('aquasecurity/trivy-action@'))
        .map((step) => step.with?.version);
      expect(versions.length, workflow).toBeGreaterThan(0);
      expect(new Set(versions), workflow).toEqual(new Set([`v${tag}`]));
    }
  });
});

describe('the accepted findings of the images (.trivy/)', () => {
  it('hide the findings accepted for postgres and pass its gate', () => {
    expect(apply(raw('postgres-0.4.json'), filesOf('postgres'))).toEqual({
      hidden: [LIBXML2, GOSU],
      reported: [],
      gate: 0,
    });
  });

  it('hide the finding accepted for server and pass its gate', () => {
    expect(apply(raw('server-0.4.json'), filesOf('server'))).toEqual({
      hidden: [CROSS_SPAWN],
      reported: [],
      gate: 0,
    });
  });

  it('hide nothing in the report of another image: an entry applies to its own image (Q6)', () => {
    expect(apply(raw('postgres-0.4.json'), filesOf('server'))).toEqual({
      hidden: [],
      reported: [LIBXML2, GOSU],
      gate: 1,
    });
    expect(apply(raw('server-0.4.json'), filesOf('postgres'))).toEqual({
      hidden: [],
      reported: [CROSS_SPAWN],
      gate: 1,
    });
  });
});

describe('the input of the audit of the daily scan (scripts/audit-exceptions.js)', () => {
  it('keeps the suppressed findings of the real scan output and none that is reported', () => {
    // libxml2 with a fixed version stays reported; gosu is hidden by the ignore file.
    const report = derived.libxml2((finding) => {
      finding.Status = 'fixed';
      finding.FixedVersion = '2.99.0';
    });
    const { result } = scan(report, filesOf('postgres'));
    const image = 'ghcr.io/trybun/postgres:0.4';
    const input = auditInput({ service: 'postgres', slot: 'current', image }, result);
    expect(input).toMatchObject({ service: 'postgres', slot: 'current', image });
    const suppressed = input.Results.flatMap((r) => r.ExperimentalModifiedFindings);
    expect(suppressed.map((m) => `${m.Finding.VulnerabilityID} ${m.Finding.PkgName}`)).toEqual([
      GOSU,
    ]);
    expect(JSON.stringify(input)).not.toMatch(/"Vulnerabilities"|CVE-2026-6653/);
  });
});

describe('the entries of the findings Trivy suppressed (scripts/audit-exceptions.js)', () => {
  it.each([
    ['postgres', 'postgres-0.4.json', [`noFix 0 ${LIBXML2}`, `ignore 0 ${GOSU}`]],
    ['server', 'server-0.4.json', [`ignore 0 ${CROSS_SPAWN}`]],
  ])(
    'attributes each suppressed finding of %s to its entry, by what Trivy recorded',
    async (service, fixture, expected) => {
      const entries = (await readEntries())[service];
      const { result } = scan(raw(fixture), filesOf(service));
      const attributed = result.Results.flatMap((r) => r.ExperimentalModifiedFindings ?? []).map(
        (modified) => {
          const entry = entryOf(modified, entries);
          return `${entry?.kind} ${entry?.index} ${modified.Finding.VulnerabilityID} ${modified.Finding.PkgName}`;
        },
      );
      expect(attributed).toEqual(expected);
    },
  );
});

describe('the rule of findings without a fix (.trivy/no-fix.rego)', () => {
  it('never hides a listed finding that has a fixed version', () => {
    const result = apply(
      raw('postgres-0.4.json'),
      withEntries([entry('CVE-2025-68121', 'pkg:golang/stdlib')]),
    );
    expect(result.reported).toContain(GOSU);
    expect(result.gate).toBe(1);
  });

  it.each(['affected', 'under_investigation', 'will_not_fix', 'fix_deferred'])(
    'never hides a listed finding with the status %s that has a fixed version',
    (status) => {
      // Derived: the status of the gosu finding, which keeps its fixed versions.
      const report = derived.gosu((finding) => {
        finding.Status = status;
      });
      const result = apply(report, withEntries([entry('CVE-2025-68121', 'pkg:golang/stdlib')]));
      expect(result.hidden).toEqual([]);
      expect(result.reported).toContain(GOSU);
    },
  );

  it('keeps another CVE of a listed package reported', () => {
    // Derived: the libxml2 finding copied with another CVE ID.
    const report = derived.addLibxml2Copy((finding) => {
      finding.VulnerabilityID = 'CVE-2026-0001';
    });
    const result = apply(report, filesOf('postgres'));
    expect(result.hidden).toContain(LIBXML2);
    expect(result.reported).toEqual(['CVE-2026-0001 libxml2']);
  });

  it('fails closed when Trivy renames the fields it decides by', () => {
    // Derived: FixedVersion renamed on the gosu finding, which has a fix.
    const renamedFix = derived.gosu((finding) => {
      finding.FixVersion = finding.FixedVersion;
      delete finding.FixedVersion;
    });
    expect(
      apply(renamedFix, withEntries([entry('CVE-2025-68121', 'pkg:golang/stdlib')])).reported,
    ).toContain(GOSU);
    // Derived: Status renamed on the libxml2 finding.
    const renamedStatus = derived.libxml2((finding) => {
      finding.State = finding.Status;
      delete finding.Status;
    });
    expect(apply(renamedStatus, filesOf('postgres')).reported).toContain(LIBXML2);
  });

  it('keeps the same CVE in another package reported', () => {
    // Derived: the libxml2 finding copied to the package libxml2-utils.
    const report = derived.addLibxml2Copy((finding) => {
      finding.PkgName = 'libxml2-utils';
      finding.PkgIdentifier.PURL = finding.PkgIdentifier.PURL.replace(
        '/libxml2@',
        '/libxml2-utils@',
      );
    });
    const result = apply(report, filesOf('postgres'));
    expect(result.hidden).toContain(LIBXML2);
    expect(result.reported).toEqual(['CVE-2026-6653 libxml2-utils']);
  });

  it.each([
    ['affected', true],
    ['under_investigation', true],
    ['will_not_fix', true],
    ['fix_deferred', true],
    ['end_of_life', false],
    ['unknown', false],
  ])('hides a listed finding with the status %s and no fix: %s', (status, hidden) => {
    // Derived: the status of the libxml2 finding.
    const report = derived.libxml2((finding) => {
      finding.Status = status;
    });
    const result = apply(report, filesOf('postgres'));
    expect(result.hidden.includes(LIBXML2)).toBe(hidden);
    expect(result.reported.includes(LIBXML2)).toBe(!hidden);
  });

  it('compares the package without qualifiers or subpath, also without a version', () => {
    // Derived: the libxml2 finding with a package URL without a version, but with qualifiers and
    // a subpath.
    const report = derived.libxml2((finding) => {
      finding.PkgIdentifier.PURL = 'pkg:deb/debian/libxml2?arch=amd64&distro=debian-13.7#sub';
    });
    expect(apply(report, filesOf('postgres')).hidden).toContain(LIBXML2);
  });

  it('matches a package URL with a percent-encoded npm scope', () => {
    // Derived: the libxml2 finding as an npm package with a scope.
    const report = derived.libxml2((finding) => {
      finding.PkgName = '@scope/name';
      finding.PkgIdentifier.PURL = 'pkg:npm/%40scope/name@1.0.0';
    });
    const result = apply(report, withEntries([entry('CVE-2026-6653', 'pkg:npm/%40scope/name')]));
    expect(result.hidden).toEqual(['CVE-2026-6653 @scope/name']);
  });
});
