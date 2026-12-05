// Accepted findings of the image scans (§2.10, `.trivy/README.md`). Used by
// `.github/workflows/release.yml` and `.github/workflows/image-scan.yml` before each scan, and by
// the tests of the policy (`scripts/trivy-policy.spec.js`) and of the entries
// (`scripts/release.spec.js`):
// - `policy`: the Rego policy of one image – the shared rule `.trivy/no-fix.rego` followed by the
//   entries of `.trivy/<service>/no-fix.json`. Trivy loads one policy file and its input has no
//   image, so each image gets its own.
// - `noFixProblems` and `ignoreProblems`: the validity rules of the entries, checked on every pull
//   request so that a malformed entry never reaches a release.
// No dependencies: the release job runs it without installing packages.
// Usage:
//   node scripts/trivy-policy.js <service> <output.rego>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The images of the release and of the daily image scan, each with its directory in `.trivy/`. */
export const SERVICES = ['web', 'server', 'postgres', 'backup'];

/** Longest time a finding with a fix may be accepted: the deadline of §2.10. */
export const EXTENSION_DAYS = 7;

const ID = /^(CVE-\d{4}-\d{4,}|GHSA(-[23456789cfghjmpqrvwx]{4}){3})$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
// Type, namespace and name only, as Trivy outputs them: an npm scope is percent-encoded (`%40`),
// so a raw `@` always starts a version.
const PACKAGE_PURL = /^pkg:[a-z][a-z0-9.+-]*(\/[^/@?#\s]+)+$/;
// With a version, and optionally qualifiers or a subpath.
const VERSIONED_PURL = /^pkg:[a-z][a-z0-9.+-]*(\/[^/@?#\s]+)+@[^@?#\s]+([?#]\S*)?$/;
const URL = /\bhttps?:\/\/\S+/;

const NO_FIX_KEYS = ['id', 'purl', 'reviewed', 'reason'];
const FALSE_POSITIVE_KEYS = ['id', 'statement', 'reviewed', 'ends', 'paths', 'purls'];
const EXTENSION_KEYS = [
  'id',
  'statement',
  'reviewed',
  'fix_available',
  'expired_at',
  'paths',
  'purls',
];

/**
 * The Rego policy of an image: the shared rule and `accepted :=` the entries of its `no-fix.json`
 * (JSON is valid Rego).
 * @param {string} service one of SERVICES
 * @param {string} [root] the repository root
 * @returns {string}
 */
export function policy(service, root = '.') {
  if (!SERVICES.includes(service)) {
    throw new Error(`Unknown image "${service}"; expected one of ${SERVICES.join(', ')}.`);
  }
  const rule = readFileSync(join(root, '.trivy/no-fix.rego'), 'utf8');
  const entries = JSON.parse(readFileSync(join(root, `.trivy/${service}/no-fix.json`), 'utf8'));
  if (!Array.isArray(entries)) {
    throw new Error(`.trivy/${service}/no-fix.json is not a JSON array.`);
  }
  return `${rule}\naccepted := ${JSON.stringify(entries, null, 2)}\n`;
}

/** The UTC date of a moment as YYYY-MM-DD: CI runs in UTC. */
export function utcDate(moment = new Date()) {
  return moment.toISOString().slice(0, 10);
}

const isDate = (value) =>
  typeof value === 'string' &&
  DATE.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  utcDate(new Date(`${value}T00:00:00Z`)) === value;

const isText = (value) => typeof value === 'string' && value.trim() !== '';

/** A date YYYY-MM-DD plus a number of days, in UTC. */
export const addDays = (date, days) =>
  utcDate(new Date(Date.parse(`${date}T00:00:00Z`) + days * 24 * 60 * 60 * 1000));

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The problems shared by every kind: keys, ID and the review date. */
function commonProblems(entry, allowed, required, today) {
  const problems = [];
  for (const key of Object.keys(entry).filter((key) => !allowed.includes(key))) {
    problems.push(`unknown key "${key}"`);
  }
  for (const key of required.filter((key) => !(key in entry))) {
    problems.push(`missing "${key}"`);
  }
  if ('id' in entry && !(typeof entry.id === 'string' && ID.test(entry.id))) {
    problems.push('"id" is not a CVE or GHSA ID');
  }
  if ('reviewed' in entry) {
    if (!isDate(entry.reviewed)) {
      problems.push('"reviewed" is not a date YYYY-MM-DD');
    } else if (entry.reviewed > today) {
      problems.push('"reviewed" is in the future');
    }
  }
  return problems;
}

const label = (entry, index) =>
  `entry ${index + 1}${isObject(entry) && typeof entry.id === 'string' ? ` (${entry.id})` : ''}`;

/**
 * Problems of the entries of a `no-fix.json` (§2.10, "Validity of entries").
 * @param {unknown} entries the parsed file
 * @param {string} today YYYY-MM-DD, UTC
 * @returns {string[]}
 */
export function noFixProblems(entries, today) {
  if (!Array.isArray(entries)) {
    return ['the file is not a JSON array'];
  }
  return entries.flatMap((entry, index) => {
    if (!isObject(entry)) {
      return [`${label(entry, index)}: not an object`];
    }
    const problems = commonProblems(entry, NO_FIX_KEYS, NO_FIX_KEYS, today);
    if ('purl' in entry && !(typeof entry.purl === 'string' && PACKAGE_PURL.test(entry.purl))) {
      problems.push(
        '"purl" is not a package URL with type, namespace and name only (no version, qualifiers or subpath; an npm scope as %40)',
      );
    }
    if ('reason' in entry && !isText(entry.reason)) {
      problems.push('"reason" is empty');
    }
    return problems.map((problem) => `${label(entry, index)}: ${problem}`);
  });
}

/**
 * Problems of a Trivy ignore file `ignore.yaml` of an image: false positives and extensions
 * (§2.10, "Validity of entries"). A past `expired_at` is not a problem: Trivy then reports the
 * finding again, and the daily report lists the entry as stale.
 * @param {unknown} document the parsed YAML
 * @param {string} today YYYY-MM-DD, UTC
 * @returns {string[]}
 */
export function ignoreProblems(document, today) {
  if (!isObject(document)) {
    return ['the file is not a YAML mapping with the key "vulnerabilities"'];
  }
  const problems = Object.keys(document)
    .filter((key) => key !== 'vulnerabilities')
    .map((key) => `unknown key "${key}" (only "vulnerabilities" is used)`);
  const entries = document.vulnerabilities;
  if (!Array.isArray(entries)) {
    return [...problems, '"vulnerabilities" is not a list (an image without entries has [])'];
  }
  return [
    ...problems,
    ...entries.flatMap((entry, index) =>
      entryProblems(entry, today).map((problem) => `${label(entry, index)}: ${problem}`),
    ),
    ...duplicateProblems(entries),
  ];
}

/**
 * Trivy records only the `statement` of the entry that hid a finding, so the daily audit tells the
 * entries of a file apart by `id` and `statement` (scripts/audit-exceptions.js).
 */
function duplicateProblems(entries) {
  const first = new Map();
  return entries.flatMap((entry, index) => {
    if (!isObject(entry) || typeof entry.id !== 'string' || !isText(entry.statement)) {
      return [];
    }
    const key = JSON.stringify([entry.id, entry.statement]);
    if (!first.has(key)) {
      first.set(key, index);
      return [];
    }
    return [
      `${label(entry, index)}: the same "id" and "statement" as entry ${first.get(key) + 1}: the daily audit could not tell them apart`,
    ];
  });
}

function entryProblems(entry, today) {
  if (!isObject(entry)) {
    return ['not a mapping'];
  }
  const extension = 'fix_available' in entry || 'expired_at' in entry;
  const problems = extension
    ? commonProblems(
        entry,
        EXTENSION_KEYS,
        ['id', 'statement', 'reviewed', 'fix_available', 'expired_at'],
        today,
      )
    : commonProblems(entry, FALSE_POSITIVE_KEYS, ['id', 'statement', 'reviewed', 'ends'], today);
  if ('statement' in entry && !isText(entry.statement)) {
    problems.push('"statement" is empty');
  }
  if (!('paths' in entry) && !('purls' in entry)) {
    problems.push('neither "paths" nor "purls": the entry would match the CVE in every package');
  }
  if ('paths' in entry && !isTextList(entry.paths)) {
    problems.push('"paths" is not a list of paths');
  }
  if ('purls' in entry) {
    if (!isTextList(entry.purls)) {
      problems.push('"purls" is not a list of package URLs');
    } else {
      for (const purl of entry.purls.filter((purl) => !VERSIONED_PURL.test(purl))) {
        problems.push(`"purls" entry ${purl} has no version: it would match every version`);
      }
    }
  }
  if (extension) {
    problems.push(...extensionProblems(entry, today));
  } else if ('ends' in entry && !isText(entry.ends)) {
    problems.push('"ends" is empty');
  }
  return problems;
}

const isTextList = (value) => Array.isArray(value) && value.length > 0 && value.every(isText);

function extensionProblems(entry, today) {
  const problems = [];
  const fixAvailable = isDate(entry.fix_available) ? entry.fix_available : undefined;
  const expiredAt = isDate(entry.expired_at) ? entry.expired_at : undefined;
  if ('fix_available' in entry && !fixAvailable) {
    problems.push('"fix_available" is not a date YYYY-MM-DD');
  }
  if ('expired_at' in entry && !expiredAt) {
    problems.push('"expired_at" is not a date YYYY-MM-DD');
  }
  if (fixAvailable && fixAvailable > today) {
    problems.push('"fix_available" is in the future');
  }
  if (fixAvailable && expiredAt) {
    if (expiredAt <= fixAvailable) {
      problems.push('"expired_at" is not after "fix_available"');
    } else if (expiredAt > addDays(fixAvailable, EXTENSION_DAYS)) {
      problems.push(
        `"expired_at" is more than ${EXTENSION_DAYS} days after "fix_available" (the deadline of §2.10)`,
      );
    }
  }
  if (isText(entry.statement) && !URL.test(entry.statement)) {
    problems.push('"statement" has no URL of the source of "fix_available"');
  }
  return problems;
}

/**
 * The command line: writes the policy of an image.
 * @param {string[]} args `<service> <output.rego>`
 * @param {string} [root] the repository root
 * @param {(text: string) => void} [err]
 * @returns {number} the exit code: 0 written, 2 wrong usage
 */
export function main(
  args,
  root = join(fileURLToPath(import.meta.url), '..', '..'),
  err = (text) => process.stderr.write(text),
) {
  const [service, output] = args;
  if (args.length !== 2 || !SERVICES.includes(service)) {
    err(`Usage: node scripts/trivy-policy.js <${SERVICES.join('|')}> <output.rego>\n`);
    return 2;
  }
  writeFileSync(output, policy(service, root));
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
