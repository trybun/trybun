// Audit of the accepted findings of the daily image scan (§2.10, `.github/workflows/image-scan.yml`).
//
// `extract` runs in each scan job, per service and slot: it keeps from the Trivy JSON report only
// what the audit needs – the suppressed findings (TRIVY_SHOW_SUPPRESSED), whose entries are public
// in `.trivy/` anyway – and the job uploads that as its artifact. Trybun is a public repository:
// anyone signed in to GitHub can download the artifacts of its runs, while the code scanning alerts
// of the findings that are not accepted are visible to maintainers only (maintainer, 2026-12-04,
// on #644). A slot without an image writes a marker instead, so the audit knows the slot is
// complete. `extract` has no dependencies: the scan job runs it without installing packages.
//
// `audit` runs once, in the job `audit-exceptions`, on the artifacts of all scan jobs and the files
// of `.trivy/`, and writes a result file for the job `report`, which keeps the tracking issue:
// - KEV: no suppressed finding may be in CISA's catalog (`scripts/kev.js`); a catalog that cannot
//   be used fails too;
// - Overdue reviews: an entry whose `reviewed` is more than REVIEW_DAYS days ago;
// - Stale entries: an entry of a complete image that hid nothing in any of its slots, and an
//   extension whose `expired_at` has come. An image is complete when each slot left its artifact.
// A suppressed finding belongs to the entry that Trivy recorded for it (maintainer, 2026-12-04, on
// #644): in `ignore.yaml` by `id` and `statement`, which Trivy copies to the finding; in
// `no-fix.json` by `id` and the package of its URL, the condition of `.trivy/no-fix.rego`. The
// result file is written before the exit code says that the audit failed.
// Usage:
//   node scripts/audit-exceptions.js extract <service> <slot> <image> <report.json> <out.json>
//     an empty <image> means the slot has no image: the marker is written and <report.json> is
//     not read
//   node scripts/audit-exceptions.js audit <artifacts-dir> <result.json>
//     reads `.trivy/` of the working directory; the summary goes to GITHUB_STEP_SUMMARY
import { appendFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkKev, fetchFeed, kevMatches } from './kev.js';
import { SERVICES, utcDate } from './trivy-policy.js';

/** The slots of the daily scan: the image built from `main` and the two supported series. */
export const SLOTS = ['main', 'current', 'previous'];
/** The review of an accepted finding is due this many days after its `reviewed` date. */
export const REVIEW_DAYS = 30;

const ID = /^(CVE-\d{4}-\d{4,}|GHSA(-[23456789cfghjmpqrvwx]{4}){3})$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The input of the audit for one scan: the suppressed findings of the report per result, or the
 * marker of a slot without an image. The findings that are not suppressed are left out.
 * @param {{ service: string, slot: string, image: string | null }} scan
 * @param {any} [report] the Trivy JSON report of the scan; not used for a slot without an image
 */
export function auditInput({ service, slot, image }, report) {
  if (!image) {
    return { service, slot, image: null };
  }
  return {
    service,
    slot,
    image,
    Results: (report.Results ?? [])
      .filter((result) => (result.ExperimentalModifiedFindings ?? []).length > 0)
      .map(({ Target, Class, Type, ExperimentalModifiedFindings }) => ({
        Target,
        Class,
        Type,
        ExperimentalModifiedFindings,
      })),
  };
}

/** The type, namespace and name of a package URL: `package_of` of `.trivy/no-fix.rego`. */
export const packageOf = (purl) => String(purl).split('#')[0].split('?')[0].split('@')[0];

const addDays = (date, days) => utcDate(new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS));

/** An ID for the issue: only a valid CVE or GHSA ID is shown, never other text of a report. */
const shown = (id) => (typeof id === 'string' && ID.test(id) ? id : '(invalid ID)');

/**
 * @typedef {object} Entries the accepted findings of an image
 * @property {any[]} noFix the entries of `.trivy/<service>/no-fix.json`
 * @property {any[]} ignore the entries (`vulnerabilities`) of `.trivy/<service>/ignore.yaml`
 */

/**
 * Reads the accepted findings of every image.
 * @param {string} [root] the repository root
 * @returns {Promise<Record<string, Entries>>}
 */
export async function readEntries(root = '.') {
  // Only `audit` needs a YAML parser; `extract` runs where no package is installed.
  const { parse } = await import('yaml');
  return Object.fromEntries(
    SERVICES.map((service) => [
      service,
      {
        noFix: JSON.parse(readFileSync(join(root, `.trivy/${service}/no-fix.json`), 'utf8')),
        ignore:
          parse(readFileSync(join(root, `.trivy/${service}/ignore.yaml`), 'utf8'))
            .vulnerabilities ?? [],
      },
    ]),
  );
}

