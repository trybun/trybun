// The job `report` of the daily image scan (.github/workflows/image-scan.yml) keeps the tracking
// issue "Image scan on main" (§2.10, #644). It runs no repository code (#568), so this test runs
// the very script of its step with bash, as GitHub does, with `jq` and a fake `gh` on PATH that
// records its calls and answers from fixtures.
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';

const { jobs } = parseYaml(readFileSync('.github/workflows/image-scan.yml', 'utf8'));
const STEP = jobs.report.steps.find(
  (step) => step.name === 'Open, update or close the tracking issue',
);
const RUN_URL = 'https://github.com/trybun/trybun/actions/runs/7';
const EMPTY = { kev: [], overdue: [], stale: [] };
const STALE = {
  ...EMPTY,
  stale: [
    '- `.trivy/server/ignore.yaml`: CVE-2026-137199: it hid nothing in any slot of the image.',
  ],
};
const OVERDUE = {
  ...EMPTY,
  overdue: [
    '- `.trivy/postgres/no-fix.json`: CVE-2026-6653, reviewed 2026-11-01, review due 2026-12-01.',
  ],
};
const marker = (sections) =>
  `<!-- image-scan-sections: ${Buffer.from(JSON.stringify(sections)).toString('base64')} -->`;
const issueWith = (fields) => ({
  number: 700,
  title: 'Image scan on main',
  state: 'OPEN',
  body: `Text.\n\n${marker(EMPTY)}`,
  ...fields,
});

const work = mkdtempSync(join(tmpdir(), 'image-scan-report-'));
afterAll(() => rmSync(work, { recursive: true, force: true }));

// Answers `api` with the jobs of the run and `issue list` with the issues; records every call.
const FAKE_GH = `#!/usr/bin/env node
const { appendFileSync, readFileSync } = require('node:fs');
const args = process.argv.slice(2);
appendFileSync(process.env.FAKE_LOG, JSON.stringify(args) + '\\n');
if (args[0] === 'api') process.stdout.write(readFileSync(process.env.FAKE_JOBS, 'utf8'));
if (args[0] === 'issue' && args[1] === 'list') process.stdout.write(readFileSync(process.env.FAKE_ISSUES, 'utf8'));
`;

let runs = 0;

/**
 * Runs the step.
 * @param {object} options
 * @param {boolean} [options.passed] all of series, scan and audit-exceptions succeeded
 * @param {boolean} [options.onMain]
 * @param {any} [options.result] the result file of the audit: an object, a string, or none
 * @param {any[]} [options.issues] the issues with the label image-scan
 * @param {string[]} [options.failedJobs]
 * @returns {{ status: number, stderr: string, calls: string[][], summary: string }}
 */
function report({ passed = true, onMain = true, result, issues = [], failedJobs = [] } = {}) {
  const dir = join(work, String((runs += 1)));
  mkdirSync(join(dir, 'bin'), { recursive: true });
  writeFileSync(join(dir, 'bin/gh'), FAKE_GH);
  chmodSync(join(dir, 'bin/gh'), 0o755);
  writeFileSync(join(dir, 'script.sh'), STEP.run);
  const jobsJson = {
    jobs: failedJobs.map((name) => ({ name, conclusion: 'failure' })),
  };
  writeFileSync(join(dir, 'jobs.json'), JSON.stringify(jobsJson));
  writeFileSync(join(dir, 'issues.json'), JSON.stringify(issues));
  writeFileSync(join(dir, 'log'), '');
  writeFileSync(join(dir, 'summary.md'), '');
  const resultPath = join(dir, 'result/audit-result.json');
  if (result !== undefined) {
    mkdirSync(join(dir, 'result'));
    writeFileSync(resultPath, typeof result === 'string' ? result : JSON.stringify(result));
  }
  const run = spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', 'script.sh'], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      PATH: `${join(dir, 'bin')}:${process.env.PATH}`,
      FAKE_LOG: join(dir, 'log'),
      FAKE_JOBS: join(dir, 'jobs.json'),
      FAKE_ISSUES: join(dir, 'issues.json'),
      GITHUB_REPOSITORY: 'trybun/trybun',
      GITHUB_STEP_SUMMARY: join(dir, 'summary.md'),
      GH_TOKEN: 'token',
      PASSED: String(passed),
      ON_MAIN: String(onMain),
      RUN_URL,
      RUN_ID: '7',
      RESULT: resultPath,
    },
  });
  const calls = readFileSync(join(dir, 'log'), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .filter((args) => !(args[0] === 'api' || (args[0] === 'issue' && args[1] === 'list')));
  return {
    status: run.status,
    stderr: run.stderr,
    calls,
    summary: readFileSync(join(dir, 'summary.md'), 'utf8'),
  };
}

