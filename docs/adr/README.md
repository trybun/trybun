# Architecture Decision Records

Significant technical decisions of Trybun, in the [MADR](https://adr.github.io/madr/) format. Rules: [`docs/spec/02-agent-rules.md`](../spec/02-agent-rules.md) §2.14.

- File name: `NNNN-short-title.md` (sequential number, kebab-case).
- Status: `proposed`, `accepted` or `superseded by NNNN`.
- ADRs are never deleted; a changed decision gets a new ADR that supersedes the old one.

## Index

| No. | Title | Status |
|---|---|---|
| [0001](0001-github-identity-of-ai-agents.md) | GitHub identity of AI agents | superseded by 0005 |
| [0002](0002-technology-stack.md) | Technology stack | proposed |
| [0003](0003-module-system-and-server-bundling.md) | Module system and server bundling | proposed |
| [0004](0004-authjs-version-and-session-strategy.md) | Auth.js version and session strategy | proposed |
| [0005](0005-github-app-as-agent-identity.md) | GitHub App as the identity of AI agents | superseded by [0011](0011-maintainer-account-and-workflow-approval.md) |
| [0006](0006-release-pipeline.md) | Release pipeline | proposed |
| [0007](0007-throttler-storage-on-nestjs-12.md) | Rate-limit storage on NestJS 12 | proposed |
| [0008](0008-attachment-serving.md) | Attachment serving | accepted |
| [0009](0009-invitation-flow.md) | Invitation flow | accepted |
| [0010](0010-client-message-namespaces.md) | Texts in the browser by route | accepted |
| [0011](0011-maintainer-account-and-workflow-approval.md) | The maintainer's account for AI agents and approval by workflow | accepted |
| [0012](0012-web-component-tests.md) | Component tests of the web application in jsdom | accepted |
| [0013](0013-current-time-in-abilities.md) | The current time in the abilities | accepted |
| [0014](0014-not-found-title-through-metadata.md) | The tab title of the not-found page through the metadata of the page | accepted |
| [0015](0015-page-titles-through-absolute-metadata.md) | The tab title of every page through `title.absolute` of one helper | accepted |
| [0016](0016-form-errors-through-focus.md) | Form errors read through focus, not live regions | accepted |
| [0017](0017-browser-errors-fail-e2e-tests.md) | Browser errors and message errors fail the E2E tests | accepted |
| [0018](0018-dimming-of-buttons-that-take-no-press.md) | Buttons that take no press are dimmed to 80 % | accepted |
| [0019](0019-feedback-of-try-again.md) | Try again keeps its alert, shows it is under way and moves the focus when it succeeds | accepted |
| [0020](0020-a-list-that-could-not-be-refreshed.md) | A list whose read again fails keeps its records and says it may be out of date | accepted |
| [0021](0021-empty-lists-and-views.md) | An empty list or view is one `Empty` with three uses | accepted |
| [0022](0022-skeletons-of-route-loads.md) | A page that reads data shows a skeleton while its route loads | accepted |
| [0023](0023-show-more-pending.md) | Show more keeps its label and its alert while it reads a page | accepted |
| [0024](0024-skip-link-and-temporary-focus.md) | The skip link focuses the main content for a moment, and no container keeps a tabindex | accepted |
| [0025](0025-undo-toast-stays-until-acted-on.md) | The Undo toast stays until the person acts on it | accepted; in part superseded by [0028](0028-kinds-of-removal.md), [0029](0029-save-on-selection-without-undo.md) and [0030](0030-feedback-and-focus-after-an-action.md) once accepted |
| [0026](0026-ticket-changes-are-queued-not-held.md) | The changes of a ticket are queued, and no field waits | accepted; in part superseded by [0029](0029-save-on-selection-without-undo.md) once accepted |
| [0027](0027-success-messages-only-where-the-outcome-is-not-visible.md) | A success message only where the outcome is not visible | accepted; in part superseded by [0030](0030-feedback-and-focus-after-an-action.md) once accepted |
| [0028](0028-kinds-of-removal.md) | Undo replaces a confirmation only where the inverse restores everything | proposed |
| [0029](0029-save-on-selection-without-undo.md) | A choice that saves on selection is its own way back, and every record queues its changes | proposed |
| [0030](0030-feedback-and-focus-after-an-action.md) | Feedback and focus after an action follow what the person can see | proposed |
