import { spawnSync } from 'node:child_process';
import { existsSync, globSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { parse as parseYaml } from 'yaml';
import {
  compareVersions,
  imageTags,
  isLatestRelease,
  nextCandidate,
  parseVersion,
  releaseMetadata,
  supportedSeries,
  versionedPackageFiles,
} from './release.js';
import { SLOTS } from './audit-exceptions.js';
import {
  SERVICES,
  ignoreProblems,
  main as writePolicy,
  noFixProblems,
  policy,
  utcDate,
} from './trivy-policy.js';

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const jobSteps = (path, job) => parseYaml(readFileSync(path, 'utf8')).jobs[job].steps;

describe('parseVersion', () => {
  it('reads a version with or without the v of its tag', () => {
    expect(parseVersion('v1.4.0')).toEqual({ major: 1, minor: 4, patch: 0, prerelease: undefined });
    expect(parseVersion('1.4.0-rc.2')).toEqual({
      major: 1,
      minor: 4,
      patch: 0,
      prerelease: 'rc.2',
    });
  });

  it('rejects other tags', () => {
    expect(parseVersion('v1.4')).toBeUndefined();
    expect(parseVersion('latest')).toBeUndefined();
  });
});

describe('compareVersions', () => {
  const sorted = (versions) =>
    versions
      .map(parseVersion)
      .sort(compareVersions)
      .map(
        (version) =>
          `${version.major}.${version.minor}.${version.patch}${version.prerelease ? `-${version.prerelease}` : ''}`,
      );

  it('orders release candidates before their release and numerically', () => {
    expect(sorted(['1.0.0', '1.0.0-rc.10', '0.9.1', '1.0.0-rc.2', '0.10.0'])).toEqual([
      '0.9.1',
      '0.10.0',
      '1.0.0-rc.2',
      '1.0.0-rc.10',
      '1.0.0',
    ]);
  });
});

describe('imageTags', () => {
  it('tags the first release with X.Y.Z, X.Y and X', () => {
    expect(imageTags('0.1.0', ['v0.1.0'])).toEqual(['0.1.0', '0.1', '0']);
  });

  it('moves X.Y and X to the newest release', () => {
    expect(imageTags('1.4.1', ['v1.3.0', 'v1.4.0', 'v1.4.1'])).toEqual(['1.4.1', '1.4', '1']);
  });

  it('keeps X on the newer MINOR release for a PATCH release of a maintenance branch', () => {
    expect(imageTags('1.4.2', ['v1.4.1', 'v1.5.0', 'v1.4.2'])).toEqual(['1.4.2', '1.4']);
  });

  it('gives a release candidate only its own tag', () => {
    expect(imageTags('1.5.0-rc.1', ['v1.4.0'])).toEqual(['1.5.0-rc.1']);
  });

  it('ignores release candidates and other tags when moving the tags', () => {
    expect(imageTags('1.5.0', ['v1.5.1-rc.1', 'nightly', 'v1.5.0'])).toEqual(['1.5.0', '1.5', '1']);
  });
});

describe('isLatestRelease', () => {
  it('marks the newest release as the latest', () => {
    expect(isLatestRelease('1.5.0', ['v1.4.2', 'v1.5.0'])).toBe(true);
  });

  it('never marks a release candidate or an older series as the latest', () => {
    expect(isLatestRelease('1.6.0-rc.1', ['v1.5.0'])).toBe(false);
    expect(isLatestRelease('1.4.3', ['v1.4.2', 'v1.5.0'])).toBe(false);
  });
});

describe('nextCandidate', () => {
  it('starts with rc.1', () => {
    expect(nextCandidate('1.5.0', ['v1.4.0', 'v1.4.1-rc.3'])).toBe('1.5.0-rc.1');
  });

  it('continues after the highest candidate of the version', () => {
    expect(nextCandidate('1.5.0', ['v1.5.0-rc.1', 'v1.5.0-rc.9', 'v1.5.0-rc.10'])).toBe(
      '1.5.0-rc.11',
    );
  });

  it('refuses a released version and a candidate as the base', () => {
    expect(() => nextCandidate('1.5.0', ['v1.5.0'])).toThrow('already released');
    expect(() => nextCandidate('1.5.0-rc.1', [])).toThrow('Not a release version');
  });
});

describe('releaseMetadata', () => {
  it('describes a release for the release workflow', () => {
    expect(releaseMetadata('v0.2.0', ['v0.1.0', 'v0.2.0'])).toEqual({
      version: '0.2.0',
      prerelease: false,
      latest: true,
      'image-tags': ['0.2.0', '0.2', '0'],
    });
  });

  it('describes a release candidate', () => {
    expect(releaseMetadata('v0.2.0-rc.1', ['v0.1.0', 'v0.2.0-rc.1'])).toEqual({
      version: '0.2.0-rc.1',
      prerelease: true,
      latest: false,
      'image-tags': ['0.2.0-rc.1'],
    });
  });

  it('rejects a tag that is not a version', () => {
    expect(() => releaseMetadata('nightly', [])).toThrow('Not a release tag');
  });
});

describe('supportedSeries', () => {
  const release = (tagName, publishedAt, flags = {}) => ({
    tagName,
    publishedAt: `${publishedAt}T12:00:00Z`,
    isDraft: false,
    isPrerelease: false,
    ...flags,
  });
  const now = new Date('2027-06-15T00:00:00Z');

  it('has nothing to scan before the first release', () => {
    expect(supportedSeries([], now)).toEqual({ current: '', previous: '' });
  });

  it('scans the series of the highest release, also when it is not the newest (§2.11)', () => {
    const releases = [
      release('v1.4.2', '2027-05-01'),
      release('v1.5.0', '2027-04-01'),
      release('v1.3.0', '2027-02-01'),
    ];
    expect(supportedSeries(releases, now)).toEqual({ current: '1.5', previous: '' });
  });

  it('ignores drafts, pre-releases and other tags', () => {
    const releases = [
      release('v0.3.0', '2027-06-01'),
      release('v0.4.0', '2027-06-10', { isDraft: true }),
      release('v0.4.0-rc.1', '2027-06-09', { isPrerelease: true }),
      release('nightly', '2027-06-11'),
    ];
    expect(supportedSeries(releases, now)).toEqual({ current: '0.3', previous: '' });
  });

  it('keeps the last release of the previous series for 6 months after a new MAJOR', () => {
    const releases = [
      release('v1.9.3', '2027-02-01'),
      release('v1.9.4', '2027-03-01'),
      release('v2.0.0', '2027-01-15'),
      release('v2.1.0', '2027-05-01'),
    ];
    expect(supportedSeries(releases, new Date('2027-07-15T11:59:59Z'))).toEqual({
      current: '2.1',
      previous: '1.9',
    });
    expect(supportedSeries(releases, new Date('2027-07-15T12:00:00Z'))).toEqual({
      current: '2.1',
      previous: '',
    });
  });
});

describe('release-please configuration', () => {
  const config = readJson('release-please-config.json');
  const maintenance = readJson('release-please-config.maintenance.json');

  it('follows the pre-1.0.0 rule: feat and breaking changes increase MINOR (§2.11)', () => {
    expect(config['bump-minor-pre-major']).toBe(true);
    expect(config['bump-patch-for-minor-pre-major']).toBeUndefined();
    expect(config['initial-version']).toBe('0.1.0');
  });

  it('prepares only PATCH releases on maintenance branches and is otherwise the same', () => {
    const { versioning, ...rest } = maintenance;
    expect(versioning).toBe('always-bump-patch');
    expect(rest).toEqual(config);
  });

  it('versions every package of the monorepo with the product (§2.11)', () => {
    const packageFiles = versionedPackageFiles();
    const workspacePackages = globSync('{apps,packages}/*/package.json').sort();
    expect([...packageFiles].sort()).toEqual(['package.json', ...workspacePackages].sort());
    for (const path of workspacePackages) {
      expect(readJson(path).version).toBe(readJson('.release-please-manifest.json')['.']);
    }
  });
});

describe('accepted findings of the image scans (.trivy/)', () => {
  const today = utcDate();

  it.each(SERVICES)('gives the image %s valid files (§2.10)', (service) => {
    const noFix = readJson(`.trivy/${service}/no-fix.json`);
    const ignore = parseYaml(readFileSync(`.trivy/${service}/ignore.yaml`, 'utf8'));
    expect(noFixProblems(noFix, today)).toEqual([]);
    expect(ignoreProblems(ignore, today)).toEqual([]);
  });

  it('has no file shared by every image', () => {
    expect(existsSync('.trivyignore.yaml')).toBe(false);
  });
});

describe('the policy of an image (scripts/trivy-policy.js)', () => {
  it('is the shared rule followed by the entries of the image', () => {
    const text = policy('postgres');
    expect(text.startsWith(readFileSync('.trivy/no-fix.rego', 'utf8'))).toBe(true);
    expect(text).toContain(
      `accepted := ${JSON.stringify(readJson('.trivy/postgres/no-fix.json'), null, 2)}`,
    );
    expect(() => policy('caddy')).toThrow('Unknown image "caddy"');
  });

  it('is written by the command line of the scans, which rejects other arguments', () => {
    const dir = mkdtempSync(join(tmpdir(), 'trivy-policy-'));
    try {
      const output = join(dir, 'no-fix.rego');
      const result = spawnSync(process.execPath, ['scripts/trivy-policy.js', 'server', output], {
        encoding: 'utf8',
      });
      expect(result.status, result.stderr).toBe(0);
      expect(readFileSync(output, 'utf8')).toBe(policy('server'));
      const err = vi.fn();
      for (const args of [[], ['server'], ['caddy', output], ['server', output, 'x']]) {
        expect(writePolicy(args, '.', err), String(args)).toBe(2);
      }
      expect(err).toHaveBeenCalledWith(
        'Usage: node scripts/trivy-policy.js <web|server|postgres|backup> <output.rego>\n',
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('noFixProblems', () => {
  const TODAY = '2026-12-04';
  const entry = (fields = {}) => ({
    id: 'CVE-2026-6653',
    purl: 'pkg:deb/debian/libxml2',
    reviewed: '2026-12-04',
    reason: 'No fixed version in Debian 13.',
    ...fields,
  });
  const problems = (fields) => noFixProblems([entry(fields)], TODAY);

  it('accepts a valid entry, a GHSA ID, an npm scope as %40 and an empty file', () => {
    expect(problems()).toEqual([]);
    expect(problems({ id: 'GHSA-ghv9-86vm-4v8m' })).toEqual([]);
    expect(problems({ purl: 'pkg:npm/%40nestjs/core' })).toEqual([]);
    expect(problems({ purl: 'pkg:golang/github.com/foo/bar' })).toEqual([]);
    expect(noFixProblems([], TODAY)).toEqual([]);
  });

  it('rejects a file that is not an array', () => {
    expect(noFixProblems({}, TODAY)).toEqual(['the file is not a JSON array']);
  });

  it('rejects an unknown key and a missing one', () => {
    expect(problems({ expired_at: '2026-12-31' })).toEqual([
      'entry 1 (CVE-2026-6653): unknown key "expired_at"',
    ]);
    expect(noFixProblems([{ id: 'CVE-2026-6653', purl: 'pkg:deb/debian/libxml2' }], TODAY)).toEqual(
      ['entry 1 (CVE-2026-6653): missing "reviewed"', 'entry 1 (CVE-2026-6653): missing "reason"'],
    );
  });

  it.each([
    'pkg:deb/debian/libxml2@2.9.14',
    'pkg:deb/debian/libxml2?arch=amd64',
    'pkg:deb/debian/libxml2#sub',
    'pkg:npm/@nestjs/core',
    'libxml2',
  ])('rejects the package URL %s', (purl) => {
    expect(problems({ purl })).toHaveLength(1);
  });

  it('rejects an ID that is not a CVE or GHSA, a bad or future review date and an empty reason', () => {
    expect(problems({ id: 'DLA-1234-1' })).toEqual([
      'entry 1 (DLA-1234-1): "id" is not a CVE or GHSA ID',
    ]);
    expect(problems({ reviewed: '2026-02-30' })).toEqual([
      'entry 1 (CVE-2026-6653): "reviewed" is not a date YYYY-MM-DD',
    ]);
    expect(problems({ reviewed: '2026-12-05' })).toEqual([
      'entry 1 (CVE-2026-6653): "reviewed" is in the future',
    ]);
    expect(problems({ reason: ' ' })).toEqual(['entry 1 (CVE-2026-6653): "reason" is empty']);
  });
});

describe('ignoreProblems', () => {
  const TODAY = '2026-12-04';
  /** Without the keys set to `undefined`, as a YAML entry that leaves them out. */
  const withoutUndefined = (entry) =>
    Object.fromEntries(Object.entries(entry).filter(([, value]) => value !== undefined));
  const falsePositive = (fields = {}) => ({
    id: 'CVE-2025-68121',
    paths: ['usr/local/bin/gosu'],
    statement: 'gosu does not use crypto/tls.',
    reviewed: '2026-12-04',
    ends: 'the release without gosu (#646)',
    ...fields,
  });
  const extension = (fields = {}) => ({
    id: 'CVE-2026-1234',
    purls: ['pkg:npm/foo@1.0.0'],
    statement:
      'Fixed in 1.0.1 (https://github.com/advisories/GHSA-xxxx); the base image is rebuilt.',
    reviewed: '2026-12-04',
    fix_available: '2026-12-02',
    expired_at: '2026-12-09',
    ...fields,
  });
  const problems = (entry) => ignoreProblems({ vulnerabilities: [withoutUndefined(entry)] }, TODAY);

  it('accepts a false positive, an extension and an empty file', () => {
    expect(problems(falsePositive())).toEqual([]);
    expect(
      problems(falsePositive({ paths: undefined, purls: ['pkg:npm/cross-spawn@7.0.6'] })),
    ).toEqual([]);
    expect(problems(extension())).toEqual([]);
    expect(ignoreProblems({ vulnerabilities: [] }, TODAY)).toEqual([]);
  });

  it('accepts an extension that expired: Trivy reports the finding again', () => {
    expect(problems(extension({ fix_available: '2026-11-01', expired_at: '2026-11-08' }))).toEqual(
      [],
    );
  });

  it('accepts an entry with both paths and purls', () => {
    expect(problems(falsePositive({ purls: ['pkg:golang/stdlib@v1.24.6'] }))).toEqual([]);
  });

  it('rejects a file without the list "vulnerabilities" and an unknown top-level key', () => {
    expect(ignoreProblems(null, TODAY)).toEqual([
      'the file is not a YAML mapping with the key "vulnerabilities"',
    ]);
    expect(ignoreProblems({ vulnerabilites: [] }, TODAY)).toEqual([
      'unknown key "vulnerabilites" (only "vulnerabilities" is used)',
      '"vulnerabilities" is not a list (an image without entries has [])',
    ]);
  });

  it('rejects two entries with the same id and statement, which the audit cannot tell apart', () => {
    const copy = falsePositive({ paths: ['usr/bin/other'] });
    expect(ignoreProblems({ vulnerabilities: [falsePositive(), copy] }, TODAY)).toEqual([
      'entry 2 (CVE-2025-68121): the same "id" and "statement" as entry 1: the daily audit could not tell them apart',
    ]);
    expect(
      ignoreProblems(
        { vulnerabilities: [falsePositive(), { ...copy, statement: 'Another reason.' }] },
        TODAY,
      ),
    ).toEqual([]);
  });

  it('rejects an entry without paths and purls', () => {
    expect(problems(falsePositive({ paths: undefined }))).toEqual([
      'entry 1 (CVE-2025-68121): neither "paths" nor "purls": the entry would match the CVE in every package',
    ]);
  });

  it('rejects a purls entry without a version', () => {
    expect(problems(falsePositive({ paths: undefined, purls: ['pkg:npm/cross-spawn'] }))).toEqual([
      'entry 1 (CVE-2025-68121): "purls" entry pkg:npm/cross-spawn has no version: it would match every version',
    ]);
  });

  it('rejects a false positive without ends, and an unknown key such as a misspelled expiry', () => {
    expect(problems(falsePositive({ ends: undefined }))).toEqual([
      'entry 1 (CVE-2025-68121): missing "ends"',
    ]);
    expect(problems(falsePositive({ expird_at: '2026-12-31' }))).toEqual([
      'entry 1 (CVE-2025-68121): unknown key "expird_at"',
    ]);
  });

  it('rejects fix_available without expired_at, and expired_at without fix_available', () => {
    expect(problems(extension({ expired_at: undefined }))).toEqual([
      'entry 1 (CVE-2026-1234): missing "expired_at"',
    ]);
    expect(problems(extension({ fix_available: undefined }))).toEqual([
      'entry 1 (CVE-2026-1234): missing "fix_available"',
    ]);
  });

  it('rejects an extension of more than 7 days, or that ends before the fix', () => {
    expect(problems(extension({ expired_at: '2026-12-10' }))).toEqual([
      'entry 1 (CVE-2026-1234): "expired_at" is more than 7 days after "fix_available" (the deadline of §2.10)',
    ]);
    expect(problems(extension({ expired_at: '2026-12-02' }))).toEqual([
      'entry 1 (CVE-2026-1234): "expired_at" is not after "fix_available"',
    ]);
  });

  it('rejects a fix in the future, and an extension whose statement has no URL of its source', () => {
    expect(problems(extension({ fix_available: '2026-12-05', expired_at: '2026-12-09' }))).toEqual([
      'entry 1 (CVE-2026-1234): "fix_available" is in the future',
    ]);
    expect(problems(extension({ statement: 'Fixed in 1.0.1.' }))).toEqual([
      'entry 1 (CVE-2026-1234): "statement" has no URL of the source of "fix_available"',
    ]);
  });

  it('rejects an extension with ends, and a false positive with an unknown kind of key', () => {
    expect(problems(extension({ ends: 'never' }))).toEqual([
      'entry 1 (CVE-2026-1234): unknown key "ends"',
    ]);
  });

  it('rejects bad dates, IDs and empty texts', () => {
    expect(problems(falsePositive({ reviewed: '2026-12-05' }))).toEqual([
      'entry 1 (CVE-2025-68121): "reviewed" is in the future',
    ]);
    expect(problems(extension({ expired_at: '2026-13-01' }))).toEqual([
      'entry 1 (CVE-2026-1234): "expired_at" is not a date YYYY-MM-DD',
    ]);
    expect(problems(falsePositive({ id: 'gosu' }))).toEqual([
      'entry 1 (gosu): "id" is not a CVE or GHSA ID',
    ]);
    expect(problems(falsePositive({ statement: '' }))).toEqual([
      'entry 1 (CVE-2025-68121): "statement" is empty',
    ]);
    expect(problems(falsePositive({ paths: [] }))).toEqual([
      'entry 1 (CVE-2025-68121): "paths" is not a list of paths',
    ]);
  });
});

describe('database image (docker/postgres/Dockerfile)', () => {
  const finalStage = readFileSync('docker/postgres/Dockerfile', 'utf8')
    .split(/^FROM /m)
    .at(-1);

  it('removes gosu and starts as the user postgres, which never calls it (#643)', () => {
    expect(finalStage).toMatch(/^RUN rm \/usr\/local\/bin\/gosu$/m);
    // The last USER instruction decides who the container starts as.
    expect(finalStage.match(/^USER .+$/gm)?.at(-1)).toBe('USER postgres');
  });
});

describe('daily image scan (.github/workflows/image-scan.yml)', () => {
  const workflow = readFileSync('.github/workflows/image-scan.yml', 'utf8');

  it('has no access to secrets and only reads, apart from uploading its results and its tracking issue (§2.10)', () => {
    expect(workflow).not.toMatch(/\bsecrets\./);
    expect(workflow).not.toMatch(/^\s*environment:/m);
    expect(workflow).toMatch(/^permissions: \{\}$/m);
    const permissions = [...workflow.matchAll(/^\s+([a-z-]+): (read|write)$/gm)].map(
      ([, scope, access]) => `${scope}: ${access}`,
    );
    expect(new Set(permissions)).toEqual(
      new Set([
        'contents: read',
        'packages: read',
        'security-events: write',
        'actions: read',
        'issues: write',
      ]),
    );
  });

  it('writes the tracking issue only from a job that runs no repository code (#568)', () => {
    const jobs = workflow.split(/^ {2}(?=[a-z-]+:$)/m);
    const writers = jobs.filter((job) => /^\s+issues: write$/m.test(job));
    expect(writers.map((job) => job.split(':')[0])).toEqual(['report']);
    expect(writers[0]).not.toMatch(/actions\/checkout|actions\/setup-node|pnpm|node /);
  });

  it('converts the results for code scanning from the JSON of the scan', () => {
    const steps = jobSteps('.github/workflows/image-scan.yml', 'scan');
    expect(steps.some((step) => step.with?.['limit-severities-for-sarif'])).toBe(false);
    expect(steps.map((step) => step.run ?? '').join('\n')).toMatch(
      /trivy convert --ignorefile '' --format sarif --output "\$SARIF" "\$REPORT"/,
    );
  });

  it('scans the services and slots that the audit of the accepted findings knows', () => {
    const { matrix } = parseYaml(workflow).jobs.scan.strategy;
    expect(matrix.service).toEqual(SERVICES);
    expect(matrix.slot).toEqual(SLOTS);
  });

  it('uploads only the suppressed findings, or the marker of a slot without an image, as the last step', () => {
    const { env, steps } = parseYaml(workflow).jobs.scan;
    expect(env.AUDIT).toBe('audit-${{ matrix.service }}-${{ matrix.slot }}.json');
    const extract = steps.at(-2);
    const upload = steps.at(-1);
    expect(extract.run).toBe(
      'node scripts/audit-exceptions.js extract "$SERVICE" "$SLOT" "$IMAGE" "$REPORT" "$AUDIT"',
    );
    expect(extract.env).toEqual({
      SERVICE: '${{ matrix.service }}',
      SLOT: '${{ matrix.slot }}',
      IMAGE: '${{ steps.image.outputs.ref }}',
    });
    // Public repository: the whole report would publish the findings that are not accepted.
    expect(upload.uses).toMatch(/^actions\/upload-artifact@[0-9a-f]{40}$/);
    expect(upload.with).toEqual({
      name: 'audit-${{ matrix.service }}-${{ matrix.slot }}',
      path: '${{ env.AUDIT }}',
      'if-no-files-found': 'error',
      'retention-days': 1,
    });
    // Only a scan job that succeeded leaves an artifact: a missing one is an incomplete image.
    for (const step of [extract, upload]) {
      expect(step.if).toBeUndefined();
      expect(step['continue-on-error']).toBeUndefined();
    }
  });

  it('audits the accepted findings once, after every scan, with read access only', () => {
    const job = parseYaml(workflow).jobs['audit-exceptions'];
    expect(job.needs).toBe('scan');
    expect(job.if).toBe('${{ !cancelled() }}');
    expect(job.permissions).toEqual({ contents: 'read' });
    const [checkout, setup, download, run, upload] = job.steps;
    expect(job.steps).toHaveLength(5);
    expect(checkout.uses).toMatch(/^actions\/checkout@[0-9a-f]{40}$/);
    expect(checkout.with).toEqual({ 'persist-credentials': false });
    expect(setup.uses).toBe('./.github/actions/setup');
    expect(download.uses).toMatch(/^actions\/download-artifact@[0-9a-f]{40}$/);
    // The artifacts of the scan jobs (`audit-<service>-<slot>`), not the result of this job.
    expect(download.with).toEqual({
      pattern: 'audit-*-*',
      path: '${{ runner.temp }}/audit',
      'merge-multiple': true,
    });
    expect(run.run).toBe(
      'node scripts/audit-exceptions.js audit "$RUNNER_TEMP/audit" audit-result.json',
    );
    expect(run.if).toBeUndefined();
    // The result of a failed audit (KEV) is uploaded too, for the job `report`.
    expect(upload.if).toBe('${{ always() }}');
    expect(upload.uses).toMatch(/^actions\/upload-artifact@[0-9a-f]{40}$/);
    // A re-run of the failed jobs replaces the result of the first attempt instead of adding one.
    expect(upload.with).toEqual({
      name: 'audit-result',
      path: 'audit-result.json',
      overwrite: true,
      'if-no-files-found': 'warn',
      'retention-days': 1,
    });
  });
});

describe('scan steps of the release and of the daily image scan', () => {
  it.each([
    ['.github/workflows/release.yml', 'images'],
    ['.github/workflows/image-scan.yml', 'scan'],
  ])(
    '%s applies the accepted findings of the image and keeps the suppressed ones (§2.10)',
    (path, job) => {
      const steps = jobSteps(path, job);
      const scans = steps.filter((step) => step.uses?.startsWith('aquasecurity/trivy-action@'));
      expect(scans).toHaveLength(1);
      const [scan] = scans;
      expect(scan.env).toEqual({ TRIVY_SHOW_SUPPRESSED: 'true' });
      expect(scan.with).toMatchObject({
        severity: 'CRITICAL',
        format: 'json',
        trivyignores: '.trivy/${{ matrix.service }}/ignore.yaml',
        'ignore-policy': '${{ runner.temp }}/no-fix.rego',
      });
      const writer = steps.indexOf(
        steps.find((step) => step.run?.includes('scripts/trivy-policy.js')),
      );
      expect(writer).toBeGreaterThanOrEqual(0);
      expect(steps[writer].run).toBe(
        'node scripts/trivy-policy.js "$SERVICE" "$RUNNER_TEMP/no-fix.rego"',
      );
      expect(writer).toBeLessThan(steps.indexOf(scan));
    },
  );

  it('blocks the release on a critical finding and on an accepted finding in KEV', () => {
    const steps = jobSteps('.github/workflows/release.yml', 'images');
    const scan = steps.findIndex((step) => step.uses?.startsWith('aquasecurity/trivy-action@'));
    const gate = steps.findIndex((step) => step.run?.startsWith('trivy convert'));
    const kev = steps.findIndex((step) => step.run?.startsWith('node scripts/kev.js'));
    expect(steps[gate].run).toBe(
      `trivy convert --ignorefile '' --exit-code 1 --format table "trivy-$SERVICE.json"`,
    );
    expect(steps[kev].run).toBe('node scripts/kev.js "$SERVICE:trivy-$SERVICE.json"');
    expect(scan).toBeLessThan(gate);
    expect(gate).toBeLessThan(kev);
    // Required steps: nothing lets the release continue past a failure of either.
    for (const step of [steps[gate], steps[kev]]) {
      expect(step['continue-on-error']).toBeUndefined();
      expect(step.if).toBeUndefined();
    }
  });
});
