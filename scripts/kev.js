// KEV check of the accepted findings of the image scans (§2.10): no finding listed in CISA's Known
// Exploited Vulnerabilities catalog may be accepted. Reads the JSON reports of Trivy with the
// suppressed findings (TRIVY_SHOW_SUPPRESSED) and fails on a suppressed finding whose CVE is in
// the catalog, or – fail closed – when the catalog cannot be fetched or validated. Used by the
// release, per image (`.github/workflows/release.yml`). No dependencies: the release job runs it
// without installing packages.
// Usage:
//   node scripts/kev.js <service>:<report.json> [...]
//     writes the result to the job summary (GITHUB_STEP_SUMMARY) and to standard output
import { appendFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SERVICES } from './trivy-policy.js';

/** The catalog of CISA, then its CC0 mirror; always fetched fresh, never from a cache. */
export const FEEDS = [
  'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json',
  'https://raw.githubusercontent.com/cisagov/kev-data/main/known_exploited_vulnerabilities.json',
];
export const ATTEMPTS = 3;
/** Own reasoning: the mirror's largest gap between updates in 2026-06…12 was 6 days. */
export const MAX_AGE_DAYS = 14;
const TIMEOUT_MS = 30_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const CVE = /^CVE-\d{4}-\d{4,}$/;

/**
 * Fetches the catalog: each source up to ATTEMPTS times, the mirror when CISA cannot be reached.
 * @param {typeof fetch} fetchImpl
 * @param {(ms: number) => Promise<void>} sleep
 * @returns {Promise<{ feed?: unknown, source?: string, errors: string[] }>}
 */
