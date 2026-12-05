# Accepted risks of the image scans end by their kind, not by a 30-day date

| | |
|---|---|
| Status | `implemented` |
| Created | 2026-12-04 |
| Plan task | – (decision of #644) |
| System specification sections | §2.10, §15.4 |
| Related issues / PRs | #644, #678, #480, #481, #568, #638, #641, #646, #655 |

## Context

§2.10 lets a maintainer accept a vulnerability of an image in `.trivyignore.yaml` "with the affected package or path, its reason and an expiry date of at most 30 days, after which it blocks the release again and the daily image scan reports it as an alert, unless a human renews it".

In November 2026 that did not work as intended (#644):

- The entries for CVE-2026-6653 (#480) and CVE-2025-68121 (#481) expired on 2026-11-23.
- Trivy drops an entry from 00:00 UTC of its date, silently (`Prune` in `pkg/result/ignore.go`, no log line).
- Nobody acted on the alerts that followed, and every release stayed blocked until #641 (2026-12-01).
- For a finding without a fix (Debian `<no-dsa>`), each renewal has nothing new to decide.

All three entries of today expire on 2026-12-31:

| Entry | Image | Kind |
|---|---|---|
| CVE-2026-6653, `pkg:deb/debian/libxml2` | postgres | no fix yet: Debian `no-dsa` for trixie, which Trivy reports as status `affected` without `FixedVersion` |
| CVE-2025-68121, `usr/local/bin/gosu` | postgres 0.4 | false positive: gosu does not use crypto/tls. Trivy knows a fixed Go version, so this is not a "no fix" finding |
| CVE-2026-137199, `pkg:npm/cross-spawn@7.0.6` | server 0.4 | not affected: a Windows-only code path in a Linux image |

The practice review on #644 (issuecomment-7417586084) found that sources which do not derive from one another treat these kinds differently. Examples: GitLab's "fix unavailable" versus "will not be fixed", legacy FedRAMP's vendor dependency versus false positive, and CSAF and CycloneDX. The sources also agree that a remediation deadline counts from the release of a fix: NIST SP 800-53 SI-2(c), GitLab's SLA clock, PCI DSS 6.3.3.

The maintainer decided on #644 (issuecomment-7417586726) that an accepted risk ends by its kind. The local test of the Rego rule (issuecomment-7417751962) confirmed that it works on Trivy v0.76.0 and v0.77.0.

The npm advisories of §2.10 already end by an event: an `auditConfig.ignoreGhsas` entry "is removed as soon as a fixed version exists", and the daily advisory audit reports an entry that is no longer needed.

## Goals

- **No fix yet / will not be fixed.** An accepted finding of this kind holds while no fixed version is known. It returns by itself – blocking the release and raising the daily alert – as soon as Trivy knows a fix, and the 7-day rule of §2.10 starts then.
- **False positive / not affected.** An accepted finding of this kind has no date. It keeps its reason and evidence and ends when the image changes.
- **Review.** Every accepted finding has a recorded review.
- **KEV.** No finding listed in CISA's Known Exploited Vulnerabilities catalog is accepted (BOD 26-04 allows no waivers).
- **Fix available, not yet shippable.** A finding whose fix exists but cannot be released yet (e.g. the base image is not rebuilt) may be accepted for at most 7 days from the day the fix became available – the deadline of §2.10 – as a dated extension (Q5).
- **The 7-day rule.** §2.10 says how an accepted finding relates to it: a "no fix" or "false positive" entry is "accepted, deadline not started"; an extension is "accepted with an extension"; neither is "met".
- **The three entries** move to the new form before 2026-12-31.

## Non-goals

- Gating on findings below `CRITICAL`: unchanged.
- The npm advisory exceptions of §2.10: unchanged.
- Hiding every finding without a fix (`--ignore-unfixed`): rejected on #644, because it drops the decision per finding.
- Replacing Trivy.

## Proposed change

### Kinds of accepted finding

| Kind | Where | Holds while | Ends |
|---|---|---|---|
| **No fix yet / will not be fixed** | `.trivy/<service>/no-fix.json`, applied by the shared rule `.trivy/no-fix.rego` (see below) | Trivy reports the finding without a fix: `Status` is `affected`, `under_investigation`, `will_not_fix` or `fix_deferred` **and** `FixedVersion` is empty. Requiring both makes a renamed field fail closed (Q4). | by itself, when Trivy knows a fix: the finding blocks the release, raises the daily alert, and the 7-day rule of §2.10 starts |
| **False positive / not affected** | `.trivy/<service>/ignore.yaml`, without `expired_at`, scoped by `paths` or by a purl **with a version** | always | when the image changes: each entry names the change that ends it in `ends` (e.g. "the release without gosu, #646"); the stale-entry report shows when that has happened |
| **Fix available, extension** (Q5) | `.trivy/<service>/ignore.yaml`, with `expired_at` at most 7 days after the day the fix became available, and `fix_available: <date>` | until `expired_at` | at `expired_at` (Trivy then reports it again); it cannot be renewed past 7 days from `fix_available` |

Every entry applies to **one image** – the one it was assessed for (Q6) – and carries `reviewed: <date>` and a reason with its evidence. An entry of the policy **is** the record of "accepted, deadline not started"; an extension is the record of "accepted with an extension".

A critical finding with the status `end_of_life` fits no kind **on purpose** (Q8): the distribution release or the package is no longer supported, so no fix will come for anything in it. It blocks the release and raises the daily alert until the base image or the package is replaced – the KEV criteria tell agencies to remove an end-of-life product, and the project uses only supported base images. Any other status not listed above (e.g. `unknown`) is not accepted either.

### Validity of entries (Q7)

Entries reach `main` only through a pull request, so their shape is checked there: `scripts/release.spec.js` (run by CI on every pull request) fails on any entry that breaks this table, before it can suppress anything in a release.

| Kind | Required keys | Allowed keys | Rules |
|---|---|---|---|
| No fix (`no-fix.json`) | `id`, `purl`, `reviewed`, `reason` | the required ones only | `purl` has type, namespace and name only – no version, qualifiers or subpath – in the canonical form Trivy outputs (an npm scope percent-encoded: `pkg:npm/%40scope/name`) |
| False positive (`ignore.yaml`) | `id`, `statement`, `reviewed`, `ends`, and `paths` or `purls` | the required ones | every `purls` entry has a version; no `expired_at`, no `fix_available` |
| Extension (`ignore.yaml`) | `id`, `statement`, `reviewed`, `fix_available`, `expired_at`, and `paths` or `purls` | the required ones | `fix_available` is not in the future; `expired_at` is after `fix_available` and at most 7 days after it; `statement` contains the URL of the source of `fix_available` – the advisory or the publication of the fixed package (R5) |
| All | | | `id` is a CVE or GHSA ID; dates are valid `YYYY-MM-DD`; `reviewed` is not in the future; the file parses; an `ignore.yaml` has no entry without `paths` and `purls` (it would match the CVE in every package of the image); an entry may have both, and Trivy then requires both to match; two entries of one `ignore.yaml` do not have the same `id` and `statement` (the daily audit tells them apart by these) |

"Today" is the date in UTC, the time zone of CI, and today itself is allowed. The rules only look ahead – a date that is valid when a pull request merges stays valid – so they never fail an unrelated pull request later. A past `expired_at` is **not** a validity error: Trivy then reports the finding again, and the daily report lists the entry as stale; making it an error would fail every pull request on a date, the failure of November.

Changing `fix_available` of an existing extension needs the evidence of the new date in `statement`; the 7-day limit therefore rests on the URL the test requires and on the review of that pull request, which `.trivy/README.md` and §2.10 say.

The daily report keeps only the checks that depend on time or on the scanned images (overdue reviews, stale entries).

### Files per image and the shared rule (Q6)

Each image (`<service>`: `web`, `server`, `postgres`, `backup`) has its own directory `.trivy/<service>/`, which the scans of that image – every slot – use and no other image does:

- `ignore.yaml`: the Trivy ignore file of the image (false positives and extensions), with a header comment naming the image and pointing to §2.10. trivy-action accepts only one YAML ignore file per scan, so it holds every entry of that image. `.trivyignore.yaml` at the root is removed.
- `no-fix.json`: the "no fix" entries of the image, a JSON array:

  ```json
  [
    {
      "id": "CVE-2026-6653",
      "purl": "pkg:deb/debian/libxml2",
      "reviewed": "2026-12-04",
      "reason": "No fixed version in Debian 13 (no-dsa); reachable only with SQL access to the internal database."
    }
  ]
  ```

An image without entries has empty files (`[]`, and an `ignore.yaml` with no entries), so every scan passes both files the same way. JSON has no comments, so `.trivy/README.md` explains the layout, the kinds and the validity rules, and points to §2.10. A finding accepted for several images is listed in each of their files, with a reason that holds for that image: the price of the scope, accepted by the maintainer.

`.trivy/no-fix.rego` holds the rule once (Rego v0 module with `import rego.v1`, package `trivy`, rule `ignore`). Trivy loads exactly one policy file (`applyPolicy`, v0.76.0) and its input has no image, so before each scan the script `scripts/trivy-policy.js` writes the policy of the image to `$RUNNER_TEMP`: the shared rule followed by `accepted := ` and the content of `no-fix.json` (JSON is valid Rego). The workflows and the test of Q4 use the same script. The rule matches `VulnerabilityID` against `id`, and the type, namespace and name of `PkgIdentifier.PURL` – without version, qualifiers and subpath – against `purl`, plus the two "no fix" conditions above. A version is not part of `purl`: a package without a fix changes its version without gaining one, and the "no fix" conditions already end the entry when a fix exists. (Tested on Trivy v0.76.0 with the real report of `postgres:0.4` and the entries as a JSON literal in the module: libxml2 is hidden, a listed gosu finding with a fix stays reported.)

### How the scans run

Each scan of an image (release and daily, per service and slot) runs Trivy **once** with `severity: CRITICAL`, JSON output, the `ignore.yaml` of the image and the policy written for it, and with the step's `env: TRIVY_SHOW_SUPPRESSED: 'true'`. trivy-action has no input for it; without it Trivy's JSON writer drops `ExperimentalModifiedFindings` (`pkg/report/json.go`), and the KEV check and the stale-entry report would see nothing. (Tested on Trivy v0.76.0: without the variable the report holds 0 suppressed findings, with it or with `--show-suppressed` 1.) Trivy filters by severity before the ignore file and the policy, so the suppressed findings are the critical ones – the only ones that can be accepted.

Every further output is made from that JSON with `trivy convert --ignorefile ''` (same pinned binary, no new scan; the empty ignore file keeps a stray `.trivyignore` of the working directory from applying):

- **Release** (`release.yml`), per image job: the gate `trivy convert --exit-code 1`; then the KEV check (below). Both are required steps: a failure of either stops the release before anything is published.
- **Daily** (`image-scan.yml`), per service and slot: `trivy convert --format sarif` for code scanning (replacing `limit-severities-for-sarif` of trivy-action, `.ai/memory/releases.md`); then the suppressed findings of the JSON are uploaded as an artifact of the run (`scripts/audit-exceptions.js extract`; kept 1 day), as the **last step** of the job, so an artifact exists only for a scan job that succeeded (R3). A slot without an image uploads a marker instead (`{"service": …, "slot": …, "image": null}`), next to the empty SARIF it uploads today. Only the suppressed findings, because Trybun is a public repository: anyone signed in to GitHub can download the artifacts of its runs, while the code scanning alerts of the findings that are not accepted are visible to maintainers only (maintainer, 2026-12-04, on #644). The KEV check runs once, in `audit-exceptions` (below), so the feed is fetched once a day and a failure never stops the SARIF upload of a slot.

### KEV check (Q3)

- **Feed**: `https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json`; if it cannot be fetched after 3 attempts, the mirror `https://raw.githubusercontent.com/cisagov/kev-data/main/known_exploited_vulnerabilities.json`. Always fetched fresh in the run, never from a cache (the reason of `cache: false` in the release).
- **Validation**: required fields `catalogVersion`, `dateReleased`, `count`, `vulnerabilities`; `count` equals the number of entries and is above 0; `dateReleased` is not in the future and **not older than 14 days**. The 14 days are own reasoning: from 2026-06 to 2026-12 the mirror's largest gap between updates was 6 days (2026-07-01 → 07-07).
- **Match**: a suppressed finding (`ExperimentalModifiedFindings`, both sources) whose `VulnerabilityID` equals a `cveID` of the feed. A finding reported only by a GHSA ID cannot match; the check lists such findings in its output.
- **Failure**: a match, or a feed that cannot be read or validated, fails the step. The message names the CVE and the entry to remove, or the feed problem and that the release can be retried once the feed is back.

### Report of the daily scan (Q1, Q2)

The tracking issue follows the precedent of `advisory-audit.yml`:

- A new job `audit-exceptions` (permissions `contents: read`, `if: ${{ !cancelled() }}`) runs after all scans, also when one of them failed. It downloads their artifacts, reads the files of `.trivy/`, runs the KEV check on all suppressed findings, and writes a result file. A KEV match or a feed that cannot be read or validated fails the job, but the result file – with the KEV outcome: the CVE and its entry, or the feed problem – is written and uploaded first (`if: always()` on the upload); `report` shows that outcome and, when the file is missing or not valid, keeps the sections of the last run with a valid result and says so in the issue (R2; maintainer, 2026-12-05, on #684). A valid file holds only the lines that `scripts/audit-exceptions.js` writes, each matched as a whole: the lines come from a job that installs packages, so no other text may reach the issue (maintainer, 2026-12-05, on #684). When the file is missing or not valid although `audit-exceptions` succeeded, the run counts as failed, with the failed job *Report the scan (the result of the audit is missing or not valid)*: the issue opens or stays open as for any failed job, and `report` fails after keeping it (maintainer, 2026-12-05, on #684). When the body holds no valid sections of an earlier run (a new issue, or the body of the old title), there is nothing to keep, and the issue says instead that the state of the accepted findings is not known; the body then holds no sections, so the next such run says so too (maintainer, 2026-12-05, on #684). Kept sections without an entry are said to be so: that run reported no accepted finding that needs attention (maintainer, 2026-12-05, on #684). A run with a valid result after a state that is not known says its sections in a comment on an open issue, also when they are empty, since an edit of the body notifies no one; a closed issue only gets its body brought up to date by a run that passes with every section empty (maintainer, 2026-12-05, on #684). A run that passes with every section empty brings the body of an issue closed by hand up to date, without reopening it or commenting, so that a later failed audit keeps the sections of that run (maintainer, 2026-12-05, on #684). The failed jobs from the API are listed sorted, followed by the failure of `report` if any, so that the same failed jobs give the same body (maintainer, 2026-12-05, on #684). The body says what the run that wrote it says, and is rewritten whenever its text, apart from the link to the run, differs from the current one; this adds no comment, and a manual edit of the body is undone (maintainer, 2026-12-05, on #684). The job `report` – which still runs no repository code (#568) – writes the issue from that file, and treats a failed or skipped `audit-exceptions` as a failed run.
- The issue (renamed *Image scan on main*) stays open while a job failed **or** one of the sections below has entries. It comments when a section changes and closes when all are empty. The sections of the last run are kept in a hidden HTML comment in the issue body, from which `report` reads them to see what changed.
- **Overdue reviews**: an entry whose `reviewed` is older than 30 days.
- **Stale entries**: an entry that suppressed nothing in **any** slot of its image in the run. An image counts as complete when every slot has either its JSON or the marker of a slot without an image; a slot without an image counts as a scan that suppressed nothing. A missing artifact – a scan job that failed or was cancelled uploads none (R3) – makes the image incomplete, and an incomplete image reports no stale entry. An expired extension is reported here too.
- Attribution: Trivy records only the file and, for the ignore file, the `statement` of the entry that hid a finding – the first entry that matches (`pkg/result/ignore.go` of v0.76.0). So the job matches a suppressed finding to the entry Trivy chose, never by a copy of Trivy's matching: in `ignore.yaml` by `id` and `statement`, in `no-fix.json` by `id` and the package of its URL, the condition of `.trivy/no-fix.rego` (maintainer, 2026-12-04, on #644; re-implementing doublestar paths and package URLs with qualifiers was rejected for the risk of drifting from Trivy). A suppressed finding without its entry fails the audit.
- None of this blocks a release or hides a finding.

### Test of the policy (Q4)

A job `Trivy policy` in `ci.yml` runs on **every** pull request and on `main`, and is a required status check like the other jobs of `ci.yml` (R1): no path filter, so a Trivy update can never merge with it red. It runs the test `scripts/trivy-policy.spec.js` with Trivy from the image `aquasec/trivy:<version>@sha256:<digest>`, pinned by digest like every image of the repository (`scripts/check-supply-chain.js`); the test asserts that the tag of that image equals the `version:` of both `release.yml` and `image-scan.yml`, and that those two are the same. It writes the policy of each image with `scripts/trivy-policy.js` and runs `trivy convert --ignorefile '' --ignore-policy` on fixtures. The fixtures are **raw** reports – `trivy image -f json` of a real image without an ignore file or a policy, since `convert` never re-evaluates findings already suppressed – regenerated on each update of the pinned Trivy version where the image still exists; a case that no real report has (the same finding in a second image, an npm package with a scope) uses a fixture derived from a real one, marked as such. It asserts:

- what is hidden and what is reported;
- that a finding with a fixed version is never hidden;
- the renamed-field fixture (fail closed);
- that the same CVE in another package stays reported;
- that an entry of one image does not hide the same finding in another image's report;
- a finding with the status `end_of_life` is never hidden;
- a listed finding with the status `under_investigation` and no fix is hidden, one with the status `unknown` is reported;
- a `purl` with a percent-encoded npm scope matches.

It cannot test changes of trivy-db detection: `convert` reuses the fixture's `Status` and `FixedVersion`.

### Migration (before 2026-12-31)

| Entry | New form |
|---|---|
| CVE-2026-6653, libxml2 | `.trivy/postgres/no-fix.json`, `reviewed` of the day of the implementation |
| CVE-2025-68121, gosu | `.trivy/postgres/ignore.yaml`, false positive, `paths: [usr/local/bin/gosu]`, `ends: the release without gosu (#646)` |
| CVE-2026-137199, cross-spawn | `.trivy/server/ignore.yaml`, not affected, `purls: [pkg:npm/cross-spawn@7.0.6]`, `ends: the slot current moves to 0.5 (#638)` |

The other files of `.trivy/` start empty; `.trivyignore.yaml` is removed.

### Other places that change

- `ci.yml`: the job `Trivy policy` (R1), and the branch protection lists it as a required check.
- `scripts/trivy-policy.js`, `scripts/trivy-policy.spec.js` and its fixtures (new).
- `scripts/release.spec.js`: the test "give every accepted vulnerability a reason and an expiry date" becomes the validity check of Q7; the test of `trivyignores: .trivyignore.yaml` becomes one of the per-image files and the policy, and asserts `TRIVY_SHOW_SUPPRESSED: 'true'` on the scan step of both workflows.
- Header comments of `release.yml` (scan step), `image-scan.yml` and `.trivy/no-fix.rego`; `.trivy/README.md` (new).
- `README.md` (the paragraph of the daily image scan: no "accepted risk past its expiry date"; the new issue).
- `.ai/memory/releases.md` (the entries about `.trivyignore.yaml`, `expired_at` and `limit-severities-for-sarif`).

## Changes to the system specification

| Section | Change |
|---|---|
| §2.10 | Accepted vulnerabilities of an image: the three kinds, how each ends, review, KEV, relation to the 7-day rule ("accepted, deadline not started" / "accepted with an extension", never "met"); the row "Continuously on the main branch": the files per image in `.trivy/` in place of `.trivyignore.yaml`, and the sections of the tracking issue |
| §15.4 | Release gate: one JSON scan with the files of `.trivy/<service>/`, the gate and the KEV check as required steps; "unless it is an accepted risk with an expiry date" replaced by a reference to the accepted risks of §2.10. Daily image scan: SARIF converted from the JSON, the marker of a slot without an image, the job `audit-exceptions` with the KEV check, and the tracking issue that also stays open for overdue reviews and stale entries |

New or changed glossary terms: none.

## Open questions

Implementation must not start until every question has an answer. Each question was answered after a practice review; the findings and options stay below the answer. The base decision is on #644 (issuecomment-7417586726). The answers to Q1–Q8 were given by the maintainer in the session of 2026-12-04 and are confirmed by the merge of this specification (`.ai/specs/README.md`, flow step 2).

1. **Review**: how often, on which events, and how is it recorded? — **Answer (maintainer, 2026-12-04): option (a).** Every entry carries `reviewed: <date>`; the daily image scan reports an entry whose review is older than 30 days in its tracking issue, without blocking or hiding anything; a review is a PR that renews the date with what was checked.

   **What was found.**
   - **Intervals.** For the severity this project gates on (`CRITICAL`), independent sources agree on about a month:
     - GitLab allows an exception of only 30 days for severity 1 and reviews the exceptions due within two weeks every week (the handbook, read in its source);
     - legacy FedRAMP wants a vendor-dependency check-in "at least once a month";
     - CIS Controls v8 7.2 reviews the remediation strategy "monthly, or more frequent".
     
     Longer intervals apply to lower severities or to a whole process: GitLab allows up to 365 days for severity 3–4, Sourcegraph reassesses every 6 months, prowler reviewed about every 6 months (2026-07-31), PCI once a year. FedRAMP 2026 reviews only on events.
   - **Triggers other than time.** A fix appears (automated by the rule), the finding is listed in KEV (Q3), the image or its base changes, the vulnerable code becomes reachable (grafana/alloy-operator re-triages when `govulncheck` reports it).
   - **How it is recorded.** No repository found has a structured review field. Projects record a review through a PR that changes the file.
     - Review dates in comments go stale unnoticed: Wikid82/Charon #2119.
     - Projects that make the review visible use an expiry that blocks: SonarSource (about 2 weeks), ray ("a few weeks"), prowler (about 6 months, dates staggered), and ICTU/quality-time, whose daily job fails on a past date. That blocking expiry is what failed here in November.
     - Tested on Trivy v0.76.0: an unknown key such as `reviewed: 2026-12-04` is ignored by Trivy, so a review date can be a field of the entry.

   **Options.**
   - (a) Every entry carries `reviewed: <date>`, an entry of the Rego policy as data, an entry of `.trivyignore.yaml` as a field. The daily image scan reports an entry whose review is older than 30 days in its tracking issue, **without blocking** a release or hiding anything. A review is a PR that renews the date with what was checked: still no fix, not in KEV, no public exploit, still not reachable. This follows the 30-day practice for critical findings and keeps the review apart from the gate.
   - (b) The same with 90 or 180 days (prowler, Sourcegraph). Less work, but longer than any source allows for a critical finding.
   - (c) Events only (FedRAMP 2026), with no periodic review. The automated triggers cover a fix, KEV and a change of the image, but not a published exploit or a changed severity.
   - (d) A blocking review date (SonarSource, ICTU). Rejected: it is today's rule, which blocked every release in November.
   - That nothing records a review in a field today means (a) is partly own reasoning: the 30 days are practice, the non-blocking report is not.
2. **False-positive entry**: `.trivyignore.yaml` without `expired_at`, OpenVEX `not_affected`, or another form? How is a stale entry found? — **Answer (maintainer, 2026-12-04): option (a).** An entry of the ignore file (since Q6 the image's `ignore.yaml`) without `expired_at`, scoped by `paths` or a versioned purl; the daily image scan reports an entry that suppressed nothing; an unknown key and a purl without a version are, since Q7, rejected on the pull request.

   **What was found.**
   - **(i) An entry of `.trivyignore.yaml` without `expired_at`**, scoped by `paths` or by a `purls` entry with a version (gocd, prowler). Known failure modes, checked in the source or tested on v0.76.0:
     - A misspelled key is ignored silently, so `expird_at` makes the entry permanent (tested; also Trivy #10997).
     - A finding without a package URL matches every `purls` entry of its CVE (`matchPURL` returns true when the target is nil).
     - A purl without a version matches every future version.
   - **(ii) OpenVEX `not_affected`** with a justification, passed with `--vex` (grafana/alloy-operator, fleetdm, kubernetes-sigs/security-profiles-operator, Trivy's own images). It has `timestamp`/`last_updated` built in.
     - Against: it is experimental in Trivy.
     - With several sources, "a suppressing statement from any source wins regardless of the order and the timestamp" (discussion #11693, confirmed on v0.76.2).
     - OSPS Baseline OSPS-VM-04.02, which asks for VEX, applies only at maturity level 3.
   - **(iii) VEX as an attestation of the image** (`--vex oci`): bound to one tag or digest, used in practice only by Trivy itself.
   - **(iv) A Rego rule**: suppressed findings show only "Filtered by Rego", without a reason.
   - In every form, the SARIF output of the daily scan leaves suppressed findings out (Trivy PR #11563 for SARIF `suppressions` is open). The record of an accepted risk therefore has to live in the repository.
   - **Stale entries.** Trivy cannot report an entry that no longer matches (discussions #4390, #4324: "no plans"). Its maintainer suggests comparing the `--show-suppressed` JSON, which names the source of each suppressed finding, with the ignore file. OSV-Scanner warns about unused ignores natively.

   **Options.**
   - (a) **(i)**, with a check in the daily image scan. The scan writes the suppressed findings (`--show-suppressed`, the same output as Q3 (a)), and the check reports in the tracking issue:
     - an entry that suppressed nothing (stale: the image changed, as with gosu after #646);
     - an entry with an unknown key (a misspelling);
     - a `purls` entry without a version.
     
     This fits the project's single ignore file and the npm precedent, where the daily audit reports an unneeded exception.
   - (b) **(ii)**, an OpenVEX file in the repository passed with `--vex`, with the same stale check. Standard semantics and built-in timestamps. Against: experimental, the multi-source issue, and nothing in this project asks for level 3 of OSPS Baseline.
   - (c) **(i)** without a check. Rejected: the failure modes above would stay unnoticed.
3. **KEV**: how does CI make sure that no accepted finding is in KEV, and what happens when the feed cannot be read? — **Answer (maintainer, 2026-12-04): option (a).** The release scan and the daily image scan fail when a suppressed finding is in the feed, and fail closed when the feed cannot be read or validated.

   **What was found.** Trivy has no KEV data: no field in `DetectedVulnerability` (v0.76.0) or in trivy-db, and no KEV source among the vulnerability sources of trivy-db (checked in the source). The trivy-db KEV pull request #217 has been open since 2022. In Trivy discussion #10706, users cross-check the CISA JSON feed against Trivy's JSON report with `jq`. Other tools:
   - Grype has `knownExploited` in its JSON since v0.92.0, but cannot yet fail a scan on it.
   - Docker Scout has `--only-cisa-kev --exit-code`.
   - GitLab approval policies have `known_exploited` and a choice of `enrichment_data_unavailable: block|ignore`, i.e. fail closed when the data is missing.
   - The feed `known_exploited_vulnerabilities.json` has a JSON schema (`catalogVersion`, `dateReleased`, `count`, `vulnerabilities`) and a CC0 mirror, `cisagov/kev-data`. The mirror's commits from June to December 2026 show gaps of up to 6 days between updates.

   **Options.**
   - (a) The release scan and the daily image scan also write the suppressed findings (`--show-suppressed`, JSON: `ExperimentalModifiedFindings`). A step fails when one of them is in the feed. When the feed cannot be read or fails validation (schema, `count`, age of `dateReleased`), the step fails closed. The daily scan matters because a CVE can join KEV after it was accepted. This was tested by a research agent with `trivy convert` and `jq` on a fixture.
   - (b) The check runs only in the daily scan, so a release is not held up by an outage of the feed. A finding that joins KEV between two daily runs then reaches a release unchecked.
   - (c) No automated check: a KEV look-up is part of the review (Q1). Against: it rests on a person, which is what failed in November.
   - Fail closed versus fail open on an outage of the feed is own reasoning, aligned with GitLab's `block` and Grype's refusal of a stale database. No Trivy practice was found.
4. **Rego across Trivy updates**: how is the rule tested when Dependabot updates the pinned Trivy version, and does a broken policy fail closed? — **Answer (maintainer, 2026-12-04): option (a).** A CI test with the pinned Trivy binary on every change of the policy or the Trivy version: `trivy convert --ignore-policy` on a saved real report, asserting what is hidden and what is reported.

   **Tested** (Trivy v0.76.0 and v0.77.0, `trivy convert` on a saved report; partly by a research agent, the rename case by hand):
   - A syntax error, a missing file, or a rule in Rego v1 syntax without `import rego.v1` stops the scan (fatal, exit 1).
   - A missing rule suppresses nothing. Both fail closed.
   - **A rule that tests only `object.get(input, "FixedVersion", "") == ""` fails open.** If Trivy renamed the field, every listed finding would be hidden, a fixed one included. On the real report of `postgres:0.4` with the fields renamed, the gosu finding, which has a fix, was hidden.
   - A rule that also requires `input.Status in {"affected", "will_not_fix", "fix_deferred"}` (the set tested before Q8 added `under_investigation`) fails closed in the same case: nothing hidden, the gate stops. It hides the same findings as before on the real report.
   - Trivy's input schema has changed only by additions since 2023. Trivy runs the policy as Rego v0, with `import rego.v1` allowed.

   **Options.**
   - (a) A test in CI with the pinned Trivy binary, run on every change of the policy or of the Trivy version. It runs `trivy convert --ignore-policy` on a saved real report as fixture and asserts both what is hidden and what is reported, so it also catches the fail-open case.
   - (b) `opa test` unit tests of the rule. This is established for OPA policies, but it does not exercise how Trivy builds its input, so it cannot replace (a).
   - (c) Both.

   **Also found.** trivy-action v0.36.0 defaults to Trivy v0.70.0, and Dependabot updates the action but not its `version:` input. How the pinned Trivy version is kept current is outside this change, but the test of (a) must run with the version the workflows use.

5. **Fix available, not yet shippable**: may a finding whose fix exists but cannot be released yet be accepted, and how? (review of #678, B2) — **Answer (maintainer, 2026-12-04):** yes, as a third kind: an entry of the image's `ignore.yaml` (originally proposed for `.trivyignore.yaml`, before Q6) with `fix_available: <date>` and `expired_at` at most 7 days after it (the deadline of §2.10), a reason and `reviewed`; an extension past 7 days fails the pull request (Q7); §2.10 calls it "accepted with an extension". Without it, a finding whose fix cannot be released yet would block every release with no sanctioned way out, as in November. Practice: GitLab adds the length of an SLA extension to the due date and allows at most 30 days for severity 1; legacy FedRAMP keeps such findings open with a monthly check-in (review on #644). The limit of 7 days is the deadline this project already has, not a figure from those sources.
6. **Scope of an entry**: Trivy's Rego input has no image or target, and `.trivyignore.yaml` is shared by every image, so an entry accepted for one image also hides the same finding in the others (review of #678, M4). How is an entry limited to the images it was assessed for? — **Answer (maintainer, 2026-12-04): option (a).** Files per image in `.trivy/<service>/`, the shared rule assembled with the image's data before each scan.

   **What was found** (Trivy v0.76.0 source; tests by a research agent on Trivy 0.76.0; GitHub code search; vendor documentation):
   - The Rego input is the finding plus `Type`, without the image; a request to add it (Trivy discussion #7218) was answered with "use `path`… or VEX". `--ignore-policy` takes exactly one file (`applyPolicy`).
   - `paths` of an ignore file is also matched against the scan target, which for OS packages contains the image reference – undocumented, dependent on the exact reference string, and not for language packages.
   - VEX can scope a statement to an image (product `pkg:oci/…`, subcomponent the package; documented, used by Trivy for its own images), but Trivy suppresses only `not_affected` and `fixed`, so it cannot hold the "no fix" kind, and the maintainer chose the ignore file for false positives (Q2).
   - trivy-action accepts one YAML ignore file per scan.
   - Real repositories with several images most often keep one ignore file per image, chosen by the matrix: apache/iceberg (`trivyignores: ${{ matrix.trivyignores }}`), web3signer, capella-collab-manager, LanternOps/breeze ("Do not reuse this file for any other image's scan"), BlueSpice-containers. Others share one file (prowler, SonarSource docker-sonarqube).
   - Vendors offer an image scope next to global entries: GitLab's `vulnerability-allowlist.yml` ("`images` block allows you to specify CVE IDs for each container image independently"), Anchore policy mappings, AWS Inspector filters, Harbor allowlists per project.
   - Criticism: a shared list hides the same finding in other images (trivy-operator discussion #2530; file headers of breeze, FileHolder); per-image files duplicate shared entries without keeping them in step (BlueSpice). No comparison of the two was found.

   **Options.**
   - (a) Files per image, chosen by the matrix; the shared rule assembled with the image's data. The most common pattern in real repositories; one rule; duplication only for a finding accepted in several images.
   - (b) One source with an `images` field per entry (the GitLab model), from which a step writes the files of each image. No duplication, but code that generates the files and its tests.
   - (c) Shared files, with a reason that covers every image with the package. Rejected: it accepts findings nobody assessed, the reason `--ignore-unfixed` was rejected.
   - (d) `paths` against the image reference, or VEX per image. Rejected: undocumented and partial, or unable to hold the "no fix" kind.

7. **When is the shape of an entry checked?** (re-review of #678, N3) An entry with `fix_available` but no `expired_at` hides a finding with a fix for ever; an entry without `paths` and `purls` matches the CVE in every package of the image; unknown keys of `no-fix.json` went unchecked; and the daily report found all of these only after the merge, while the entry already applied in releases. — **Answer (maintainer, 2026-12-04):** on every pull request, by `scripts/release.spec.js` with the table of "Validity of entries"; the daily section *Malformed entries* is dropped as redundant. The precedent is the existing test of `.trivyignore.yaml` in `scripts/release.spec.js`, which already fails a pull request whose entry has no reason or no expiry date.
8. **Statuses outside the kinds**: a critical finding without a fix and with the status `under_investigation` or `end_of_life` fit no kind and would block with no sanctioned path (re-review of #678, m7). — **Answer (maintainer, 2026-12-04):** `under_investigation` – the vendor has not decided, in practice "no fix yet" – joins the "no fix" kind; `end_of_life` blocks on purpose and is ended by replacing the base image or the package. Basis: NIST SP 800-40r4 names an unsupported product as a case where a patch "will never be released"; the KEV criteria tell agencies to remove an end-of-life product; the project uses only supported base images. No practice review was made for this question; the answer rests on those sources and on own reasoning.

## Acceptance criteria

Each criterion has a test or a check in CI unless it says otherwise.

- [x] **Test of the policy (Q4, R1)**: the job `Trivy policy` of `ci.yml` runs on every pull request, is a required status check, and uses the Trivy image pinned by digest whose tag equals the `version:` of both workflows.
- [x] **No fix yet (policy)**: the release scan and the daily image scan apply the policy; the test of Q4 passes with the pinned Trivy, including a fixed finding that stays reported, the renamed-field fixture, and the same CVE in another package.
- [x] **Validity (Q7)**: `scripts/release.spec.js` fails a pull request with an entry that breaks the table of "Validity of entries" – one case per rule, including `fix_available` without `expired_at`, an entry without `paths` and `purls`, an unknown key of `no-fix.json`, a `purls` entry without a version, and a false positive without `ends`.
- [x] **Suppressed findings**: `scripts/release.spec.js` asserts `TRIVY_SHOW_SUPPRESSED: 'true'` on the scan step of both workflows.
- [x] **Extension (Q5)**: an entry with `fix_available` and an `expired_at` at most 7 days later is accepted; one with a later `expired_at`, an `expired_at` not after `fix_available`, or a `statement` without a URL fails the pull request (Q7, R5); a past `expired_at` does not.
- [x] **Daily report on failure**: when `audit-exceptions` fails (KEV match or feed), its result file is still uploaded and the issue shows the KEV outcome; a missing or not valid result file keeps the sections of the last run with a valid result and says so in the issue (that they have no entry, when so), or, with no previous sections, says that the state of the accepted findings is not known, on every such run, and the first run with a valid result after that says so in a comment on an open issue; when `audit-exceptions` succeeded it counts as a failed job of `report`, which opens or keeps the issue and fails (R2).
- [x] **Review (Q1)**: an entry with `reviewed` older than 30 days appears in the section *Overdue reviews* of the tracking issue, and the scans stay green (test of the script with fixtures).
- [x] **Stale entries (Q2)**: an entry of either file that suppressed nothing in any slot of its image is reported; a slot without an image (marker) counts as complete; a failed scan job or a missing artifact makes the image incomplete and reports no stale entry (tests of the script).
- [x] **KEV (Q3)**: the release (per image job) and the daily image scan (`audit-exceptions`) fail on a suppressed finding listed in the feed, and on a feed that cannot be read, fails validation, or is older than 14 days (tests of the check with fixtures of the feed).
- [x] **Tracking issue**: it opens or stays open for a failed job or a non-empty section, comments when a section changes, closes when all are empty; a failed or skipped `audit-exceptions` counts as a failed run; the job that writes it runs no repository code (#568, existing test kept).
- [x] **7-day rule**: §2.10 says "accepted, deadline not started" for the policy and false positives, "accepted with an extension" for extensions, and never "met" (review of the text).
- [x] **End of life (Q8)**: a critical finding with the status `end_of_life` is never hidden (test of Q4).
- [x] **Scope (Q6)**: each scan uses only the files of its image; the test of Q4 shows that an entry of one image does not hide the same finding in another image's report.
- [x] **Migration**: the three entries have the forms of the table above before 2026-12-31; `.trivyignore.yaml` is removed; no entry has the old 30-day form.
- [x] §2.10, §15.4, README, the workflow comments and `.ai/memory/releases.md` are updated in the same pull request (Rule 8).
- [x] Works on phone, tablet and desktop (Rule 9): not applicable (no user interface).
- [x] User documentation and product tour: not applicable (maintainer process only).

## Changelog

- 2026-12-04 – Created; Q1–Q4 answered by the maintainer.
- 2026-12-04 – After the review on #678: the third kind (Q5), the scan pipeline, the KEV feed and its validation, the report job and tracking issue, the policy format, testable acceptance criteria; Q6 (scope) added.
- 2026-12-04 – Q6 answered: files per image in `.trivy/<service>/`, the shared rule assembled with the image's data.
- 2026-12-04 – After the re-review on #678: `TRIVY_SHOW_SUPPRESSED`, the marker of a slot without an image, validity of entries checked on the pull request (Q7), `under_investigation` accepted and `end_of_life` blocking (Q8), the KEV check of the daily scan in `audit-exceptions`, raw fixtures and `scripts/trivy-policy.js`, `.trivy/README.md`, `ends`.
- 2026-12-04 – After the third review on #678: the job `Trivy policy` as a required check with the Trivy image pinned by digest (R1), the result file of a failed `audit-exceptions` (R2), the artifact as the last step of a scan job (R3), UTC dates and a past `expired_at` not an error (R4), the source of `fix_available` in `statement` (R5), cases for `under_investigation` and `unknown` (R6).
- 2026-12-04 – Implementation, step A (#679): the files per image, the shared rule, the required job `Trivy policy`, the release with the KEV check and validity in `scripts/release.spec.js`.
- 2026-12-04 – Implementation, step B: the daily part – the suppressed findings as artifacts, the job `audit-exceptions`, the issue *Image scan on main*. Changed by the maintainer's decisions on #644: an artifact holds only the suppressed findings (public repository), and the audit matches a finding to its entry by what Trivy recorded (`id` and `statement`), with a new validity rule for that.
- 2026-12-05 – Review rounds 1–6 on #684 (maintainer's decisions): the allowlist of the result lines, a missing or not valid result as a failed job of `report`, the body rewritten whenever its text apart from the link to the run changes, the state not known without previous sections (no sections in the body then), the note of kept sections without an entry, the sections of the last run with a valid result, the body of an issue closed by hand brought up to date by a passing run, a comment on an open issue when the state becomes known, and the failed jobs from the API sorted, followed by the failure of `report`.
