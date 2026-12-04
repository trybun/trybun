# Accepted risks of the image scans end by their kind, not by a 30-day date

| | |
|---|---|
| Status | `draft` |
| Created | 2026-12-04 |
| Plan task | – (decision of #644) |
| System specification sections | §2.10, §15.4 |
| Related issues / PRs | #644, #480, #481, #638, #641, #646, #655 |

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
- **The 7-day rule.** §2.10 says how an accepted finding relates to it: "accepted, deadline not started" or "accepted with an extension", never "met".
- **The three entries** move to the new form before 2026-12-31.

## Non-goals

- Gating on findings below `CRITICAL`: unchanged.
- The npm advisory exceptions of §2.10: unchanged.
- Hiding every finding without a fix (`--ignore-unfixed`): rejected on #644, because it drops the decision per finding.
- Replacing Trivy.

## Proposed change

1. **"No fix yet" and "will not be fixed"** are listed in a Rego policy that the release scan and the daily image scan pass to Trivy (`ignore-policy` of trivy-action). Each entry names one CVE and one package, with the reason and the evidence as a comment. The rule ignores the pair only while Trivy reports it without a fix: `Status` is `affected`, `will_not_fix` or `fix_deferred`, and `FixedVersion` is empty. Requiring both makes a renamed field fail closed (Q4).
2. **"False positive" and "not affected"** stay in `.trivyignore.yaml`, scoped by `paths` or `purls`, without `expired_at`. Each entry says what change of the image ends it.
3. **Review**: every entry carries `reviewed: <date>`; the daily image scan reports reviews older than 30 days in its tracking issue, without blocking (Q1).
4. **Stale entries**: the daily image scan reports an entry of `.trivyignore.yaml` that suppressed nothing, an unknown key, and a purl without a version (Q2).
5. **KEV**: the release scan and the daily image scan fail when a suppressed finding is in CISA's KEV feed, and fail closed when the feed cannot be read or validated (Q3).
6. **Guarding the Rego rule**: a CI test runs the pinned Trivy binary with the policy on a saved real report on every change of either (Q4).
7. **§2.10** states the kinds, how each ends, the review, the KEV rule, and how an accepted finding relates to the 7-day rule. **§15.4** replaces "unless it is an accepted risk with an expiry date" with a reference to the accepted risks of §2.10 and names the policy file next to `.trivyignore.yaml`.
8. **Migration**:
   - CVE-2026-6653 moves to the policy.
   - CVE-2025-68121 and CVE-2026-137199 lose `expired_at`. Their end stays tied to #646 and #638.

## Changes to the system specification

| Section | Change |
|---|---|
| §2.10 | Accepted vulnerabilities of an image: kinds, how each ends, review, KEV, relation to the 7-day rule |
| §15.4 | Release gate and daily image scan: accepted risks of §2.10, the policy file next to `.trivyignore.yaml` |

New or changed glossary terms: none.

## Open questions

Implementation must not start until every question has an answer. Each question was answered after a practice review; the findings and options stay below the answer.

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
2. **False-positive entry**: `.trivyignore.yaml` without `expired_at`, OpenVEX `not_affected`, or another form? How is a stale entry found? — **Answer (maintainer, 2026-12-04): option (a).** An entry of `.trivyignore.yaml` without `expired_at`, scoped by `paths` or a versioned purl; the daily image scan reports an entry that suppressed nothing, an unknown key and a purl without a version.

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
   - The feed `known_exploited_vulnerabilities.json` has a JSON schema (`catalogVersion`, `dateReleased`, `count`, `vulnerabilities`) and a CC0 mirror, `cisagov/kev-data`. CISA updates it on weekdays.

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
   - A rule that also requires `input.Status in {"affected", "will_not_fix", "fix_deferred"}` fails closed in the same case: nothing hidden, the gate stops. It hides the same findings as before on the real report.
   - Trivy's input schema has changed only by additions since 2023. Trivy runs the policy as Rego v0, with `import rego.v1` allowed.

   **Options.**
   - (a) A test in CI with the pinned Trivy binary, run on every change of the policy or of the Trivy version. It runs `trivy convert --ignore-policy` on a saved real report as fixture and asserts both what is hidden and what is reported, so it also catches the fail-open case.
   - (b) `opa test` unit tests of the rule. This is established for OPA policies, but it does not exercise how Trivy builds its input, so it cannot replace (a).
   - (c) Both.

   **Also found.** trivy-action v0.36.0 defaults to Trivy v0.70.0, and Dependabot updates the action but not its `version:` input. How the pinned Trivy version is kept current is outside this change, but the test of (a) must run with the version the workflows use.

## Acceptance criteria

- [ ] The release scan and the daily image scan apply the policy; a finding with a fixed version is never hidden by it (test).
- [ ] The three entries are migrated before 2026-12-31; no entry of `.trivyignore.yaml` has an `expired_at` that a kind does not need.
- [ ] Review, KEV and the update guard work as Q1–Q4 decide.
- [ ] §2.10 and §15.4 are updated in the same pull request (Rule 8).
- [ ] Works on phone, tablet and desktop (Rule 9): not applicable (no user interface).
- [ ] User documentation and product tour: not applicable (maintainer process only).

## Changelog

- 2026-12-04 – Created; Q1–Q4 answered by the maintainer.