/**
 * Reads the artifacts of the scan jobs: the inputs that are valid, and the problems of the others.
 * @param {string} dir the folder with the files `audit-<service>-<slot>.json`, if any
 * @returns {{ inputs: any[], problems: string[] }}
 */
export function readInputs(dir) {
  const inputs = [];
  const problems = [];
  // download-artifact creates no folder when no scan job left an artifact: every image is then
  // incomplete, and the failed scan jobs fail the run.
  const names = existsSync(dir) ? readdirSync(dir) : [];
  for (const name of names.filter((file) => file.endsWith('.json')).sort()) {
    let input;
    try {
      input = JSON.parse(readFileSync(join(dir, name), 'utf8'));
    } catch (error) {
      problems.push(`The artifact ${name} cannot be read: ${error.message}`);
      continue;
    }
    const valid =
      SERVICES.includes(input?.service) &&
      SLOTS.includes(input.slot) &&
      name === `audit-${input.service}-${input.slot}.json` &&
      (input.image === null || (typeof input.image === 'string' && Array.isArray(input.Results)));
    if (valid) {
      inputs.push(input);
    } else {
      problems.push(`The artifact ${name} is not the input of the audit of its service and slot.`);
    }
  }
  return { inputs, problems };
}

/**
 * The entry of a suppressed finding, as Trivy chose it (see the head of this file).
 * @param {any} modified an element of `ExperimentalModifiedFindings`
 * @param {Entries} entries the accepted findings of the image
 * @returns {{ kind: 'noFix' | 'ignore', index: number } | undefined}
 */
export function entryOf(modified, entries) {
  const id = modified.Finding?.VulnerabilityID;
  if (String(modified.Source).endsWith('.rego')) {
    const purl = modified.Finding?.PkgIdentifier?.PURL;
    const index = entries.noFix.findIndex(
      (entry) => entry.id === id && purl !== undefined && entry.purl === packageOf(purl),
    );
    return index >= 0 ? { kind: 'noFix', index } : undefined;
  }
  const index = entries.ignore.findIndex(
    (entry) => entry.id === id && entry.statement === modified.Statement,
  );
  return index >= 0 ? { kind: 'ignore', index } : undefined;
}

const FILES = { noFix: 'no-fix.json', ignore: 'ignore.yaml' };
const fileOf = (service, kind) => `.trivy/${service}/${FILES[kind]}`;

/**
 * The audit of one run of the daily scan.
 * @param {object} options
 * @param {any[]} options.inputs the inputs of the scans (`auditInput`)
 * @param {Record<string, Entries>} options.entries the accepted findings of each image
 * @param {{ feed?: unknown, source?: string, errors: string[] }} options.fetched the KEV catalog
 * @param {Date} options.now
 * @returns {{ passed: boolean, sections: { kev: string[], overdue: string[], stale: string[] },
 *   incomplete: string[], problems: string[], summary: string }} `sections` are the lines of the
 *   tracking issue; `passed` is false on a KEV failure or a finding without its entry
 */
