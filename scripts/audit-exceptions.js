// Audit of the accepted findings of the daily image scan (§2.10, `.github/workflows/image-scan.yml`).
//
// `extract` runs in each scan job, per service and slot: it keeps from the Trivy JSON report only
// what the audit needs – the suppressed findings (TRIVY_SHOW_SUPPRESSED), whose entries are public
// in `.trivy/` anyway – and the job uploads that as its artifact. Trybun is a public repository:
// anyone signed in to GitHub can download the artifacts of its runs, while the code scanning alerts
// of the findings that are not accepted are visible to maintainers only (maintainer, 2026-12-04,
// on #644). A slot without an image writes a marker instead, so the audit knows the slot is
// complete. No dependencies: the scan job runs it without installing packages.
// Usage:
//   node scripts/audit-exceptions.js extract <service> <slot> <image> <report.json> <out.json>
//     an empty <image> means the slot has no image: the marker is written and <report.json> is
//     not read
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SERVICES } from './trivy-policy.js';

/** The slots of the daily scan: the image built from `main` and the two supported series. */
export const SLOTS = ['main', 'current', 'previous'];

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

/**
 * @param {string[]} args
 * @param {{ err?: (text: string) => void }} [io]
 * @returns {number} the exit code
 */
export function main(args, io = {}) {
  const { err = (text) => process.stderr.write(text) } = io;
  const [command, service, slot, image, reportPath, out] = args;
  if (
    command !== 'extract' ||
    args.length !== 6 ||
    !SERVICES.includes(service) ||
    !SLOTS.includes(slot) ||
    !out
  ) {
    err(
      `Usage: node scripts/audit-exceptions.js extract <${SERVICES.join('|')}> <${SLOTS.join('|')}> <image> <report.json> <out.json>\n`,
    );
    return 2;
  }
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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
