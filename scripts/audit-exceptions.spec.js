import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { auditInput, main } from './audit-exceptions.js';

// The shape of a Trivy 0.76.0 JSON report written with TRIVY_SHOW_SUPPRESSED: a result with a
// finding that is not accepted beside a suppressed one, and a result with nothing suppressed. The
// real output of Trivy is checked in trivy-policy.spec.js.
const SUPPRESSED = {
  Type: 'vulnerability',
  Status: 'ignored',
  Statement: 'Filtered by Rego',
  Source: '/home/runner/work/_temp/no-fix.rego',
  Finding: { VulnerabilityID: 'CVE-2026-6653', PkgName: 'libxml2' },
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

describe('main', () => {
  const run = (...args) => {
    const errors = [];
    const code = main(args, { err: (text) => errors.push(text) });
    return { code, errors: errors.join('') };
  };
  const report = join(work, 'report.json');
  writeFileSync(report, JSON.stringify(REPORT));

  it('writes the input of the audit of a scan', () => {
    const out = join(work, 'audit-postgres-main.json');
    expect(run('extract', 'postgres', 'main', SCAN.image, report, out)).toEqual({
      code: 0,
      errors: '',
    });
    expect(JSON.parse(readFileSync(out, 'utf8'))).toEqual(auditInput(SCAN, REPORT));
  });

  it('writes the marker of a slot without an image without reading a report', () => {
    const out = join(work, 'audit-web-previous.json');
    expect(run('extract', 'web', 'previous', '', join(work, 'missing.json'), out).code).toBe(0);
    expect(JSON.parse(readFileSync(out, 'utf8'))).toEqual({
      service: 'web',
      slot: 'previous',
      image: null,
    });
  });

  it('fails, writing nothing, when the report of an image cannot be read', () => {
    const out = join(work, 'audit-server-current.json');
    const { code, errors } = run(
      'extract',
      'server',
      'current',
      'ghcr.io/trybun/server:0.4',
      join(work, 'missing.json'),
      out,
    );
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
  ])('prints the usage for the arguments %j', (args) => {
    const { code, errors } = run(...args);
    expect(code).toBe(2);
    expect(errors).toMatch(/^Usage: node scripts\/audit-exceptions\.js extract/);
  });
});