export function audit({ inputs, entries, fetched, now }) {
  const today = utcDate(now);
  const problems = [];
  const used = new Set();
  const suppressed = [];
  for (const input of inputs.filter((scan) => scan.image !== null)) {
    for (const result of input.Results) {
      for (const modified of result.ExperimentalModifiedFindings ?? []) {
        if (modified.Type !== 'vulnerability') {
          continue;
        }
        const id = modified.Finding?.VulnerabilityID;
        const entry = entryOf(modified, entries[input.service]);
        if (entry) {
          used.add(`${input.service} ${entry.kind} ${entry.index}`);
        } else {
          problems.push(
            `The suppressed finding ${shown(id)} of ${input.service} (${input.slot}) matches no entry of \`.trivy/${input.service}/\`: has the output of Trivy changed?`,
          );
        }
        suppressed.push({
          service: input.service,
          id,
          pkg: modified.Finding?.PkgName,
          entry: entry ? fileOf(input.service, entry.kind) : '(no entry)',
        });
      }
    }
  }

  const kev = kevMatches(suppressed, fetched, now);
  const kevLines =
    kev.problems.length > 0
      ? [
          `- The KEV catalog cannot be used (${kev.problems.map((problem) => problem.reason).join('; ')}), so no accepted finding was checked; the next run retries.`,
        ]
      : // A finding of several slots or packages gives one line.
        [
          ...new Set(
            kev.matches.map(
              (finding) =>
                `- ${shown(finding.id)} (image ${finding.service}) is known to be exploited: remove its entry from \`${finding.entry}\` and fix the finding.`,
            ),
          ),
        ];

  const overdue = [];
  const stale = [];
  const incomplete = SERVICES.filter((service) =>
    SLOTS.some((slot) => !inputs.some((input) => input.service === service && input.slot === slot)),
  );
  for (const service of SERVICES) {
    for (const kind of ['noFix', 'ignore']) {
      entries[service][kind].forEach((entry, index) => {
        const label = `\`${fileOf(service, kind)}\`: ${shown(entry.id)}`;
        if (typeof entry.reviewed === 'string' && DATE.test(entry.reviewed)) {
          const due = addDays(entry.reviewed, REVIEW_DAYS);
          if (today > due) {
            overdue.push(`- ${label}, reviewed ${entry.reviewed}, review due ${due}.`);
          }
        }
        // Trivy drops an entry once its `expired_at` has begun (`Prune` of pkg/result/ignore.go).
        if (typeof entry.expired_at === 'string' && today >= entry.expired_at) {
          stale.push(`- ${label}: the extension expired on ${entry.expired_at}.`);
        } else if (!incomplete.includes(service) && !used.has(`${service} ${kind} ${index}`)) {
          stale.push(`- ${label}: it hid nothing in any slot of the image.`);
        }
      });
    }
  }

  const { report } = checkKev(suppressed, fetched, now);
  const summary = [
    report,
    ...(incomplete.length > 0
      ? [
          `Images without the artifact of every slot, whose stale entries are not reported: ${incomplete.join(', ')}.`,
        ]
      : []),
    ...problems.map((problem) => `**Audit failed:** ${problem}`),
    `Overdue reviews: ${overdue.length}. Stale entries: ${stale.length}.`,
    ...overdue,
    ...stale,
  ].join('\n');
  const passed = kev.problems.length === 0 && kev.matches.length === 0 && problems.length === 0;
  return {
    passed,
    sections: { kev: kevLines, overdue, stale },
    incomplete,
    problems,
    summary,
  };
}

const usage = () =>
  [
    `Usage: node scripts/audit-exceptions.js extract <${SERVICES.join('|')}> <${SLOTS.join('|')}> <image> <report.json> <out.json>`,
    '       node scripts/audit-exceptions.js audit <artifacts-dir> <result.json>',
    '',
  ].join('\n');

function extract(args, err) {
  const [service, slot, image, reportPath, out] = args;
  let report;
  if (image) {
    try {
      report = JSON.parse(readFileSync(reportPath, 'utf8'));
    } catch (error) {
      // No artifact: the audit then counts the image as incomplete and reports no stale entry.
      err(
        `The report of ${service} (${slot}) cannot be read from ${reportPath}: ${error.message}\n`,
      );
      return 1;
    }
  }
  writeFileSync(out, `${JSON.stringify(auditInput({ service, slot, image }, report), null, 2)}\n`);
  return 0;
}

/**
 * The command line.
 * @param {string[]} args
 * @param {object} [io]
 * @param {(text: string) => void} [io.out]
 * @param {(text: string) => void} [io.err]
 * @param {typeof fetch} [io.fetchImpl]
 * @param {(ms: number) => Promise<void>} [io.sleep]
 * @param {Date} [io.now]
 * @param {string} [io.root] the repository root, for `.trivy/`
 * @param {string} [io.summary] the job summary file (GITHUB_STEP_SUMMARY)
 * @returns {Promise<number>} the exit code: 0 passed, 1 failed, 2 wrong usage
 */
export async function main(args, io = {}) {
  const {
    out = (text) => process.stdout.write(text),
    err = (text) => process.stderr.write(text),
    fetchImpl = fetch,
    sleep,
    now = new Date(),
    root = '.',
    summary = process.env.GITHUB_STEP_SUMMARY,
  } = io;
  const [command, ...rest] = args;
  if (
    command === 'extract' &&
    rest.length === 5 &&
    SERVICES.includes(rest[0]) &&
    SLOTS.includes(rest[1]) &&
    rest[4]
  ) {
    return extract(rest, err);
  }
  if (command !== 'audit' || rest.length !== 2 || !rest[0] || !rest[1]) {
    err(usage());
    return 2;
  }
  const [dir, resultPath] = rest;
  const { inputs, problems } = readInputs(dir);
  const result = audit({
    inputs,
    entries: await readEntries(root),
    fetched: await fetchFeed(fetchImpl, sleep),
    now,
  });
  result.problems.unshift(...problems);
  result.passed &&= problems.length === 0;
  const text = [...problems.map((problem) => `**Audit failed:** ${problem}`), result.summary].join(
    '\n',
  );
  // Written first: the job `report` shows the outcome of a failed audit too.
  writeFileSync(resultPath, `${JSON.stringify(result, null, 2)}\n`);
  out(`${text}\n`);
  if (summary) {
    appendFileSync(summary, `${text}\n`);
  }
  return result.passed ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
