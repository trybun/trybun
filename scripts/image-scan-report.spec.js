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
import { SLOTS, audit } from './audit-exceptions.js';
import { SERVICES } from './trivy-policy.js';

const { jobs } = parseYaml(readFileSync('.github/workflows/image-scan.yml', 'utf8'));
const STEP = jobs.report.steps.find(
  (step) => step.name === 'Open, update or close the tracking issue',
);
// Run IDs of real length, and of different lengths, so that the link to the run is compared as
// a whole.
const RUN_URL = 'https://github.com/trybun/trybun/actions/runs/47515558947';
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
const KEPT =
  'The result of the audit of the accepted findings is missing or not valid; the sections of the last run with a valid result are kept.';
// The note when the kept sections have no entry: they show nothing.
const KEPT_EMPTY = `${KEPT} That run reported no accepted finding that needs attention.`;
// The note when no earlier run left valid sections in the body: nothing is kept.
const UNKNOWN =
  'The result of the audit of the accepted findings is missing or not valid, so the state of the accepted findings is not known.';
const REPORT_FAILED = `The scan failed in [this run](${RUN_URL}):\n\n- Report the scan (the result of the audit is missing or not valid)`;
const marker = (sections) =>
  `<!-- image-scan-sections: ${Buffer.from(JSON.stringify(sections)).toString('base64')} -->`;
const OLD_RUN_URL = 'https://github.com/trybun/trybun/actions/runs/9999999999';
const INTRO =
  'The daily image scan (`.github/workflows/image-scan.yml`) of `main` needs attention: a job failed, or an accepted finding of `.trivy/` is in KEV, overdue for its review or stale (§2.10, `.trivy/README.md`). This issue is opened and updated by the workflow, and closed by its first run that passes with nothing to report.';
/**
 * A body as the step writes it, by an earlier run: its outcome, the note of kept sections, the
 * sections, and their hidden comment.
 * @param {typeof EMPTY} sections
 * @param {{ failedJobs?: string[], kept?: boolean, runUrl?: string }} [run] no failedJobs: passed
 */