const flag = (call, name) => call[call.indexOf(name) + 1];
/** The sections in the hidden comment of a body. */
const sectionsOf = (body) =>
  JSON.parse(
    Buffer.from(
      /<!-- image-scan-sections: ([A-Za-z0-9+/=]*) -->/.exec(body)[1],
      'base64',
    ).toString(),
  );

describe('the step that keeps the tracking issue', () => {
  it('uses the result of the audit and fails the run on any failed job', () => {
    expect(jobs.report.needs).toEqual(['series', 'scan', 'audit-exceptions']);
    expect(STEP.env.PASSED).toBe(
      "${{ needs.series.result == 'success' && needs.scan.result == 'success' && needs.audit-exceptions.result == 'success' }}",
    );
    const [download] = jobs.report.steps;
    expect(download.uses).toMatch(/^actions\/download-artifact@[0-9a-f]{40}$/);
    expect(download.with).toEqual({
      pattern: 'audit-result',
      path: '${{ runner.temp }}/result',
      'merge-multiple': true,
    });
    expect(STEP.env.RESULT).toBe('${{ runner.temp }}/result/audit-result.json');
  });

  it('does nothing when the run passes with every section empty and no issue is open', () => {
    const result = report({ result: { sections: EMPTY } });
    expect(result).toMatchObject({ status: 0, calls: [] });
    expect(result.summary).toMatch(/The scan passed[\s\S]*No accepted finding needs attention\./);
    expect(
      report({ result: { sections: EMPTY }, issues: [issueWith({ state: 'CLOSED' })] }).calls,
    ).toEqual([]);
  });

  it('opens the issue for a passing run with a stale entry, and keeps the sections in the body', () => {
    const { status, calls } = report({ result: { sections: STALE } });
    expect(status).toBe(0);
    expect(calls).toHaveLength(1);
    const [create] = calls;
    expect(create.slice(0, 2)).toEqual(['issue', 'create']);
    expect(flag(create, '--title')).toBe('Image scan on main');
    expect(flag(create, '--label')).toBe('image-scan');
    const body = flag(create, '--body');
    expect(body).toContain(
      `The scan passed in [this run](${RUN_URL}).\n\n### Stale entries\n\n${STALE.stale[0]}`,
    );
    expect(body).not.toContain('### KEV check');
    expect(sectionsOf(body)).toEqual(STALE);
  });

  it('comments and updates the body when a section changes, and stays quiet when none does', () => {
    const issues = [issueWith({ body: `Text.\n\n${marker(STALE)}` })];
    const changed = report({ result: { sections: OVERDUE }, issues }).calls;
    expect(changed.map((call) => call.slice(0, 2).join(' '))).toEqual([
      'issue edit',
      'issue comment',
    ]);
    expect(sectionsOf(flag(changed[0], '--body'))).toEqual(OVERDUE);
    expect(flag(changed[1], '--body')).toContain(`### Overdue reviews\n\n${OVERDUE.overdue[0]}`);
    expect(report({ result: { sections: STALE }, issues }).calls).toEqual([]);
  });

  it('closes the issue when the run passes with every section empty', () => {
    const issues = [issueWith({ body: `Text.\n\n${marker(STALE)}` })];
    const { calls } = report({ result: { sections: EMPTY }, issues });
    expect(calls.map((call) => call.slice(0, 2).join(' '))).toEqual(['issue edit', 'issue close']);
    expect(sectionsOf(flag(calls[0], '--body'))).toEqual(EMPTY);
    expect(flag(calls[1], '--comment')).toMatch(/passed again in \[this run\]/);
  });

  it('opens the issue for a failed run with the failed jobs in the body', () => {
    const { status, calls } = report({
      passed: false,
      result: { sections: EMPTY },
      failedJobs: ['Scan web (main)'],
    });
    expect(status).toBe(0);
    expect(calls).toHaveLength(1);
    expect(calls[0].slice(0, 2)).toEqual(['issue', 'create']);
    expect(flag(calls[0], '--body')).toContain(
      `The scan failed in [this run](${RUN_URL}):\n\n- Scan web (main) (failure)\n\nNo accepted finding needs attention.`,
    );
  });

  it('comments on every failed run, with the failed jobs', () => {
    const { calls } = report({
      passed: false,
      result: { sections: EMPTY },
      issues: [issueWith({})],
      failedJobs: ['Scan web (main)'],
    });
    expect(calls).toHaveLength(1);
    expect(calls[0].slice(0, 3)).toEqual(['issue', 'comment', '700']);
    expect(flag(calls[0], '--body')).toBe(
      `The scan failed in [this run](${RUN_URL}):\n\n- Scan web (main) (failure)`,
    );
  });

  it('reopens a closed issue with the sections that need attention', () => {
    const { calls } = report({
      result: { sections: STALE },
      issues: [issueWith({ state: 'CLOSED' })],
    });
    expect(calls.map((call) => call.slice(0, 2).join(' '))).toEqual([
      'issue edit',
      'issue reopen',
      'issue comment',
    ]);
    expect(flag(calls[2], '--body')).toBe(
      `The accepted findings that need attention:\n\n### Stale entries\n\n${STALE.stale[0]}`,
    );
  });

  it('reopens an issue closed by hand while its sections still have entries, with a comment', () => {
    const { calls } = report({
      result: { sections: STALE },
      issues: [issueWith({ state: 'CLOSED', body: `Text.\n\n${marker(STALE)}` })],
    });
    expect(calls.map((call) => call.slice(0, 2).join(' '))).toEqual([
      'issue reopen',
      'issue comment',
    ]);
    expect(flag(calls[1], '--body')).toContain(STALE.stale[0]);
  });

  it('shows the KEV outcome of a failed audit (R2)', () => {
    const kev = {
      ...EMPTY,
      kev: [
        '- CVE-2026-87887 (image server) is known to be exploited: remove its entry from `.trivy/server/ignore.yaml` and fix the finding.',
      ],
    };
    const { calls } = report({
      passed: false,
      result: { passed: false, sections: kev },
      failedJobs: ['Audit the accepted findings'],
    });
    expect(calls).toHaveLength(1);
    expect(flag(calls[0], '--body')).toContain(`### KEV check\n\n${kev.kev[0]}`);
    const issues = [issueWith({})];
    const update = report({
      passed: false,
      result: { sections: kev },
      issues,
      failedJobs: ['Audit the accepted findings'],
    });
    expect(flag(update.calls.at(-1), '--body')).toBe(
      `The scan failed in [this run](${RUN_URL}):\n\n- Audit the accepted findings (failure)\n\nThe accepted findings that need attention:\n\n### KEV check\n\n${kev.kev[0]}`,
    );
  });

  it.each([
    ['missing', undefined],
    ['not JSON', '{'],
    ['without sections', { passed: true }],
    ['with a section that is not a list of lines', { sections: { ...EMPTY, stale: [1] } }],
  ])('keeps the previous sections when the result is %s', (_, result) => {
    const issues = [issueWith({ body: `Text.\n\n${marker(STALE)}` })];
    const { status, calls, summary } = report({
      passed: false,
      result,
      issues,
      failedJobs: ['Audit the accepted findings'],
    });
    expect(status).toBe(0);
    expect(summary).toMatch(/the sections of the previous run are kept/);
    // Unchanged sections: the failure is commented, the body is not rewritten.
    expect(calls.map((call) => call.slice(0, 2).join(' '))).toEqual(['issue comment']);
  });

  it('takes over the issue of the old title "Image scan fails"', () => {
    const { calls } = report({
      passed: false,
      result: { sections: EMPTY },
      issues: [issueWith({ number: 610, title: 'Image scan fails', body: 'Old text.' })],
      failedJobs: ['Scan web (main)'],
    });
    expect(calls.map((call) => call.slice(0, 3).join(' '))).toEqual([
      'issue edit 610',
      'issue comment 610',
    ]);
    expect(flag(calls[0], '--title')).toBe('Image scan on main');
  });

  it('takes the newest issue of either title, and ignores others of the label', () => {
    const { calls } = report({
      passed: false,
      result: { sections: EMPTY },
      issues: [
        issueWith({ number: 610, title: 'Image scan fails', state: 'CLOSED' }),
        issueWith({ number: 701 }),
        issueWith({ number: 702, title: 'Image scan: CVE-2026-1 in server' }),
      ],
      failedJobs: ['Scan web (main)'],
    });
    expect(calls.map((call) => call.slice(0, 3).join(' '))).toEqual(['issue comment 701']);
  });

  it('only writes the summary on another branch', () => {
    const { calls, summary } = report({
      onMain: false,
      passed: false,
      result: { sections: STALE },
      failedJobs: ['Scan web (main)'],
    });
    expect(calls).toEqual([]);
    expect(summary).toMatch(/The scan failed[\s\S]*### Stale entries[\s\S]*dry run/);
  });
});