export async function fetchFeed(fetchImpl = fetch, sleep = defaultSleep) {
  const errors = [];
  for (const source of FEEDS) {
    for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
      try {
        const response = await fetchImpl(source, {
          cache: 'no-store',
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return { feed: await response.json(), source, errors };
      } catch (error) {
        errors.push(`${source} (attempt ${attempt}): ${error.message}`);
        if (attempt < ATTEMPTS) {
          await sleep(1000 * 2 ** (attempt - 1));
        }
      }
    }
  }
  return { errors };
}

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * @typedef {object} FeedProblem
 * @property {string} reason fixed text, without any value of the catalog: safe for the tracking
 *   issue, and the same from day to day
 * @property {string} detail the reason with the values of the catalog, for the job summary
 */

/**
 * Problems of a catalog: its required fields, its count and its age.
 * @param {any} feed
 * @param {Date} now
 * @returns {FeedProblem[]}
 */
export function feedProblems(feed, now) {
  const fixed = (reason) => ({ reason, detail: reason });
  if (typeof feed !== 'object' || feed === null) {
    return [fixed('the catalog is not a JSON object')];
  }
  const problems = [];
  if (typeof feed.catalogVersion !== 'string' || feed.catalogVersion === '') {
    problems.push(fixed('no "catalogVersion"'));
  }
  if (!Array.isArray(feed.vulnerabilities)) {
    problems.push(fixed('no list "vulnerabilities"'));
  } else if (!feed.vulnerabilities.every((entry) => CVE.test(entry?.cveID))) {
    problems.push(fixed('an entry without a valid "cveID"'));
  }
  if (!Number.isInteger(feed.count) || feed.count <= 0) {
    problems.push(fixed('"count" is not a number above 0'));
  } else if (Array.isArray(feed.vulnerabilities) && feed.count !== feed.vulnerabilities.length) {
    problems.push({
      reason: '"count" does not match the entries',
      detail: `"count" is ${feed.count}, but the catalog has ${feed.vulnerabilities.length} entries`,
    });
  }
  const released = Date.parse(feed.dateReleased);
  if (typeof feed.dateReleased !== 'string' || Number.isNaN(released)) {
    problems.push(fixed('no valid "dateReleased"'));
  } else if (released > now.getTime()) {
    problems.push({
      reason: '"dateReleased" is in the future',
      detail: `"dateReleased" ${feed.dateReleased} is in the future`,
    });
  } else if (now.getTime() - released > MAX_AGE_DAYS * DAY_MS) {
    problems.push({
      reason: `"dateReleased" is older than ${MAX_AGE_DAYS} days`,
      detail: `"dateReleased" ${feed.dateReleased} is older than ${MAX_AGE_DAYS} days`,
    });
  }
  return problems;
}

/**
 * @typedef {object} Suppressed
 * @property {string} service
 * @property {string} id the VulnerabilityID
 * @property {string} pkg the package name
 * @property {string} entry the file that holds its entry
 */

/**
 * The suppressed findings of a report: those of the ignore file and of the policy.
 * @param {string} service
 * @param {any} report a Trivy JSON report written with TRIVY_SHOW_SUPPRESSED
 * @returns {Suppressed[]}
 */
export function suppressedFindings(service, report) {
  return (report.Results ?? []).flatMap((result) =>
    (result.ExperimentalModifiedFindings ?? [])
      .filter((modified) => modified.Type === 'vulnerability')
      .map((modified) => ({
        service,
        id: modified.Finding.VulnerabilityID,
        pkg: modified.Finding.PkgName,
        // The policy is written to a temporary file for the scan; its entries are in no-fix.json.
        entry: String(modified.Source).endsWith('.rego')
          ? `.trivy/${service}/no-fix.json`
          : String(modified.Source),
      })),
  );
}

/**
 * The findings of the check: the problems of the catalog, or the accepted findings it lists.
 * @param {Suppressed[]} suppressed
 * @param {{ feed?: any, source?: string, errors: string[] }} fetched
 * @param {Date} now
 * @returns {{ problems: FeedProblem[], matches: Suppressed[], unmatchable: Suppressed[], catalog?: string }}
 *   `matches` and `unmatchable` are empty while the catalog has problems
 */
export function kevMatches(suppressed, fetched, now) {
  const problems =
    fetched.feed === undefined
      ? [{ reason: 'it could not be fetched', detail: 'it could not be fetched' }]
      : feedProblems(fetched.feed, now);
  if (problems.length > 0) {
    return { problems, matches: [], unmatchable: [] };
  }
  const listed = new Set(fetched.feed.vulnerabilities.map((entry) => entry.cveID));
  return {
    problems,
    matches: suppressed.filter((finding) => listed.has(finding.id)),
    unmatchable: suppressed.filter((finding) => !CVE.test(finding.id)),
    catalog: `catalog ${fetched.feed.catalogVersion} from ${fetched.source}`,
  };
}

/**
 * The result of the check.
 * @param {Suppressed[]} suppressed
 * @param {{ feed?: unknown, source?: string, errors: string[] }} fetched
 * @param {Date} now
 * @returns {{ passed: boolean, report: string }} the report in Markdown
 */
export function checkKev(suppressed, fetched, now) {
  const lines = [];
  const { problems, matches, unmatchable, catalog } = kevMatches(suppressed, fetched, now);
  if (problems.length > 0) {
    lines.push(
      `**KEV check failed:** the catalog of Known Exploited Vulnerabilities is not usable (${problems.map((problem) => problem.detail).join('; ')}). No accepted finding can be checked, so the run fails; retry it once the catalog is back.`,
      ...fetched.errors.map((error) => `- ${error}`),
    );
    return { passed: false, report: lines.join('\n') };
  }
  if (matches.length > 0) {
    lines.push(
      `**KEV check failed:** accepted findings are known to be exploited (${catalog}). An accepted risk never covers a finding in KEV (§2.10): remove its entry and fix the finding.`,
      // A finding of several slots gives one line.
      ...new Set(
        matches.map(
          (finding) =>
            `- ${finding.id} (${finding.pkg}, image ${finding.service}): remove its entry from \`${finding.entry}\``,
        ),
      ),
    );
  } else {
    lines.push(
      `KEV check passed: none of the ${suppressed.length} accepted findings is in the ${catalog}.`,
    );
  }
  if (unmatchable.length > 0) {
    lines.push(
      'Accepted findings reported only by an ID other than a CVE, which the catalog cannot list:',
      ...new Set(
        unmatchable.map((finding) => `- ${finding.id} (${finding.pkg}, image ${finding.service})`),
      ),
    );
  }
  return { passed: matches.length === 0, report: lines.join('\n') };
}

/**
 * The command line: checks the reports and writes the result.
 * @param {string[]} args `<service>:<report.json>` for each report
 * @param {object} [io]
 * @param {typeof fetch} [io.fetchImpl]
 * @param {(ms: number) => Promise<void>} [io.sleep]
 * @param {Date} [io.now]
 * @param {string} [io.summary] the job summary file (GITHUB_STEP_SUMMARY)
 * @param {(text: string) => void} [io.out]
 * @param {(text: string) => void} [io.err]
 * @returns {Promise<number>} the exit code: 0 passed, 1 failed, 2 wrong usage
 */
export async function main(args, io = {}) {
  const {
    fetchImpl = fetch,
    sleep = defaultSleep,
    now = new Date(),
    summary = process.env.GITHUB_STEP_SUMMARY,
    out = (text) => process.stdout.write(text),
    err = (text) => process.stderr.write(text),
  } = io;
  const reports = args.map((arg) => {
    const [service, ...path] = arg.split(':');
    return { service, path: path.join(':') };
  });
  if (
    reports.length === 0 ||
    !reports.every(({ service, path }) => SERVICES.includes(service) && path !== '')
  ) {
    err(`Usage: node scripts/kev.js <${SERVICES.join('|')}>:<report.json> [...]\n`);
    return 2;
  }
  const suppressed = [];
  for (const { service, path } of reports) {
    try {
      suppressed.push(...suppressedFindings(service, JSON.parse(readFileSync(path, 'utf8'))));
    } catch (error) {
      // Fail closed: without the report, the accepted findings of the image are unknown.
      const message = `**KEV check failed:** the report of the image ${service} (${path}) cannot be read: ${error.message}. Did the scan step write it?`;
      err(`${message}\n`);
      if (summary) {
        appendFileSync(summary, `${message}\n`);
      }
      return 1;
    }
  }
  const { passed, report } = checkKev(suppressed, await fetchFeed(fetchImpl, sleep), now);
  out(`${report}\n`);
  if (summary) {
    appendFileSync(summary, `${report}\n`);
  }
  return passed ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