const bodyOf = (sections, { failedJobs, kept = false, runUrl = OLD_RUN_URL } = {}) => {
  const outcome = failedJobs
    ? `The scan failed in [this run](${runUrl}):\n\n${failedJobs.map((job) => `- ${job}`).join('\n')}`
    : `The scan passed in [this run](${runUrl}).`;
  const rendered = [
    ['KEV check', sections.kev],
    ['Overdue reviews', sections.overdue],
    ['Stale entries', sections.stale],
  ]
    .filter(([, lines]) => lines.length > 0)
    .map(([heading, lines]) => `### ${heading}\n\n${lines.join('\n')}`)
    .join('\n\n');
  const shown = rendered || (kept ? '' : 'No accepted finding needs attention.');
  const status = kept ? `${outcome}\n\n${rendered ? KEPT : KEPT_EMPTY}` : outcome;
  return `${INTRO}\n\n${status}${shown ? `\n\n${shown}` : ''}\n\n${marker(sections)}`;
};
const FAILED_SCAN = { failedJobs: ['Scan web (main) (failure)'] };
// An open issue with empty sections: written by a run in which a scan job failed.
const issueWith = (fields) => ({
  number: 700,
  title: 'Image scan on main',
  state: 'OPEN',
  body: bodyOf(EMPTY, FAILED_SCAN),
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
 * @param {boolean} [options.audited] the job audit-exceptions succeeded
 * @param {any} [options.result] the result file of the audit: an object, a string, or none
 * @param {any[]} [options.issues] the issues with the label image-scan
 * @param {string[]} [options.failedJobs]
 * @returns {{ status: number, stdout: string, stderr: string, calls: string[][], summary: string }}
 */
function report({
  passed = true,
  onMain = true,
  audited = true,
  result,
  issues = [],
  failedJobs = [],
} = {}) {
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
      AUDITED: String(audited),
      RUN_URL,
      RUN_ID: '47515558947',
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
    stdout: run.stdout,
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
    // Closed by this workflow: its body is already that of a passing run.
    expect(
      report({
        result: { sections: EMPTY },
        issues: [issueWith({ state: 'CLOSED', body: bodyOf(EMPTY) })],
      }).calls,
    ).toEqual([]);
  });

  it('takes over a closed issue of the old title on a passing run, without reopening or commenting', () => {
    const closed = { number: 610, title: 'Image scan fails', state: 'CLOSED' };
    const passed = report({
      result: { sections: EMPTY },
      issues: [issueWith({ ...closed, body: 'Old text.' })],
    });
    expect(passed.calls.map((call) => call.slice(0, 3).join(' '))).toEqual(['issue edit 610']);
    expect(flag(passed.calls[0], '--title')).toBe('Image scan on main');
    const body = flag(passed.calls[0], '--body');
    expect(body).toBe(bodyOf(EMPTY, { runUrl: RUN_URL }));
    // Renamed and brought up to date: the next passing run makes no call.
    expect(
      report({
        result: { sections: EMPTY },
        issues: [issueWith({ ...closed, title: 'Image scan on main', body })],
      }).calls,
    ).toEqual([]);
  });

  it('updates the body of an issue closed by hand, without reopening or commenting', () => {
    const issues = [issueWith({ state: 'CLOSED', body: bodyOf(STALE, FAILED_SCAN) })];
    const passed = report({ result: { sections: EMPTY }, issues });
    expect(passed.status).toBe(0);
    expect(passed.calls.map((call) => call.slice(0, 2).join(' '))).toEqual(['issue edit']);
    expect(flag(passed.calls[0], '--title')).toBe('Image scan on main');
    const body = flag(passed.calls[0], '--body');
    expect(body).toBe(bodyOf(EMPTY, { runUrl: RUN_URL }));
    // A later failed audit keeps the sections of that run, not the stale entry from before.
    const failed = report({
      passed: false,
      audited: false,
      issues: [issueWith({ state: 'CLOSED', body })],
      failedJobs: ['Audit the accepted findings'],
    });
    expect(failed.calls.map((call) => call.slice(0, 2).join(' '))).toEqual([
      'issue edit',
      'issue reopen',
      'issue comment',
    ]);
    expect(flag(failed.calls[0], '--body')).not.toContain(STALE.stale[0]);
    expect(flag(failed.calls[2], '--body')).toBe(
      `The scan failed in [this run](${RUN_URL}):\n\n- Audit the accepted findings (failure)\n\n${KEPT_EMPTY}`,
    );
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
    const issues = [issueWith({ body: bodyOf(STALE) })];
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
    const issues = [issueWith({ body: bodyOf(STALE) })];
    const { calls } = report({ result: { sections: EMPTY }, issues });
    expect(calls.map((call) => call.slice(0, 2).join(' '))).toEqual(['issue edit', 'issue close']);
    expect(sectionsOf(flag(calls[0], '--body'))).toEqual(EMPTY);
    expect(flag(calls[1], '--comment')).toMatch(/passed again in \[this run\]/);
  });

  it('closes the issue without an edit when its body is already that of the run', () => {
    // Only the link to the run differs, e.g. an issue reopened by hand after the workflow closed it.
    const issues = [issueWith({ body: bodyOf(EMPTY) })];
    const { calls } = report({ result: { sections: EMPTY }, issues });
    expect(calls.map((call) => call.slice(0, 2).join(' '))).toEqual(['issue close']);
    expect(flag(calls[0], '--comment')).toBe(
      `The scan passed again in [this run](${RUN_URL}), and no accepted finding needs attention.`,
    );
  });

  it('rewrites the body without a comment when only the outcome changes', () => {
    // Day 1 failed and wrote the body; day 2 passes with the same stale entry.
    const { calls } = report({
      result: { sections: STALE },
      issues: [issueWith({ body: bodyOf(STALE, FAILED_SCAN) })],
    });
    expect(calls.map((call) => call.slice(0, 2).join(' '))).toEqual(['issue edit']);
    expect(flag(calls[0], '--body')).toBe(bodyOf(STALE, { runUrl: RUN_URL }));
  });

  it('leaves the body when only the link to the run differs', () => {
    expect(
      report({ result: { sections: STALE }, issues: [issueWith({ body: bodyOf(STALE) })] }).calls,
    ).toEqual([]);
  });

  it('rewrites the body when the failed jobs change, with the comment of the failed run', () => {
    const { calls } = report({
      passed: false,
      result: { sections: STALE },
      issues: [issueWith({ body: bodyOf(STALE, FAILED_SCAN) })],
      failedJobs: ['Scan server (main)'],
    });
    expect(calls.map((call) => call.slice(0, 2).join(' '))).toEqual([
      'issue edit',
      'issue comment',
    ]);
    expect(flag(calls[0], '--body')).toBe(
      bodyOf(STALE, { failedJobs: ['Scan server (main) (failure)'], runUrl: RUN_URL }),
    );
  });

  it('says in the body when the sections are kept, and stops saying so once they are not', () => {
    // A: a failed run wrote the body; now the result is missing.
    const kept = report({ issues: [issueWith({ body: bodyOf(STALE, FAILED_SCAN) })] });
    expect(kept.calls.map((call) => call.slice(0, 2).join(' '))).toEqual([
      'issue edit',
      'issue comment',
    ]);
    const keptBody = bodyOf(STALE, {
      failedJobs: ['Report the scan (the result of the audit is missing or not valid)'],
      kept: true,
      runUrl: RUN_URL,
    });
    expect(flag(kept.calls[0], '--body')).toBe(keptBody);
    // B: the next run has a valid result with the same sections, and a scan job failed.
    const next = report({
      passed: false,
      result: { sections: STALE },
      issues: [issueWith({ body: keptBody })],
      failedJobs: ['Scan web (main)'],
    });
    expect(next.calls.map((call) => call.slice(0, 2).join(' '))).toEqual([
      'issue edit',
      'issue comment',
    ]);
    expect(flag(next.calls[0], '--body')).toBe(bodyOf(STALE, { ...FAILED_SCAN, runUrl: RUN_URL }));
  });

  it('rewrites a body with CRLF line endings, or edited by hand, once', () => {
    for (const body of [bodyOf(STALE).replaceAll('\n', '\r\n'), `${bodyOf(STALE)}\n\nA note.`]) {
      const { calls } = report({ result: { sections: STALE }, issues: [issueWith({ body })] });
      expect(calls.map((call) => call.slice(0, 2).join(' '))).toEqual(['issue edit']);
      expect(flag(calls[0], '--body')).toBe(bodyOf(STALE, { runUrl: RUN_URL }));
    }
  });

  it('updates the body of the failed run before it closes the issue', () => {
    const { calls } = report({ result: { sections: EMPTY }, issues: [issueWith({})] });
    expect(calls.map((call) => call.slice(0, 2).join(' '))).toEqual(['issue edit', 'issue close']);
    expect(flag(calls[0], '--body')).toContain(`The scan passed in [this run](${RUN_URL}).`);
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

  it('lists the failed jobs sorted, whatever their order from the API', () => {
    const jobs = ['Scan web (main)', 'Audit the accepted findings', 'Scan backup (current)'];
    const sorted = ['Audit the accepted findings', 'Scan backup (current)', 'Scan web (main)'].map(
      (job) => `${job} (failure)`,
    );
    const failed = (failedJobs) =>
      report({ passed: false, result: { sections: EMPTY }, failedJobs });
    const created = failed(jobs);
    expect(flag(created.calls[0], '--body')).toBe(
      bodyOf(EMPTY, { failedJobs: sorted, runUrl: RUN_URL }),
    );
    expect(flag(failed([...jobs].reverse()).calls[0], '--body')).toBe(
      flag(created.calls[0], '--body'),
    );
    // The same jobs in another order: the body stays, only the comment of the failed run.
    const next = report({
      passed: false,
      result: { sections: EMPTY },
      issues: [issueWith({ body: bodyOf(EMPTY, { failedJobs: sorted }) })],
      failedJobs: [...jobs].reverse(),
    });
    expect(next.calls.map((call) => call.slice(0, 2).join(' '))).toEqual(['issue comment']);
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

  it('reopens a closed issue for a failed run alone, without the lead-in of the findings', () => {
    const { calls } = report({
      passed: false,
      result: { sections: EMPTY },
      issues: [issueWith({ state: 'CLOSED' })],
      failedJobs: ['Scan web (main)'],
    });
    expect(calls.map((call) => call.slice(0, 2).join(' '))).toEqual([
      'issue reopen',
      'issue comment',
    ]);
    expect(flag(calls[1], '--body')).toBe(
      `The scan failed in [this run](${RUN_URL}):\n\n- Scan web (main) (failure)\n\nNo accepted finding needs attention.`,
    );
  });

  it('reopens an issue closed by hand while its sections still have entries, with a comment', () => {
    const { calls } = report({
      result: { sections: STALE },
      issues: [issueWith({ state: 'CLOSED', body: bodyOf(STALE) })],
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
    const issues = [issueWith({ body: bodyOf(STALE, FAILED_SCAN) })];
    // The audit job failed, so the run fails already: the step itself passes.
    const { status, calls, summary } = report({
      passed: false,
      audited: false,
      result,
      issues,
      failedJobs: ['Audit the accepted findings'],
    });
    expect(status).toBe(0);
    expect(summary).toMatch(/the sections of the last run with a valid result are kept/);
    // Unchanged sections: the body now says that they are kept, and the failure is commented.
    expect(calls.map((call) => call.slice(0, 2).join(' '))).toEqual([
      'issue edit',
      'issue comment',
    ]);
    expect(flag(calls[0], '--body')).toContain(KEPT);
    expect(sectionsOf(flag(calls[0], '--body'))).toEqual(STALE);
    expect(flag(calls[1], '--body')).toBe(
      `The scan failed in [this run](${RUN_URL}):\n\n- Audit the accepted findings (failure)\n\n${KEPT}`,
    );
  });

  it('counts a missing result as a failed job when the audit job succeeded, and fails the step', () => {
    // Stale entries of the issue, so that only the failure keeps it open.
    const withEntries = report({ issues: [issueWith({ body: bodyOf(STALE, FAILED_SCAN) })] });
    expect(withEntries.status).toBe(1);
    expect(withEntries.calls.map((call) => call.slice(0, 2).join(' '))).toEqual([
      'issue edit',
      'issue comment',
    ]);
    expect(flag(withEntries.calls[1], '--body')).toBe(`${REPORT_FAILED}\n\n${KEPT}`);
    // An open issue with empty sections is not closed: the run failed.
    const empty = report({ issues: [issueWith({})] });
    expect(empty.status).toBe(1);
    expect(empty.calls.map((call) => call.slice(0, 2).join(' '))).toEqual([
      'issue edit',
      'issue comment',
    ]);
    expect(flag(empty.calls[1], '--body')).toBe(`${REPORT_FAILED}\n\n${KEPT_EMPTY}`);
    // As for any failed job, the issue is opened or reopened.
    const created = report({ issues: [] });
    expect(created.status).toBe(1);
    expect(created.calls.map((call) => call.slice(0, 2).join(' '))).toEqual(['issue create']);
    expect(flag(created.calls[0], '--body').endsWith(`${REPORT_FAILED}\n\n${UNKNOWN}`)).toBe(true);
    const reopened = report({ issues: [issueWith({ state: 'CLOSED' })] });
    expect(reopened.status).toBe(1);
    expect(reopened.calls.map((call) => call.slice(0, 2).join(' '))).toEqual([
      'issue edit',
      'issue reopen',
      'issue comment',
    ]);
    const dryRun = report({ onMain: false, issues: [issueWith({})] });
    expect(dryRun).toMatchObject({ status: 1, calls: [] });
    expect(dryRun.stdout).toContain(`::error::${KEPT_EMPTY}\n`);
    expect(dryRun.summary).toContain(REPORT_FAILED);
  });

  it.each([
    ['failed', false, 'Audit the accepted findings (failure)'],
    ['succeeded', true, 'Report the scan (the result of the audit is missing or not valid)'],
  ])(
    'says in a new issue that the state is not known when the audit job %s, without claiming that nothing needs attention',
    (_, audited, job) => {
      const { calls, summary } = report({
        passed: audited,
        audited,
        failedJobs: audited ? [] : ['Audit the accepted findings'],
      });
      expect(calls.map((call) => call.slice(0, 2).join(' '))).toEqual(['issue create']);
      const body = flag(calls[0], '--body');
      // The state is not known: nothing is kept, so the body holds no sections.
      expect(body.endsWith(`- ${job}\n\n${UNKNOWN}`)).toBe(true);
      expect(body).not.toContain(KEPT);
      expect(body).not.toContain('No accepted finding needs attention.');
      expect(summary).toContain(UNKNOWN);
      expect(summary).not.toContain(KEPT);
      expect(summary).not.toContain('No accepted finding needs attention.');
    },
  );

  it('passes the step with a valid result, also when another job failed', () => {
    expect(report({ result: { sections: EMPTY } }).status).toBe(0);
    expect(
      report({ passed: false, result: { sections: EMPTY }, failedJobs: ['Scan web (main)'] })
        .status,
    ).toBe(0);
  });

  it.each([
    ['a mention', { ...STALE, stale: [`${STALE.stale[0]} @octocat`] }],
    ['a link', { ...STALE, stale: [`${STALE.stale[0]} [x](https://evil.example)`] }],
    ['a newline at the end', { ...STALE, stale: [`${STALE.stale[0]}\n`] }],
    ['a second line', { ...STALE, stale: [`${STALE.stale[0]}\n### Heading`] }],
    ['the marker', { ...STALE, stale: [`${STALE.stale[0]} ${marker(EMPTY)}`] }],
    ['a heading', { ...STALE, stale: ['### Stale entries'] }],
    ['a line of another section', { ...EMPTY, overdue: STALE.stale }],
    [
      'a KEV reason that the catalog check never gives',
      {
        ...EMPTY,
        kev: [
          '- The KEV catalog cannot be used (see @octocat), so no accepted finding was checked; the next run retries.',
        ],
      },
    ],
  ])('keeps the previous sections when a line holds %s', (_, sections) => {
    const issues = [issueWith({ body: bodyOf(OVERDUE, FAILED_SCAN) })];
    const { status, calls, summary } = report({ result: { sections }, issues });
    expect(status).toBe(1);
    expect(summary).toMatch(/the sections of the last run with a valid result are kept/);
    expect(summary).toContain(OVERDUE.overdue[0]);
    // The sections are those of the previous run: the body and a comment say that the run failed
    // and that they are kept.
    expect(calls.map((call) => call.slice(0, 2).join(' '))).toEqual([
      'issue edit',
      'issue comment',
    ]);
    expect(sectionsOf(flag(calls[0], '--body'))).toEqual(OVERDUE);
    expect(flag(calls[1], '--body')).toBe(`${REPORT_FAILED}\n\n${KEPT}`);
  });

  it('reads the last marker of the body', () => {
    const issues = [issueWith({ body: `${bodyOf(OVERDUE, FAILED_SCAN)}\n\n${marker(STALE)}` })];
    const { calls, summary } = report({ issues });
    expect(summary).toContain(STALE.stale[0]);
    expect(summary).not.toContain(OVERDUE.overdue[0]);
    expect(sectionsOf(flag(calls[0], '--body'))).toEqual(STALE);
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

  it('says that the kept sections of the previous run have no entry', () => {
    // Closed by a passing run, so its sections are empty; then the audit fails.
    const issues = [issueWith({ state: 'CLOSED', body: bodyOf(EMPTY) })];
    const { calls, summary } = report({
      passed: false,
      audited: false,
      issues,
      failedJobs: ['Audit the accepted findings'],
    });
    expect(summary).toContain(KEPT_EMPTY);
    expect(calls.map((call) => call.slice(0, 2).join(' '))).toEqual([
      'issue edit',
      'issue reopen',
      'issue comment',
    ]);
    expect(flag(calls[0], '--body')).toBe(
      bodyOf(EMPTY, {
        failedJobs: ['Audit the accepted findings (failure)'],
        kept: true,
        runUrl: RUN_URL,
      }),
    );
    expect(flag(calls[0], '--body')).toContain(KEPT_EMPTY);
    expect(flag(calls[2], '--body')).toBe(
      `The scan failed in [this run](${RUN_URL}):\n\n- Audit the accepted findings (failure)\n\n${KEPT_EMPTY}`,
    );
  });

  it('says that the state is not known when the body of the issue has no valid sections', () => {
    const { calls, summary } = report({
      passed: false,
      audited: false,
      issues: [issueWith({ number: 610, title: 'Image scan fails', body: 'Old text.' })],
      failedJobs: ['Audit the accepted findings'],
    });
    expect(summary).toContain(UNKNOWN);
    expect(summary).not.toContain(KEPT);
    expect(calls.map((call) => call.slice(0, 3).join(' '))).toEqual([
      'issue edit 610',
      'issue comment 610',
    ]);
    expect(flag(calls[0], '--body')).toContain(UNKNOWN);
    expect(flag(calls[0], '--body')).not.toContain('<!-- image-scan-sections: ');
    expect(flag(calls[1], '--body')).toBe(
      `The scan failed in [this run](${RUN_URL}):\n\n- Audit the accepted findings (failure)\n\n${UNKNOWN}`,
    );
  });

  it.each([
    ['a new issue', []],
    ['the issue of the old title', [{ number: 610, title: 'Image scan fails', body: 'Old text.' }]],
  ])('keeps saying that the state is not known on the next run, for %s', (_, earlier) => {
    const failedAudit = {
      passed: false,
      audited: false,
      failedJobs: ['Audit the accepted findings'],
    };
    const first = report({ ...failedAudit, issues: earlier.map((fields) => issueWith(fields)) });
    const written = flag(first.calls[0], '--body');
    expect(written).toContain(UNKNOWN);
    // The next run reads the issue as the first one left it.
    const next = report({
      ...failedAudit,
      issues: [issueWith({ number: earlier[0]?.number ?? 700, body: written })],
    });
    expect(next.summary).toContain(UNKNOWN);
    expect(next.summary).not.toContain(KEPT);
    // The same text: no rewrite, only the comment of the failed run.
    expect(next.calls.map((call) => call.slice(0, 2).join(' '))).toEqual(['issue comment']);
    expect(flag(next.calls[0], '--body')).toBe(
      `The scan failed in [this run](${RUN_URL}):\n\n- Audit the accepted findings (failure)\n\n${UNKNOWN}`,
    );
  });

  it.each([
    ['empty', EMPTY, 'No accepted finding needs attention.'],
    [
      'with an entry',
      STALE,
      `The accepted findings that need attention:\n\n### Stale entries\n\n${STALE.stale[0]}`,
    ],
  ])(
    'says in a comment that the state is known again with a valid result, %s',
    (_, sections, findings) => {
      const unknown = report({
        passed: false,
        audited: false,
        failedJobs: ['Audit the accepted findings'],
      });
      const issues = [issueWith({ body: flag(unknown.calls[0], '--body') })];
      const { calls } = report({
        passed: false,
        result: { sections },
        issues,
        failedJobs: ['Scan web (main)'],
      });
      expect(calls.map((call) => call.slice(0, 2).join(' '))).toEqual([
        'issue edit',
        'issue comment',
      ]);
      expect(sectionsOf(flag(calls[0], '--body'))).toEqual(sections);
      expect(flag(calls[1], '--body')).toBe(
        `The scan failed in [this run](${RUN_URL}):\n\n- Scan web (main) (failure)\n\n${findings}`,
      );
    },
  );

  it('writes the sections again once a run has a valid result after a state that is not known', () => {
    const unknown = report({
      passed: false,
      audited: false,
      failedJobs: ['Audit the accepted findings'],
    });
    const issues = [issueWith({ body: flag(unknown.calls[0], '--body') })];
    const stale = report({ passed: false, result: { sections: STALE }, issues });
    expect(stale.calls.map((call) => call.slice(0, 2).join(' '))).toEqual([
      'issue edit',
      'issue comment',
    ]);
    expect(sectionsOf(flag(stale.calls[0], '--body'))).toEqual(STALE);
    expect(flag(stale.calls[0], '--body')).not.toContain(UNKNOWN);
    expect(flag(stale.calls[1], '--body')).toContain(STALE.stale[0]);
    const passed = report({ result: { sections: EMPTY }, issues });
    expect(passed.calls.map((call) => call.slice(0, 2).join(' '))).toEqual([
      'issue edit',
      'issue close',
    ]);
    expect(sectionsOf(flag(passed.calls[0], '--body'))).toEqual(EMPTY);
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

// The step accepts only the lines that scripts/audit-exceptions.js writes. These are made by the
// script itself, so a change of its lines without the same change of the step fails here.
describe('the lines of the audit', () => {
  const FEED = JSON.parse(
    readFileSync(new URL('./fixtures/kev/feed.json', import.meta.url), 'utf8'),
  );
  const NOW = new Date('2026-12-04T12:00:00Z');
  const IN_KEV = FEED.vulnerabilities[0].cveID;
  const NO_ENTRY = FEED.vulnerabilities[1].cveID;
  const finding = (service, id, statement) => ({
    Type: 'vulnerability',
    Status: 'ignored',
    Statement: statement,
    Source: `.trivy/${service}/ignore.yaml`,
    Finding: {
      VulnerabilityID: id,
      PkgName: 'stdlib',
      PkgIdentifier: { PURL: 'pkg:golang/stdlib@v1.24.6' },
    },
  });
  // Every slot of every image scanned, so the unused entries are stale. The same findings and
  // entries in each image, so that every service of SERVICES appears in the lines.
  const inputs = SERVICES.flatMap((service) =>
    SLOTS.map((slot) => ({
      service,
      slot,
      image: `x/${service}:${slot}`,
      Results: [
        {
          Target: 't',
          ExperimentalModifiedFindings:
            slot === 'main'
              ? [finding(service, IN_KEV, 'In KEV.'), finding(service, NO_ENTRY, 'No entry.')]
              : [],
        },
      ],
    })),
  );
  const entriesOfEachService = {
    noFix: [
      {
        id: 'CVE-2026-6653',
        purl: 'pkg:deb/debian/libxml2',
        reviewed: '2026-11-03',
        reason: 'No fix.',
      },
      {
        id: 'GHSA-2c4m-59x9-fr2g',
        purl: 'pkg:npm/foo',
        reviewed: '2026-12-01',
        reason: 'No fix.',
      },
      { id: '<img src=x>', purl: 'pkg:npm/bar', reviewed: '2026-12-01', reason: 'No fix.' },
    ],
    ignore: [
      {
        id: IN_KEV,
        paths: ['usr/local/bin/gosu'],
        statement: 'In KEV.',
        reviewed: '2026-12-04',
        ends: 'x',
      },
      {
        id: 'CVE-2026-1234',
        purls: ['pkg:npm/foo@1.0.0'],
        statement: 'Fixed in 1.0.1.',
        reviewed: '2026-12-01',
        fix_available: '2026-11-30',
        expired_at: '2026-12-04',
      },
    ],
  };
  const entries = Object.fromEntries(SERVICES.map((service) => [service, entriesOfEachService]));
  const fetched = (feed) => ({ feed, source: 'https://example.test/kev.json', errors: [] });
  const sectionsWith = (kevSource) =>
    audit({ inputs, entries, fetched: kevSource, now: NOW }).sections;

  it('accepts every kind of line of the script', () => {
    const findings = sectionsWith(fetched(FEED));
    const catalogs = [
      { errors: [] },
      fetched('<html>'),
      fetched({
        ...FEED,
        catalogVersion: undefined,
        vulnerabilities: [{ cveID: 'x' }],
        count: 0,
        dateReleased: 'yesterday',
      }),
      fetched({ ...FEED, count: FEED.count + 1, dateReleased: '2026-10-01T00:00:00Z' }),
      fetched({ ...FEED, vulnerabilities: undefined, dateReleased: '2026-12-05T00:00:00Z' }),
    ].map((source) => sectionsWith(source).kev[0]);
    // Every reason of a catalog that cannot be used appears in one of the lines.
    for (const reason of [
      'it could not be fetched',
      'the catalog is not a JSON object',
      'no "catalogVersion"',
      'no list "vulnerabilities"',
      'an entry without a valid "cveID"',
      '"count" is not a number above 0',
      '"count" does not match the entries',
      'no valid "dateReleased"',
      '"dateReleased" is in the future',
      '"dateReleased" is older than 14 days',
    ]) {
      expect(catalogs.join('\n')).toContain(reason);
    }
    const sections = { ...findings, kev: [...findings.kev, ...catalogs] };
    // Each kind of line: in KEV with and without an entry, overdue, expired, unused with a GHSA
    // and with an invalid ID.
    expect(sections.kev.filter((line) => line.includes('is known to be exploited'))).toHaveLength(
      2 * SERVICES.length,
    );
    for (const service of SERVICES) {
      expect(sections.kev.join('\n')).toContain(`(image ${service}) is known to be exploited`);
      for (const lines of [sections.overdue, sections.stale]) {
        expect(lines.join('\n')).toContain(`\`.trivy/${service}/`);
      }
    }
    expect(sections.kev.join('\n')).toContain('`(no entry)`');
    expect(sections.stale.join('\n')).toContain('(invalid ID): it hid nothing');
    expect(sections.overdue).toHaveLength(SERVICES.length);
    expect(sections.stale.join('\n')).toContain('the extension expired on 2026-12-04');
    expect(sections.stale.join('\n')).toContain('GHSA-2c4m-59x9-fr2g: it hid nothing');

    const { calls, summary } = report({ passed: false, result: { sections } });
    expect(summary).not.toMatch(/the accepted findings is missing or not valid/);
    expect(sectionsOf(flag(calls[0], '--body'))).toEqual(sections);
  });

  it('lists in the allowlist exactly the services of SERVICES', () => {
    const lists = [...STEP.run.matchAll(/\.trivy\/\(([a-z|]+)\)|\(image \(([a-z|]+)\)/g)].map(
      (match) => match[1] ?? match[2],
    );
    expect(lists).toHaveLength(2);
    // The order of the alternation does not matter: only a missing, extra or repeated service.
    for (const list of lists) {
      expect([...list.split('|')].sort()).toEqual([...SERVICES].sort());
    }
  });
});
