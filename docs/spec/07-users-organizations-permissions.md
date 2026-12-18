# 07 – Users, organizations and permissions

## 7.1 Role principles

Following the convention of GitHub, GitLab and Jira, team roles are granted **per project**. The same person can hold different roles in different projects, e.g. Developer in one project and Project manager in another.

The **Administrator** role is the exception: it is global and applies to the whole system.

- Every account has exactly one **account kind** (`user.kind`): `team` or `end_user`. The kinds are mutually exclusive: a person is never an end user in one project and a team member in another. The kind decides the sign-in method and 2FA ([§7.4](#74-accounts-and-authentication)).
- A team member has access only to the projects they were added to, with a per-project role (`developer` or `project_manager`). The Administrator role is a flag of a team account.
- An end user has access to the projects of their organization plus the projects they were invited to personally ([§7.3](#73-organizations)). In all of these projects they have the End user role.
- Data that contradicts the account kind grants nothing: a team role counts only for a `team` account, the End user role only for an `end_user` account, and the Administrator flag only for a `team` account.
- Changing the account kind (e.g. a customer's employee joins the team) is an Administrator action. Converting to `team` removes the organization membership and personal project access and requires a team invitation flow (GitHub binding and 2FA, [§7.4](#74-accounts-and-authentication)); converting to `end_user` removes all team roles. The change is recorded in the audit log ([§13.5](13-non-functional.md)).

## 7.2 Roles

| Role | Code | Scope | Description |
|---|---|---|---|
| End user | `end_user` | project | Creates tickets, comments on tickets they can see ([§5.4](05-visibility-and-search.md)) |
| Developer | `developer` | project | Handles tickets, changes statuses, creates tasks |
| Project manager | `project_manager` | project | Performs triage, manages the roadmap and schedule, assigns work, manages project members and labels |
| Administrator | `admin` | global | Manages projects, organizations, accounts, roles, SLA policies, templates and integrations |

Roles are hierarchical: Project manager has all Developer permissions, and Administrator has all permissions of the other roles. The hierarchy applies to the team roles: actions the permission matrix gives only to end users (e.g. confirming the resolution of their own ticket) depend on the account kind and are not inherited by team members ([§7.5](#75-permission-matrix)).

"Team" in this specification means Developer, Project manager and Administrator.

## 7.3 Organizations

An organization represents a **customer company** (pattern: Zendesk, Jira Service Management). Organizations are **optional**: the system is fully functional without them.

| Field | Description |
|---|---|
| Name | Company name, 1–100 characters, unique case-insensitively across active and archived organizations |
| E-mail domains | E.g. `company.com`; users invited with an e-mail address in this domain are assigned to the organization automatically (rules below) |
| Projects | Projects the organization has access to (set by the Administrator) |
| Members | End users belonging to the organization |
| SLA policy | Optional SLA policy ([§9.3](09-sla.md)) |

Rules:

- An end user belongs to **at most one** organization. They may belong to none (e.g. an individual customer). Only the Administrator adds users to an organization, removes them or moves them to another one; every change is recorded in the audit log ([§13.5](13-non-functional.md)).
- **E-mail domains**:
  - each domain belongs to at most one organization, also while that organization is archived (`organization.domain_taken`); to reuse a domain, the Administrator removes it from the organization after unarchiving it, or deletes the organization,
  - a domain is stored lower-case in ASCII (an internationalized name in its punycode form) with at least two labels, without a wildcard, an `@` or a trailing dot; it matches an e-mail address **exactly** – `company.com` does not match `pl.company.com`, which is added as a domain of its own,
  - public mail domains (e.g. `gmail.com`, `outlook.com`) cannot be added (`organization.domain_public`): the blocklist is a vendored copy of a maintained MIT-licensed list of free mail domains, updated with the dependencies like the password blocklist ([§13.5](13-non-functional.md)); there is no online lookup,
  - domain matching is applied only when an account is created from an invitation – when the first invitation of a new address to a project with role `end_user` is issued – and only if the inviting project is among the organization's projects. The matched organization is stored on the invitation and applied on acceptance only if the organization is still active and still has the project; otherwise (no match, or the organization archived or the project removed meanwhile) the user is created without an organization and gets personal access to the inviting project. With an organization, the user gets no personal project membership – the project is reached through the organization. The inviting person is shown "This person will join the organization X" (PL: „Ta osoba dołączy do organizacji X”) before sending the invitation. An existing account never gets an organization by its domain,
  - adding or removing a domain later never moves existing users.
- **Changing a user's organization**: tickets stay with the organization in which they were created, because they are the company's data (the ticket's organization is a snapshot taken at creation, [§3.2](03-ticket-model.md)). After the change:
  - the user keeps read and comment access to the tickets they created with visibility `only_me` or `all_customers`, even if they no longer have access to the project; creating new tickets and every other change of their tickets (editing, attachments, visibility) require current access to the project,
  - the user keeps access to shared tickets of projects they still have access to,
  - tickets of the old organization with visibility `my_organization` – including those the user created – are no longer visible to them, and the user is removed from their watchers ([§6.7](06-comments-notifications.md)); watchers without access are removed when a notification is sent,
  - colleagues see a `my_organization` ticket only while they belong to the snapshot's organization, it is active, and they have access to the ticket's project,
  - nothing is migrated: visibility is evaluated on every request against the current membership and project access, so a change takes effect on the next request.
- **Archiving instead of deleting**: organizations and projects are not deleted but **archived**. Only organizations and projects without tickets can be deleted (`409 organization.not_empty`, `409 project.has_tickets`; a project that has ever had a ticket counts as having tickets, [§3.1](03-ticket-model.md)); an archived project is deleted only after it is unarchived, because deleting is a change (`project.archived`), while an archived organization can be deleted as it is. Deleting an organization removes its domains, project access and memberships, with an audit entry for each removed member; the members keep their accounts and their personal project access. Archiving and unarchiving are done by the Administrator and recorded in the audit log.
  - **Archived project**: read-only for every role, including the Administrator – all user-facing changes are rejected with the error code `project.archived`. It is hidden from navigation; members keep read access to the tickets they could see. SLA clocks stop and keep their state; integration tokens of the project are rejected; incoming GitHub events for it are ignored and logged; outgoing webhooks for it stop; pending invitations to it are revoked. Jobs required by law (GDPR anonymization and retention, [§13.2](13-non-functional.md)) still run.
  - **Archived organization**: read-only until it is unarchived – changes of its name, domains, projects and members are rejected with the error code `organization.archived`, except the removal of a membership caused by a change of the account (the kind change to `team`, anonymization). Its members keep their accounts and read access to the tickets they created, lose access granted through the organization – including their colleagues' `my_organization` tickets, which reappear on unarchiving – and cannot create tickets through it; `my_organization` is not offered and a sharing request does not widen to it ([§5.2](05-visibility-and-search.md)); its domains stay reserved and domain matching is off; pending invitations to it are revoked and new ones are rejected. The access of an organization to an archived project can be neither granted nor removed (`project.archived`).
  - Archiving is confirmed first, naming its loss: the pending invitations are revoked and do not come back on unarchiving ([§18 situation map](18-code-patterns.md#after-an-action-the-situation-map), B2). The Administrator can **unarchive** a project or organization in the banner of the archived record; it then works as before. Deleting an organization is confirmed by typing its name, as a project by typing its key (B4).
  - Removing a member from an organization is confirmed, naming what they lose: access to the organization's tickets and watching them (B2); a member without an e-mail address cannot be added again (B3). Removing the organization's access to a project is confirmed, naming the members' loss of access to its tickets (B2).
- Team members do not belong to customer organizations and see tickets of all organizations in their projects.
- A project can serve **many organizations**, and an organization can access **many projects**.
- Members of an organization automatically get access to all projects of the organization; no per-person access grants are needed.
- End users can `@mention` members of their own organization (if any) and the team members who take part in the ticket – its assignee and the team members who wrote a public comment on it that the author can read – not every team member of the project, so the fewest names of the team are disclosed. The mention suggestions contain only people who can currently see the ticket: those team members and, if the ticket's visibility includes them, members of the author's organization. Team members mention, in an internal note, the project's team members, and in a public comment also the requester and, for `my_organization` or `all_customers`, the members of the ticket's organization – never customers of other organizations ([§5.2](05-visibility-and-search.md#comment-audience)). A mention never grants access to a ticket.

### Users without an organization

- Get access to projects only through a personal invitation.
- See their own tickets and shared tickets ([§5.2](05-visibility-and-search.md)).
- Can choose visibility `only_me` or `all_customers` ([§5.1](05-visibility-and-search.md)).

### System without organizations

An organization exists when one exists in any state, because archived organizations still appear in ticket snapshots and filters. If no organization exists in the system (e.g. an internal deployment in one company), the UI hides all organization-related elements: the organization field and filter, the visibility option `my_organization` and the organization count on shared tickets. These elements appear automatically once the first organization is created, with no separate setting (Rule 2).

## 7.4 Accounts and authentication

- Authentication is handled by the identity provider **Keycloak** ([§14.2](14-architecture.md)). The system implements no password handling, 2FA or external login of its own. Password hashing is configured in Keycloak according to OWASP recommendations (Argon2, `hashAlgorithm(argon2)`).
- **Password policy** (Keycloak `passwordPolicy`, managed configuration, [§15.5](15-deployment.md)): at least 15 and at most 64 characters (spaces and any characters allowed), not the e-mail address or the user name, not in the blocklist of common passwords of the deployment package; no composition rules and no expiry (OWASP ASVS 5.0, NIST SP 800-63B). Keycloak checks it whenever a password is set – the first-run wizard, the acceptance of an invitation, password reset and change – so existing passwords stay valid until they are changed. The length rule is defined once more as `PASSWORD_MIN_LENGTH` and `PASSWORD_MAX_LENGTH` of `@trybun/contracts/users` for the forms of the web application; a test keeps both equal to the realm.
- **No open registration.** Accounts are created only by an invitation ([Invitations](#invitations)). The only exception is the first Administrator account, created in the first-run wizard ([§15.6](15-deployment.md)).
- **Team members** log in with GitHub (OAuth via Keycloak). This links the account to the GitHub login needed for issue assignment ([§11.4](11-github-integration.md)).
  - **Two-factor authentication (2FA) is mandatory for team members** and is enforced by Keycloak, not by GitHub: team accounts are members of the Keycloak group `team`, and the sign-in flow requires a one-time password (TOTP; WebAuthn allowed as an alternative) for that group. The API rejects team actions for sessions without completed 2FA (the authentication methods `amr` of the access token, [§14.4](14-architecture.md)).
  - Team members never sign in with a password, with two exceptions: the break-glass account below and seeded accounts in the local environment.
  - The **first Administrator** created by the first-run wizard ([§15.6](15-deployment.md)) has a password and 2FA as a **break-glass account**, so the system can be administered even if GitHub sign-in is unavailable. The Administrator chooses the password in the wizard; the API passes it to Keycloak as the account's credential once and never stores or logs it, and Keycloak's password policy applies. The Administrator can additionally link a GitHub account.
- **End users** log in with e-mail and password, optionally with a Microsoft or Google account. 2FA is available but optional.
  - A Microsoft or Google account is linked to an existing account only through the invitation flow, or when the provider confirms the e-mail address as verified and the user additionally signs in to the existing account. Accounts are never linked automatically just because the e-mail address matches.
  - Users cannot change their e-mail address themselves (the realm makes the e-mail address the user name with `registrationEmailAsUsername` and forbids changing the user name, so Keycloak's account console shows the address read-only), because the address decides organization membership, notifications and e-mail replies. The Administrator changes it on request.
- Password reset uses a one-time link with limited validity ([§13.5](13-non-functional.md)).
- **Deactivating an account** (e.g. a customer's employee leaves) is done by the Administrator on the **Accounts** page of the Administrator panel, after a confirmation naming its effects. It blocks login, **immediately ends all sessions** (in Keycloak and in the web application, [§14.4](14-architecture.md)), **revokes its pending invitations** and **revokes all API tokens** of the account; it keeps their tickets and comments in the history and their project and organization access for a reactivation. In one transaction the account becomes `deactivated`, its pending invitations are revoked, its web sessions are deleted and the audit entry and the outbox event `user.deactivated` are written; a Worker job then disables the Keycloak user and ends its Keycloak sessions, idempotently and with retries. The API refuses every request of an account that is not `active`, so the next request is rejected even before the job has run. Open tickets assigned to a deactivated team member are unassigned with an automatic event and appear in the predefined list view "Unassigned" ([§8.1](08-team-views.md)): a Worker job on `user.deactivated` unassigns them after the deactivation, in every project – archived ones included – in batches, each re-checking the deactivation under the share lock of the account that an assignment also takes, so a person reactivated meanwhile keeps their tickets from the next batch on.
  - **Reactivating** returns the account to `active` – or to `invited` when it has no Keycloak user yet – and the Worker job enables the Keycloak user again. Revoked invitations stay revoked; an `invited` account then needs a new invitation.
  - **Guards**: nobody deactivates their own account, changes its kind or revokes their own Administrator role, and the last active Administrator can be neither deactivated nor demoted (`409` `user.last_administrator`), so the system can always be administered. The Administrator role is granted to and revoked from team accounts on the same page; granting it to a new address goes through an invitation.
  - A person who completes a Keycloak sign-in before the job has run gets no access: the web application shows "Your account is deactivated" with a sign-out.
- **Removing a team member from a project** (or their last role in it) unassigns them from the project's open tickets in the same way – the removal writes the outbox event `project_member.removed`, whose job re-checks the membership the same way in every batch – under its share lock while it exists – and keeps the tickets of a person added back meanwhile from the next batch on; a change of the account kind to `end_user` writes it for every removed membership; watchers without access are removed at the next notification ([§6.7](06-comments-notifications.md)). Removing a project's last Project manager – or changing their role to Developer – is allowed (the Administrator covers the role), but a warning is shown. The removal is confirmed first, naming that their open tickets lose their assignee ([§18 situation map](18-code-patterns.md#after-an-action-the-situation-map), B2).
- Each user sets their language and time zone in **Account settings** (`/settings`, in the account menu); both apply on every device ([§13.1](13-non-functional.md)).
- **Local environment**: in the local development environment only ([§15.1](15-deployment.md)), seeded team accounts can sign in with a password, so contributors do not need their own GitHub OAuth application. This is disabled in the test and production environments.

### User accounts

Keycloak stores only credentials and sign-in factors. Everything else about a person is stored in the application database, which is the **only source of truth for roles** – roles are never read from token claims, and all permission decisions are made by the CASL abilities in the API ([§14.4](14-architecture.md)).

| Field | Description |
|---|---|
| Identifier | UUIDv7 ([§17.2](17-conventions.md)) |
| Keycloak user ID | The `sub` of the Keycloak user; unique; links the account to Keycloak |
| E-mail | Unique; stored normalized – trimmed and lower-cased, kept so by a check constraint – so addresses differing only in letter case are one account; used for invitations, notifications and organization domains |
| Display name | Shown in the UI; empty until the person has one – an `invited` account, or a team member whose GitHub profile has no name – so an empty name never means an erased account |
| Language, time zone | Account settings ([§13.1](13-non-functional.md)) |
| Hide events (`user.hide_timeline_events`) | Whether the person hides the events of the activity timeline ([§4.5](04-ticket-lifecycle.md#45-activity-timeline)); `false` by default |
| Kind (`user.kind`) | `team` or `end_user` ([§7.1](#71-role-principles)) |
| Administrator (`user.is_admin`) | Global Administrator role; only for `team` accounts |
| State (`user.state`) | `invited` (account created by an invitation or import, not yet signed in), `active`, `deactivated`, `anonymized` ([§13.2](13-non-functional.md)); an `invited` account whose invitations all expired or were revoked stays `invited`, and a new invitation of its address reuses it |
| GitHub login | For team accounts, from the GitHub sign-in ([§11.4](11-github-integration.md)) |

- Per-project team roles are stored as **project memberships** (`project_member`: user, project, role `developer` or `project_manager`). The Administrator and the project's Project managers add existing active team accounts to a project directly, choose their role, change it and remove them; the member picker lists the active team accounts that are not members of the project – display name and GitHub login, never the e-mail address – to whoever may manage the members of that project. Invitations by e-mail add existing accounts through the same membership change. Personal access of end users to a project is stored as a project membership with role `end_user`; access through an organization is derived from the organization's projects.
- **Person references.** Every person a response names – the requester, the assignee, the authors of comments and revisions, mentioned people and mention candidates, uploaders, the actors of events, the inviting person, the account an invitation granted access to directly – is one shape, `personReferenceSchema` of `@trybun/contracts/users`: the ID, the display name, `isAnonymized` and `githubLogin`. Of the account state it carries only whether the account is anonymized, which the web application shows as "Deleted user" ([§13.2](13-non-functional.md)) and never infers from an empty name; customers do not learn whether a team member is invited or deactivated (data minimisation, OWASP API3:2023). `githubLogin` is the GitHub login of a team account, sent only to team members – the member picker already shows it to them – and `null` for everyone else; it is the identifier shown while the person has no name. A reference never carries the e-mail address. The snapshot of a person in an event keeps the name at the time of the change ([§4.5](04-ticket-lifecycle.md)); the response adds `isAnonymized` and `githubLogin` of the account as it is when the event is read, and the event stores only the ID and the name (#727). The acceptance page of an invitation, read without a session, gets only `displayName` and `isAnonymized` of the inviting person. Records of accounts and memberships are not person references and keep their own shapes with the fields their pages need – the accounts of the Accounts page, the members of organizations and projects, the invited account of an invitation.
- The API keeps the Keycloak group `team` in sync through the Keycloak Admin API whenever an account becomes or stops being a `team` account.
- Imported people without an account ([§12.5](12-api-webhooks-import.md)) get accounts in state `invited` without a Keycloak user; the Keycloak user is created when they accept an invitation.
- The Administrator lists every account – filtered by kind and state, searchable by name and address – with `GET /api/v1/users` on the **Accounts** page (`/admin/accounts`) – each account with the number of its pending invitations, so the page asks for the invitations only of pages with accounts that have some – with one `GET /api/v1/invitations?userId=…&userId=…` per page of accounts, whatever the number of invited accounts, together with each page ([§18.5](18-code-patterns.md#185-web-application), #357) – which shows all the pending invitations of each account – and acts on it with `POST /users/{id}/deactivation`, `POST /users/{id}/reactivation` and `PUT` / `DELETE /users/{id}/administrator-role`. Each person changes their own language, time zone and **Hide events** with `PATCH /api/v1/users/me`.
- The signed-in account reads its own identifier, display name, e-mail, kind, language, time zone and `hideTimelineEvents` with `GET /api/v1/users/me`, e.g. for the user menu of the application shell ([§18.5](18-code-patterns.md)); it never carries roles, only the codes of the global actions the account may perform (`allowedActions`, e.g. `open_administration` for the Administrator panel and `create_project` for creating projects, [§18.3](18-code-patterns.md)).

### Invitations

Invitations are managed by the application (not by Keycloak e-mails), so the link can always be copied manually. How they are built on Keycloak, with the options considered: [ADR 0009](../adr/0009-invitation-flow.md).

| Field | Description |
|---|---|
| Invited account | The account the invitation activates; it carries the e-mail address – the invitation stores no personal data of its own |
| Target (`invitation.target`) | One of: `project` with a role (`end_user`, `developer`, `project_manager`); `organization` (end user, Administrator only); `administrator`, the Administrator role (team, Administrator only) |
| Matched organization | For a project invitation with role `end_user`: the organization matched by the e-mail domain when it was issued ([§7.3](#73-organizations)), or none |
| Invited by | The inviting person; none when the system issued it |
| Token | Random, single-use; only its hash is stored |
| Expires at | **7 days** after creation; a resent invitation 7 days after the resending |
| Used at / revoked at | Set on acceptance or revocation |

The state of an invitation is derived from these fields, never stored: `pending` (neither used nor revoked, not expired), `accepted`, `revoked`, `expired`.

- **Who invites whom**: the Administrator issues every invitation; a Project manager issues invitations to their own projects with any project role. Developers and end users issue none. An invitation to an archived project or organization is refused (`project.archived`, `organization.archived`), and a team invitation is refused while GitHub sign-in is not configured (`invitation.github_sign_in_missing`). E-mail addresses are compared after normalization (trimmed and lower-cased).
- **Before sending**, the dialog (**Add member** of a project's Members tab, **Invite** on the Accounts page) asks the API what will happen and shows it: a new invitation, "This person will join the organization X" ([§7.3](#73-organizations)), access granted directly, or the refusal with its reason.
- **Issuing** a new invitation creates the account in state `invited` – kind from the target, the e-mail address, no Keycloak user – and the invitation that references it. Two simultaneous invitations of one address create one account with two invitations.
- **The link** `https://<domain>/invitations#token=<token>` is shown only in the response that created its token – after issuing and after resending – with **Copy link**. A pending invitation offers **Copy new link**, which resends it after a confirmation: a new token, and the old link stops working. **Revoking** makes the link stop working. Archiving a project or an organization and deactivating an account revoke their pending invitations.
- The invitation link is not sent by e-mail yet: the inviting person copies and passes it on, so inviting works before e-mail is configured. Outgoing e-mail (plan task S1-15) adds the invitation and "access granted" e-mails in the system default language ([§13.1](13-non-functional.md)).
- **Several open invitations of one account** (e.g. to two projects before accepting) are separate, each with its own link, and each grants only its own target. The first acceptance activates the account; a further link of an account that is already `active` is accepted only in a session of that same account (`invitation.account_mismatch` otherwise), so whoever holds one link can never claim the target of another invitation.
- **Accepting**: the link opens the acceptance page `/invitations` of the web application, which checks the token and shows the invited e-mail address read-only, the target and the inviting person:
  - team invitations: sign-in with GitHub; on return, the GitHub account is bound to the invited account. The GitHub e-mail address does not need to match the invitation address. Keycloak then requires the 2FA setup; the person signs in once more with the one-time password before team actions succeed,
  - end-user invitations: the user enters first name, last name and a password on the acceptance page; the API creates the Keycloak user with that password once, as the first-run wizard does ([§15.6](15-deployment.md)), with the invited e-mail address, and Keycloak's sign-in follows with the address pre-filled. Alternatively the user signs in with a configured Microsoft or Google account, whose address may differ from the invitation address,
  - the account and the Keycloak user always keep the invited address. The account's language is set from the language of the acceptance page, its time zone from the browser's time zone when it is a valid IANA name, its display name from the first and last name,
  - the application then links the returned Keycloak user ID to the account, marks the invitation as used and opens the invited project ([§5.7](05-visibility-and-search.md)); after an invitation to an organization or to the Administrator role, the portal root for end users and the team home for team members.
- An unknown, expired, used, revoked or replaced link is rejected with one error (`invitation.token_invalid`); the page tells the person to ask the inviter for a new link. A password that Keycloak's policy refuses is reported at the password field (`invitation.password_rejected`); an invited address that another Keycloak user already holds is refused with an explanation for the Administrator (`invitation.email_taken`). Resending or revoking an invitation that is no longer pending is refused (`invitation.not_pending`); the confirmation of the action then stays open with the message inside and offers only Close, and the list, read again when it closes, no longer shows the invitation. The same applies to a `404` for an invitation that is no longer visible. Any other error keeps the confirmation open with its message, to try again ([§18 situation map](18-code-patterns.md#after-an-action-the-situation-map), C10).
- **Existing accounts**: inviting an e-mail address that already has an `active` account of the right kind creates no invitation; the access is granted directly and the person is notified (from S1-15). An `invited` account gets a further invitation for the new target instead. Refused with an explanation: an account of the other kind (`invitation.account_kind_mismatch`; a kind change is an Administrator action, [§7.1](#71-role-principles)), a deactivated account (`invitation.account_deactivated`; the Administrator reactivates it first), an account that already has this access (`invitation.access_exists`), and an end user of another organization invited to an organization (`invitation.organization_conflict`; the Administrator moves them, [§7.3](#73-organizations)).
- Organization assignment by e-mail domain follows [§7.3](#73-organizations).
- **Keycloak registration is switched off.** Keycloak users are created only by the API (the first-run wizard, the password acceptance of an invitation) and by identity-provider sign-ins started from an invitation page; a provider sign-in from the sign-in page can only link an existing Keycloak user. Without an accepted invitation, a Keycloak user gives no access to the system, and a recurring Worker job deletes Keycloak users without a linked account 24 hours after their creation ([§13.2](13-non-functional.md)).

## 7.5 Permission matrix

All permission decisions are made by the API; the UI only adapts to them ([§14.4](14-architecture.md)). Two rules apply on top of the matrix:

- In an **archived project** and an **archived organization** every change is forbidden for every role, including the Administrator, until it is unarchived (`project.archived`, `organization.archived`, [§7.3](#73-organizations)). A consequence of a change of the Administrator elsewhere is no change of a person: the unassignment of a deactivated or removed team member ([§7.4](#74-accounts-and-authentication)) also applies to the tickets of an archived project.
- Actions on records the user cannot see return `404`, never `403` ([§17.2](17-conventions.md)).

| Action | End user | Developer | Project manager | Admin |
|---|---|---|---|---|
| Create a ticket (simplified form) | ✅ | ✅ | ✅ | ✅ |
| Create a ticket (full form) | – | ✅ | ✅ | ✅ |
| Choose visibility of own ticket (team tickets are always `only_me`, [§5.1](05-visibility-and-search.md)) | ✅ | – | – | – |
| View own tickets (subject to organization changes, [§7.3](#73-organizations)) | ✅ | ✅ | ✅ | ✅ |
| View other people's tickets according to visibility ([§5.1](05-visibility-and-search.md)) and comment audience ([§5.2](05-visibility-and-search.md)) | ✅ | ✅ | ✅ | ✅ |
| View all tickets of the project | – | ✅ | ✅ | ✅ |
| Add public comments to visible tickets (terminal tickets: [§4.3](04-ticket-lifecycle.md)) | ✅ | ✅ | ✅ | ✅ |
| Confirm or decline resolution of own ticket ([§4.3](04-ticket-lifecycle.md)) | ✅ (requester only) | – | – | – |
| Edit or delete own comments and notes (also on closed tickets; kind and audience never change, [§6.1](06-comments-notifications.md)) | ✅ | ✅ | ✅ | ✅ |
| Delete any comment (e.g. to remove personal data; a description is emptied by an edit, never deleted, [§6.1](06-comments-notifications.md)) | – | ✅ | ✅ | ✅ |
| Edit own ticket title and description | ✅ | ✅ | ✅ | ✅ |
| Edit any ticket title and description | – | ✅ | ✅ | ✅ |
| View edit history of descriptions and comments | own texts only (own comments, the description of an own ticket) | ✅ | ✅ | ✅ |
| Redact a description or any comment ([§5.2](05-visibility-and-search.md)) | – | ✅ | ✅ | ✅ |
| Add attachments to visible tickets ([§13.3](13-non-functional.md)) | ✅ (with current access to the project, [§7.3](#73-organizations)) | ✅ | ✅ | ✅ |
| Delete own attachments | ✅ (with current access to the project, [§7.3](#73-organizations)) | ✅ | ✅ | ✅ |
| Delete any attachment | – | ✅ | ✅ | ✅ |
| "I have the same problem" on visible tickets | ✅ | – | – | – |
| Watch / unwatch visible tickets | ✅ | ✅ | ✅ | ✅ |
| View the public roadmap | ✅ | ✅ | ✅ | ✅ |
| Own saved views, own notification settings | – | ✅ | ✅ | ✅ |
| Add internal notes, view internal statuses | – | ✅ | ✅ | ✅ |
| Change status | – | ✅ | ✅ | ✅ |
| Edit ticket fields (type, priority) | – | ✅ | ✅ | ✅ |
| Assign tickets (only to active team members of the project) | – | to self only (incl. taking over and unassigning self: **Assign to me** / **Unassign me**) | ✅ | ✅ |
| Create sub-tickets and relations, assign labels | – | ✅ | ✅ | ✅ |
| Edit, merge and delete project labels | – | – | ✅ | ✅ |
| Narrow visibility of own ticket that is not shared ([§5.3](05-visibility-and-search.md)) | ✅ | ✅ | ✅ | ✅ |
| Change visibility of any ticket, incl. narrowing a shared ticket | – | ✅ | ✅ | ✅ |
| Approve or reject sharing with all customers, share a ticket | – | ✅ | ✅ | ✅ |
| Triage queue | – | – | ✅ | ✅ |
| Roadmap, milestones, ticket dates and Gantt chart | – | view only | ✅ | ✅ |
| Create GitHub issues from tickets | – | ✅ | ✅ | ✅ |
| View SLA deadlines | – | ✅ | ✅ | ✅ |
| SLA reports ([§9.6](09-sla.md)) | – | – | ✅ | ✅ |
| View project members (display name, GitHub login, role) of own project | – | ✅ | ✅ | ✅ |
| Manage project members: invite team members and grant or remove the roles Developer and Project manager in own project | – | – | ✅ | ✅ |
| Invite individual end users to the project | – | – | ✅ | ✅ |
| View, resend and revoke invitations of own project | – | – | ✅ | ✅ |
| Project settings: resolution confirmation, WIP limits ([§8.2](08-team-views.md)) | – | – | ✅ | ✅ |
| Project settings: name, key, default SLA policy, sync direction, linked repositories | – | – | – | ✅ |
| Create own personal API tokens | – | ✅ | ✅ | ✅ |
| Export own data, request account deletion ([§13.2](13-non-functional.md)) | ✅ | ✅ | ✅ | ✅ |
| Execute anonymization, set retention period | – | – | – | ✅ |
| View the names of the organizations with access to one of own projects (filters of the team views, [§8.1](08-team-views.md)) | – | ✅ | ✅ | ✅ |
| Grant organizations access to projects | – | – | – | ✅ |
| Manage organization members and e-mail domains, invite end users to an organization | – | – | – | ✅ |
| Create, archive, unarchive and delete (if empty) projects and organizations | – | – | – | ✅ |
| View the list of accounts | – | – | – | ✅ |
| Deactivate and reactivate accounts, change account kind or e-mail address | – | – | – | ✅ |
| Set own language and time zone | ✅ | ✅ | ✅ | ✅ |
| Grant or revoke the Administrator role | – | – | – | ✅ |
| SLA policies and business calendars | – | – | – | ✅ |
| Ticket templates | – | – | – | ✅ |
| GitHub integration configuration | – | – | – | ✅ |
| Integration tokens, outgoing webhooks, data import | – | – | – | ✅ |
| Administrative audit log ([§13.5](13-non-functional.md)) | – | – | – | ✅ |

The row "View the names of the organizations" is expressed by the organization action `read_name`, outside the contract's action list and never sent in `allowedActions`: `GET /api/v1/organizations` returns to a Developer or Project manager only the ID and the name of the organizations with access to one of their projects (names their tickets already show), and the Administrator keeps the full response. For end users organizations stay invisible (`404`). `GET /api/v1/users/me` tells a team account whether any organization exists (`organizationsExist`), so the UI hides the organization elements of [§7.3](#system-without-organizations). The search and the lookup by ID of that list (`query`, `id`, the pickers of the ticket list filters, [§8.1](08-team-views.md)) only narrow the same rule and never widen it.

The row "View project members" applies across projects too: `GET /api/v1/project-members` returns the distinct team accounts with a team role in the projects whose members the person may read (`read_members`, the rule of `GET /api/v1/projects/{id}/members`) – optionally only in the given projects (`projectId`) or only the given accounts (`userId`) – for the Assignee picker of the ticket list filters ([§8.1](08-team-views.md)). It is no new rule: a project the person cannot read contributes nothing, no e-mail address is returned, the personal access of end users (`end_user`, [§7.3](#73-organizations)) is left out as only team roles can be assigned ([§3.2](03-ticket-model.md)), and deactivated accounts stay so former assignees can be found. End users get `404`.

The row "Assign tickets" is expressed by the ticket actions `assign` (anyone eligible) and `assign_self` (only the principal) and, for a ticket that does not exist yet (the full form, [§3.3](03-ticket-model.md#33-forms)), by the project actions `assign_tickets` and `assign_tickets_self`, defined in the same abilities ([§18.3](18-code-patterns.md#183-server-application)).

The comment rows are expressed by the ticket actions `add_comment` (every role that can read the ticket; for end users restricted on closed tickets with the reason `ticket.comments_closed`, [§4.3](04-ticket-lifecycle.md)), `add_internal_note`, `read_description_revisions` and `redact_description`, and by the actions of the subject `Comment`: `read` (with the comment audience, [§5.2](05-visibility-and-search.md#comment-audience)), `update`, `delete`, `redact` and `read_revisions`. Revisions are no subject of their own: they are read through `Comment` `read_revisions` and `Ticket` `read_description_revisions`, which carry the read conditions and stay allowed in an archived project. The rules of comment attachments – readable with their comment, deleted with its `delete` conditions ([§13.3](13-non-functional.md)) – live with the other attachment rules in `attachments.abilities.ts`, which imports the comment rules.
