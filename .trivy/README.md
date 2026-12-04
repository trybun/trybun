# Accepted findings of the image scans

A critical vulnerability in an image stops the release and opens an alert of the daily image scan ([§2.10](../docs/spec/02-agent-rules.md), [§15.4](../docs/spec/15-deployment.md)). A maintainer can accept a finding in this folder, through a pull request, in one of three kinds. Each kind ends in its own way; none is renewed by date.

| Kind | File | Holds while | Ends |
|---|---|---|---|
| **No fix yet / will not be fixed** | `<service>/no-fix.json` | Trivy reports the finding with the status `affected`, `under_investigation`, `will_not_fix` or `fix_deferred` **and** no fixed version | by itself, when Trivy knows a fix: the finding blocks the release again, and the 7-day deadline of §2.10 starts |
| **False positive / not affected** | `<service>/ignore.yaml`, without `expired_at` | always | when the image changes; `ends` names that change |
| **Fix available, extension** | `<service>/ignore.yaml`, with `fix_available` and `expired_at` | until `expired_at`, at most 7 days after `fix_available` | at `expired_at`; it cannot be renewed past 7 days from `fix_available` |

A finding listed in CISA's Known Exploited Vulnerabilities catalog is never accepted: the release fails on it (`scripts/kev.js`), and the daily image scan reports it. A finding with the status `end_of_life` (or any other status not listed) is never accepted as a finding without a fix, on purpose: replace the base image or the package. An entry of `ignore.yaml` hides its finding whatever the status, so a false positive or an extension rests on the review of its pull request.

## Files

Each image has its own folder – `web`, `server`, `postgres`, `backup` – used by every scan of that image and by no other. A finding accepted for several images is listed in each of their files, with a reason that holds for that image.

- `no-fix.json`: a JSON array of entries `{ "id", "purl", "reviewed", "reason" }`. `purl` is the package without version, qualifiers or subpath, as Trivy outputs it (an npm scope as `%40`: `pkg:npm/%40scope/name`).
- `ignore.yaml`: the Trivy ignore file of the image (`vulnerabilities:`; `[]` when it has none). An entry has `id`, `statement`, `reviewed`, `paths` or `purls` (a `purls` entry always with a version), and either `ends` (false positive) or `fix_available` and `expired_at` (extension). The `statement` of an extension contains the URL of the source of `fix_available` – the advisory or the publication of the fixed package; a change of `fix_available` needs the evidence of the new date.
- `no-fix.rego`: the shared rule. Trivy loads one policy file and its input has no image, so before each scan `node scripts/trivy-policy.js <service> <output>` writes the rule followed by the entries of the image.

`reviewed` is the date of the last review of the entry: still no fix (or still not affected), not in KEV, no public exploit, still not reachable. A review is a pull request that renews the date and says what was checked.

## Daily report

The daily image scan (`.github/workflows/image-scan.yml`) audits these files once a day (`scripts/audit-exceptions.js`, job `audit-exceptions`) and lists what needs a pull request in the tracking issue "Image scan on main":

- **KEV check**: an accepted finding in CISA's Known Exploited Vulnerabilities catalog – remove its entry and fix the finding; or a catalog that cannot be used.
- **Overdue reviews**: an entry whose `reviewed` is more than 30 days ago.
- **Stale entries**: an entry that hid nothing in any slot of its image (`main`, `current`, `previous`), and an extension whose `expired_at` has begun – remove it. An image is checked only when every slot left the artifact of its scan.

Trivy records with each suppressed finding the file and, for `ignore.yaml`, the `statement` of the entry that hid it (the first entry that matches). So the audit matches a finding to the `ignore.yaml` entry with its `id` and `statement`, and to the `no-fix.json` entry with its `id` and the package of its URL, as `no-fix.rego` does. Two entries of one `ignore.yaml` with the same `id` must have different statements.

## Checks

- `scripts/release.spec.js` (every pull request) fails on an entry that breaks the rules above: unknown or missing keys, an ID that is not a CVE or GHSA, a date that is not valid or a `reviewed` or `fix_available` in the future, an entry without `paths` and `purls`, a `purls` entry without a version, an extension longer than 7 days or without the URL of its source, two entries of one `ignore.yaml` with the same `id` and `statement`. A past `expired_at` is not an error: Trivy then reports the finding again.
- `scripts/trivy-policy.spec.js` (job "Trivy policy" of `ci.yml`, every pull request) applies the files to raw reports with the Trivy of `compose.tools.yaml`, and checks that the audit matches each suppressed finding to its entry, whose version must equal the `version:` of the scans in `release.yml` and `image-scan.yml`. Regenerate its fixtures (`scripts/fixtures/trivy-policy/`) with each update of Trivy.

Reproduce a scan locally:

```sh
node scripts/trivy-policy.js postgres /tmp/no-fix.rego
trivy image --scanners vuln --severity CRITICAL --show-suppressed \
  --ignorefile .trivy/postgres/ignore.yaml --ignore-policy /tmp/no-fix.rego ghcr.io/trybun/postgres:0.4
```
