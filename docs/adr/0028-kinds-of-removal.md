# 0028 – Undo replaces a confirmation only where the inverse restores everything

- Status: accepted
- Date: 2026-12-16
- Deciders: the maintainer (`@dtk7c2`), who chose rule B on 2026-12-16 ([decisions on #783](https://github.com/trybun/trybun/issues/783#issuecomment-7769828871)) and, the same day, moved the removal of an organization member and of an organization's project to B2 and kept the warning of the last Project manager as an exception (decisions in the session, recorded in the [change specification](../../.ai/specs/2026-12-16-user-situation-map-round-1.md))
- Specification: [§2.2](../spec/02-agent-rules.md#22-rule-2--minimum-number-of-user-steps-uxui), [§7.3](../spec/07-users-organizations-permissions.md#73-organizations), [§7.4](../spec/07-users-organizations-permissions.md#74-accounts-and-authentication), [§18.2](../spec/18-code-patterns.md#182-quick-reference), [§18.5](../spec/18-code-patterns.md#185-web-application)
- Issues: #783 (question B), #719
- Supersedes in part: [ADR 0025](0025-undo-toast-stays-until-acted-on.md) – the Undo of archiving a project or an organization and of removing a member from an organization

## Context and problem statement

Rule 2 gives the example "no confirmation dialogs for reversible actions (offer Undo instead)". It does not say when an action counts as reversible. The audit #783 found four patterns for one situation:

- an organization member was removed with Undo;
- a project member was removed after a confirmation;
- a domain and an organization's project were removed with neither;
- archiving was called irreversible in the Danger zone, but had Undo.

Several of these "reversible" actions lose something that their inverse does not bring back:

- removing a project member unassigns their open tickets (§7.4);
- archiving and deactivating revoke pending invitations (§7.4);
- removing an organization member removes them from the watchers of the organization's tickets (§7.3);
- removing an organization's project takes the project's tickets away from the members, and watchers without access are removed at the next notification (§6.7).

When does a removal get Undo, when a confirmation, and what does the confirmation say?

## Decision drivers

- **Primer Delete:** "Match the amount of friction to the blast radius. Use type-to-confirm for org-wide or repo-wide impact, a simple dialog for single resources, and no confirmation for reversible actions." Also: "Name what's affected and whether it's permanent", and label the confirm button with the action, never "Yes", "OK" or "Confirm".
- **NN/g** (Nielsen, 2018): a confirmation before "actions with serious consequences", none for "routine actions", and "go to great lengths to provide undo". A typed word only for "the most dangerous and rare actions".
- **GitLab Pajamas, Destructive actions:** a modal when "data will be lost permanently"; the object's name typed "when the action removes additional resources within"; no friction and no danger style where "the destructive action can easily be undone and no actual data is lost".
- **Carbon, Remove:** a confirmation is not required where "an 'undo' option is available"; the resource name typed for a high-impact deletion.
- **MoJ, Confirm an action:** use it when "the consequences of the action need to be called out to the user".
- **Raskin** (2007), "Never use a warning when you mean undo", the strongest voice for Undo. He also argues against typed confirmations.
- **Counter-example:** GitHub archives a repository after typing its name, against Primer's own rule for reversible actions.
- Rule 12: one pattern for the situation, exceptions only by a property of the place.

## Considered options

1. **Undo only where the inverse restores everything; otherwise a confirmation that names the loss.**
2. **Rule 2 read literally:** Undo for every reversible removal, a confirmation only for what cannot be reversed at all. Undo would then lose unassignments, revoked links and watch subscriptions without saying so.
3. **Confirm every removal** (Carbon's "generally recommended", GitHub). This interrupts routine removals, against Rule 2, Primer, NN/g and Raskin.

## Decision outcome

Option 1, chosen by the maintainer:

| Kind | Feedback | Opener and confirm style | Applies to |
|---|---|---|---|
| B1. The inverse restores everything | Undo (ADR 0025), no confirmation | default | a domain of an organization; revoking the Administrator role |
| B2. Reversible, but something is lost that the inverse cannot restore | a confirmation that names the loss, no Undo | destructive (the opener: amendment 1) | a project member (their open tickets are unassigned); an organization member with an e-mail address (they lose access to the organization's tickets and stop watching them); an organization's project (the organization's members lose access to its tickets); deactivating an account; revoking an invitation; Copy new link (the old link stops working); archiving a project or an organization (pending invitations are revoked) |
| B3. Irreversible | a confirmation | destructive (the opener: amendment 1) | a comment; an attachment; a redaction; an organization member without an e-mail address, who cannot be added back |
| B4. Irreversible, and it removes what is inside | a confirmation with the typed identifier | destructive (the opener: amendment 1) | a project (its key); an organization (its name) |

- The confirm button names the verb and the object: "Remove member", "Revoke invitation", "Archive project", "Delete comment". "Remove" is used where the thing still exists elsewhere, "Delete" where it is destroyed (Primer).
- A B1 removal says its outcome by the title of its Undo toast. After Undo, the restored state is said with "… restored" ("Domain acme.com restored").
- The Danger zone holds the actions with consequences for everyone using the record (archive, delete). It no longer describes them as "actions that cannot be undone".
- Unarchive stands in the banner of the archived record, for projects and organizations alike, where the read-only state is explained.
- Rule 2's example becomes: no confirmation dialogs for reversible actions where Undo restores everything (offer Undo instead); a change that loses what its inverse cannot restore is confirmed, naming the loss.
- **This supersedes** the parts of ADR 0025 that give Undo to archiving a project or an organization and to removing a member from an organization. The rest of ADR 0025 – the Undo toast that stays until it is acted on – stands.

### Consequences

- An archive, the removal of an organization member and the removal of an organization's project take one more step: a confirmation. In exchange, the person learns what is lost before it is lost.
- Two removals keep Undo. If a later change gives one of them a loss, it moves to B2; the table is the place to check.
- Revoking the Administrator role was checked against §7.4: a person cannot revoke their own role, and the last Administrator cannot lose it (`409 user.last_administrator`), so the action is not offered then. Grant restores the role in full.
- A domain was checked against §7.3: "adding or removing a domain later never moves existing users", and an invitation keeps the organization it matched.
- The migration is listed in the specification and in task S1-22 of the implementation plan.

## Pros and cons of the other options

- **2: Rule 2 read literally.**
  - Good, because it never interrupts.
  - Bad, because Undo would not bring back unassigned tickets, revoked links, watch subscriptions or sessions. The person would not learn this.
- **3: confirm every removal.**
  - Good, because it is simple to state.
  - Bad, because people learn to dismiss confirmations of routine actions out of habit (Primer, NN/g). That removes the protection where it matters.

## Amendment 1 – the style of the opener (S1-22 PR 2)

- Status: accepted
- Date: 2026-12-17
- Deciders: the maintainer, who accepted question 23 of the [specification of the map](../../.ai/specs/2026-12-16-user-situation-map-round-1.md) on 2026-12-17, on the research of its [note, §13](../../.ai/specs/research/2026-12-16-user-situation-map-round-1.md), and accepted this amendment after the QA of #785 on 2026-12-17

**Correction.** The table gave B2–B4 a destructive opener, read as the filled red `destructive` of `Button`. No design system checked fills a repeated row action with red:

- GitLab Pajamas (Button, 2026-11) asks for the default variant "in a long list of items where each contains a destructive action": "too many danger actions in a single view can flip the intended hierarchy". Its `danger` variant is for the final confirmation.
- Primer puts high-impact deletions in a Danger zone and keeps low-impact ones inline or in a menu. Its `danger` button is red text on the neutral background.
- Carbon (Button, 2026-10) uses a lower emphasis (`danger--tertiary`, `danger--ghost`) when the destructive action is one of several.
- GOV.UK and Atlassian keep every opener neutral and colour only the final confirmation.

**Decision.**

- An opener in a row or a menu is neutral. A menu item is `destructive`, as Deactivate in the account actions.
- An opener in the Danger zone (Archive, Delete project, Delete organization) uses a new `danger` variant of `Button`: red text and border on the neutral background, filled on hover (Primer's danger).
- The confirm button of B2–B4 is `destructive`.
- B1 is unchanged: no confirmation and a default opener.

