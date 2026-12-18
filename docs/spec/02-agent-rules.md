# 02 – Rules for AI agents

The rules below take precedence over all other implementation guidelines in this specification.

## 2.1 Rule 1 – Conventions and best practices first

Everything newly implemented in the project (code, data structures, API, UI, configuration, naming) must **first** be checked against the conventions and best practices commonly used by developers worldwide.

Before implementing, the agent:

1. Checks whether a recognized standard or pattern exists for the problem (e.g. language/framework naming conventions, REST/HTTP, SOLID, OWASP, Semantic Versioning, Conventional Commits).
2. Chooses the solution that follows the standard instead of inventing its own.
3. If it deliberately departs from a convention, documents the reason in an ADR ([§2.14](#214-agent-workflow)).

## 2.2 Rule 2 – Minimum number of user steps (UX/UI)

The UI is designed so that the number of steps a user needs to reach a goal is **reduced to the necessary minimum**.

Rule 2 is **directly subordinate to Rule 1**: every UX/UI solution is also verified against conventions and best practices (e.g. Nielsen's usability heuristics, WCAG, patterns users know from popular tools). Shortening a path must never sacrifice predictability or accessibility.

Examples:

- sensible defaults instead of required fields,
- contextual actions (no navigating to separate screens),
- keyboard shortcuts for frequent operations,
- no confirmation dialogs for actions whose inverse restores everything (offer "Undo" instead); a change that loses what its inverse cannot restore is confirmed, naming that loss ([ADR 0028](../adr/0028-kinds-of-removal.md)).

## 2.3 Rule 3 – User documentation from day one

Every feature is delivered **together with user documentation**. Documentation exists from the first version of the system and is updated in the same change that alters the documented behavior.

Rule 3 is **subordinate to Rules 1 and 2**.

Per Rule 1:

- Documentation follows **docs-as-code**: Markdown files in the repository, versioned with the code and reviewed in the same pull requests.
- Its structure follows the **Diátaxis** model: tutorials (getting started), how-to guides ("how do I do X"), reference (fields, statuses, permissions) and explanations (how e.g. visibility or SLA works).
- Documentation is bilingual (EN and PL, [§13.1](13-non-functional.md)) and organized by audience: end user, team, Administrator.
- A page is the file `docs/user/<language>/<audience>/<category>/<name>.md` (audience `end-user`, `team` or `administrator`; category `tutorials`, `how-to`, `reference` or `explanation`) with a front matter of `title`, `description` and optional `views`. Every page exists in every language under the same path, which is also its address in the help viewer (`/help/<audience>/<category>/<name>`); the language is never part of the address ([§13.1](13-non-functional.md)). The rules for writers are in [`docs/user/README.md`](../user/README.md).

Per Rule 2:

- Help is **contextual**: **Help for this view** in the help menu of the header (the help icon) opens the relevant documentation page; the menu also restarts the product tours of the view ([§2.4](#24-rule-4--interactive-in-app-help)). A page names the routes of the views it explains in `views`; when pages of several audiences name the same view, the reader receives the one of the most specific audience available to them. A view without a page opens the list of all topics.
- How-to guides describe the shortest path to the goal, step by step.
- Documentation is accessible from within the application and searchable: the search finds a page by any word of its title, description or body, also by the beginning of a word, with small typos and without diacritics.
- **Filtering by audience**: the account kind decides which pages a reader receives ([§18.5](18-code-patterns.md)). End users receive only the `end-user` pages; the team receives the `end-user` and `team` pages, and the `administrator` pages are meant for Administrators only. Until the API tells the web application whether the reader is an Administrator (plan task S1-19), every team account receives the `administrator` pages too; they describe configuration, never customer data. A page not written for the reader is not listed, not found by their search (each language has one search index per account kind) and answers its address with "not found", like an invisible record ([§14.4](14-architecture.md)).

## 2.4 Rule 4 – Interactive in-app help

For relevant views the agent creates **interactive product tours** that guide the user step by step: they highlight the element to click or fill in and show a short description next to it.

Rule 4 is **subordinate to Rules 1 and 2**.

Per Rule 1 (practices of onboarding tools and tour libraries):

- A tour is **short**: at most a few steps (about 5). Longer processes are split into separate tours.
- A tour can be **skipped or closed** at any moment – Esc, the close button, **Skip tour**, or leaving the view – and **restarted** from the help menu (**Take the tour**, one item per tour of the current view) whatever its recorded progress. **Done** on the last step records the tour as `completed`, every other way of ending it as `skipped`.
- A tour starts automatically **only once**: on a person's first visit to a given view. Completion or skipping is remembered **per user on the server** (product tour progress: user, tour, status `completed`/`skipped`, tour version), so it works the same on every device. Increasing a tour's version shows it again only when its steps change materially.
- Tours are role-aware: end users never see steps about team-only features. A tour belongs to a view of the team application or of the end-user portal; a step about an action is optional and shown only when the view renders its target, which it does according to the API's `allowedActions`, so tours contain no permission logic ([§18.5](18-code-patterns.md)).
- Elements targeted by tours are marked with stable attributes (e.g. `data-tour="…"`), never CSS classes, so visual changes do not break tours. E2E tests verify that all targets exist.
- Tours are translated ([§13.1](13-non-functional.md)) and accessible ([§13.4](13-non-functional.md)): keyboard support, correct focus management, screen-reader labels, respect for reduced-motion settings.

Per Rule 2:

- Tours work on phones and tablets (Rule 9).
- A tour **complements** a well-designed UI; it never replaces it. If a view needs a long tour, that signals a UI design problem to be fixed first.
- A tour never blocks work and never reappears unless the user asks for it: the page is neither dimmed nor blocked, the target is marked with a ring, and pressing elsewhere leaves the tip open.

Tours exist at least for: first login, creating a ticket, the triage queue, the Kanban board, the roadmap, the Gantt chart and the command palette.

## 2.5 Rule 5 – Up-to-date README.md from day one

The repository has a `README.md` from the first commit. The README is updated **in the same change** that alters anything it describes (e.g. how to run the project, prerequisites, environment variables, project structure).

Per common convention, the README, code comments, identifiers, commit messages, pull request descriptions and technical documentation (including this specification) are written **in English**. User documentation (Rule 3) and the UI remain bilingual ([§13.1](13-non-functional.md)).

Per Rule 1 the README contains at least:

- a short description of the project and its purpose,
- prerequisites (tools and versions),
- running the local environment (one command, [§14.4](14-architecture.md)),
- the monorepo structure and the role of each package,
- available scripts (build, test, lint, migrations),
- configuration: list of environment variables with a reference to `.env.example`,
- deployment to a VPS with Docker Compose ([15-deployment.md](15-deployment.md)),
- links to user documentation (Rule 3) and API documentation ([§12.1](12-api-webhooks-import.md)),
- links to `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` and `SECURITY.md` ([§16.2](16-open-source.md)),
- a "Support the project" section ([§16.6](16-open-source.md)) and the "License" section ([§16.1](16-open-source.md)).

## 2.6 Rule 6 – New components are always reusable

Every new component – UI components, but also backend modules, services and validation schemas – is designed to be **reusable**.

Rule 6 is **subordinate to Rules 1 and 2**.

Per Rule 1:

- **Check what already exists first.** Before creating a component, the agent checks the project's component library. If a similar component exists, it extends it or composes from it instead of creating a copy.
- UI components form the **project component library** (a separate internal monorepo package `packages/ui`, named `@trybun/ui`), built on Base UI primitives (the default of shadcn/ui), not from scratch. **shadcn/ui** is the starting point ([§14.2](14-architecture.md)): if shadcn/ui offers a suitable component, it is added to `packages/ui` with the shadcn CLI and then adapted; a component is built from scratch only when shadcn/ui has nothing suitable.
- A component copied from shadcn/ui becomes **project code** and is adapted before first use:
  - styling uses only the project's design tokens,
  - touch targets meet Rule 9 (at least 44 × 44 px on touch devices),
  - all texts come from translation resources ([§13.1](13-non-functional.md)),
  - accessibility is verified (keyboard, focus, labels, [§13.4](13-non-functional.md)),
  - it gets a component catalog entry with all states.
- Every UI component has a **component catalog entry** (Storybook) with usage examples and all states (e.g. empty, loading, error, disabled).
- UI components are **presentational**: no domain logic and no API calls. They receive data and actions through props. Domain logic lives in the application layer and the API ([§14.4](14-architecture.md)).
- Styling uses **Tailwind CSS** ([§14.2](14-architecture.md)) and is based on **design tokens** (colors, spacing, typography, radii, shadows) defined once in the Tailwind theme (`@theme`, CSS variables). Brand colours and the typeface come from [`docs/brand/`](../brand/README.md). Rules:
  - only theme tokens are used – no arbitrary values such as `bg-[#E0482C]` or `p-[13px]` (enforced by lint: `eslint-plugin-better-tailwindcss` reports classes unknown to the theme and arbitrary values in the utilities of the token categories – colours, spacing, sizing, typography, radii, shadows – and literal colours in any arbitrary value; references to CSS variables such as `h-(--drawer-height)`, which Base UI sets for its motion and positioning, and CSS-wide keywords are allowed). Tailwind's default colour palette is removed from the theme. The lint also rejects a colour mixed with transparency by a modifier on any colour utility, including `scrollbar-*` and shadcn's `shimmer-color`, or arbitrary property (`bg-primary/50`, `bg-(color:--overlay)/50`, `[color:var(--primary)]/50`; the alpha of a mask, which paints no colour, stays allowed), a time or an easing curve written in a class (`duration-150`, `[transition:opacity_500ms]`, `ease-[cubic-bezier(…)]`) and Tailwind's square sizes of icons (`size-3` … `size-6`), for which the theme has tokens (design-system foundations). The lint rules of the brand accent and of outlines are in [`docs/brand/README.md`](../brand/README.md#ui-design-tokens) (Gold) and [§18.6](18-code-patterns.md#186-ui-components) (Outlines and forced colours),
  - long class lists live inside `@trybun/ui` components, never copied across views; component variants use class-variance-authority, classes are combined with `cn` (the shadcn/ui package),
  - class order is sorted automatically (official Prettier plugin for Tailwind CSS); a class string outside `className` is written so that the lint and Prettier read it ([§18.6](18-code-patterns.md#186-ui-components), "Class strings outside `className`"),
  - dark mode is implemented through the tokens, not with separate classes in every component; the lint rejects the `dark:` variant, alone or composed (`md:dark:`, `not-dark:`, `group-dark:`, `peer-dark:`, `in-dark:`, `has-dark:`), every arbitrary variant that selects the dark theme (`[.dark_&]:`, `in-[.dark]:`, `[.dark_&[data-open]]:`) and the colour scheme of the system (`[@media(prefers-color-scheme:dark)]:`), as the theme is switched only by `.dark`; it does not catch an attribute selector on `class` (`[[class~=dark]_&]:`), which can match `dark` in ways a pattern cannot list, nor `@apply` in CSS, which it does not read,
  - no inline `style` attributes and no other styling approach (CSS-in-JS, separate CSS files per component) is mixed in. The one exception is a length that only the rendered page knows: a component of `@trybun/ui` may measure it and set it as a CSS variable with `style.setProperty`, which its classes then read – as Base UI sets `--drawer-height` – e.g. the label reserve of the `Table` ([§18.6](18-code-patterns.md#186-ui-components)); a feature never does.
- Components contain no hard-coded texts. All texts come from translation resources ([§13.1](13-non-functional.md)).
- Accessibility ([§13.4](13-non-functional.md)) is built into the component, not added at the call site.
- On the backend, reusability means shared monorepo packages (e.g. validation schemas, types, status mapping) and NestJS modules with clearly defined interfaces.
- **Reusable does not mean over-generic.** A component supports known use cases with a simple, deliberate interface. No speculative options (YAGNI).

Per Rule 2:

- The same elements (person picker, label picker, visibility switch, status badge, GFM editor) look and behave **identically across the system**. Users learn them once and recognize them everywhere (Nielsen's "consistency and standards"). The same holds for behaviour that is not an element, such as the feedback after an action, where the focus goes and what is announced: one pattern per user situation (Rule 12).
- An improvement made in a component (e.g. a new keyboard shortcut) immediately works everywhere the component is used.
- **The second use makes a component.** The second time the same element is needed in another place – the same role and meaning for the user, such as a status badge, a page header, a list row or a load-more button, not class lists that happen to match – it becomes one shared component, or an existing one is extended; it is never copied. This deliberately differs from the common rule of three, because copies of UI drift from the first copy. Generic UI goes to `@trybun/ui`; domain UI goes to the components of the feature that owns the resource ([§18.5](18-code-patterns.md)) and is composed from `@trybun/ui`. Repetition inside one file (a loop) and files added by the shadcn CLI are exempt.

## 2.7 Rule 7 – Project memory lives in the repository

Knowledge that agents gain while working on the project is stored **only in the repository**, in the project memory, so that every session, every person and every tool starts with it.

Rule 7 is **subordinate to Rule 1**.

### What goes where

| Document | Purpose |
|---|---|
| System specification (`docs/spec/`) | **What** the system must do. The source of truth |
| Change specifications (`.ai/specs/`) | **What changes and why** in one unit of work ([§2.8](#28-rule-8--the-specification-is-kept-up-to-date)) |
| ADRs | Significant technical **decisions** and their rationale ([§2.14](#214-agent-workflow)) |
| Project memory (`.ai/memory/`) | Knowledge gained during work that is in neither of the above: pitfalls, non-obvious behavior of libraries and tools, proven ways of solving recurring problems, agreements from discussions |

- Project memory **never overrides the specification**. If an agent finds a contradiction between memory and the specification, it handles it according to Rule 8 instead of "fixing" the specification through memory.
- Memory does not duplicate the specification or ADRs; it links to them instead.

### Structure and loading

- `.ai/memory/MEMORY.md` is the **index**: one line per topic file, saying what the file contains and when to read it.
- Topic files (`.ai/memory/<topic>.md`) contain the knowledge itself.
- `AGENTS.md` links to the index, and the agent **reads the index at the start of every session**. Topic files are read **on demand**, only when relevant to the current task. Paths in the index are written in backticks, so tools do not import all files at start-up.

### Tool memory is disabled

- Built-in, tool-specific memory stored outside the repository (e.g. Claude Code auto memory in the user's profile directory) is **disabled for this project**. Agents neither write to it nor rely on it.
- Claude Code: the committed `.claude/settings.json` sets `"autoMemoryEnabled": false`. Where that is not honored (e.g. CI or another environment), set the environment variable `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, which overrides all settings. Other tools with built-in memory are configured equivalently.
- The memory is plain Markdown, so it works the same for every tool (Claude Code, Codex and others).

### Writing to memory

- New knowledge is written in the **same pull request** in which it was gained, so it goes through human review like code.
- Memory is written in English (Rule 5).
- Hygiene:
  - no secrets and no personal data,
  - short, concrete entries,
  - outdated entries are updated or removed – never contradicted by a new entry next to them,
  - no duplicates; extend an existing topic file before creating a new one,
  - the index always matches the folder contents,
  - when a topic file grows too large, it is split by topic and the index is updated.

## 2.8 Rule 8 – The specification is kept up to date

The system specification (`docs/spec/`) always describes the system **as it actually is and is meant to be**. Like the README (Rule 5) and user documentation (Rule 3), it is updated **in the same pull request** as the change that affects it, never "later".

Rule 8 is **subordinate to Rule 1** (specification-as-code, versioned and reviewed like code).

### What kind of change, and how

| Situation | What the agent does |
|---|---|
| The implementation follows the specification exactly | No specification change |
| The implementation **makes the specification more precise** without changing meaning (e.g. a concrete error code, an API path, a limit value, a field's exact validation) | Updates the specification in the same PR |
| The implementation reveals a **gap or contradiction**, or a change of **requirements or behavior** is needed | Does **not** decide on its own. Proposes the specification change in the PR, marked as a **specification change for approval**, with the reason; the human reviewer approves or rejects it explicitly |
| A human decides to change a requirement | The specification is changed first (or in the same PR), then the implementation |

- Specification changes are clearly visible in review: a separate commit `docs(spec): …` and a filled-in "Specification changes" section in the PR description.
- A change that alters behavior is never introduced silently through the code alone, and never through project memory (Rule 7).

### Change specifications

New functionality and changes of behavior or requirements start with a **change specification** in `.ai/specs/` (pattern used by Cezar and the Open Mercato skills). Details: [`.ai/specs/README.md`](../../.ai/specs/README.md).

- Name: `YYYY-MM-DD-slug.md`, created from `.ai/specs/TEMPLATE.md`.
- The change specification is proposed in its own pull request. **Implementation starts only after that pull request is merged to `main`**: the merge is the maintainer's acceptance of the change – its decisions, its assumptions (including the defaults an agent chose autonomously) and the ADRs it introduces – so no open question remains unanswered when implementation starts. Process: [`SDLC.md`](../../SDLC.md), "Specification before implementation"; lifecycle: [`.ai/specs/README.md`](../../.ai/specs/README.md).
- The implementation pull request updates the system specification (`docs/spec/`), marks the change specification as `implemented` and moves it to `.ai/specs/implemented/`. Abandoned or superseded specifications go to `.ai/specs/archive/` with the reason.
- Required for tasks of the implementation plan that deliver functionality; optional for infrastructure tasks; not used for bug fixes, dependency updates and documentation-only changes.
- The change specification never replaces the system specification: after implementation, `docs/spec/` alone must describe the system completely.

### Consistency

With every specification change the agent keeps the specification consistent:

- the glossary ([00-glossary.md](00-glossary.md)) – new or changed terms with code identifiers and UI labels,
- the index ([README.md](README.md)) – if a file is added or its scope changes,
- cross-references (`§N.M`) and links – after renumbering or moving sections,
- the permission matrix ([§7.5](07-users-organizations-permissions.md)) – if an action is added or its permissions change,
- the implementation plan ([`docs/plan/`](../plan/implementation-plan.md)) – if tasks, scope or task status change,
- user-facing texts in both languages (EN and PL).

CI includes an automated **specification consistency check**: every link and `§N.M` reference must point to an existing file and section ([§2.14](#214-agent-workflow)).

### Scope of the specification

The specification describes **what** the system does and the rules it follows. It does not describe **how** the code implements it: implementation details belong in the code and its comments, decisions in ADRs, and knowledge gained during work in project memory (Rule 7). The code patterns ([18-code-patterns.md](18-code-patterns.md)) are rules the code follows: they name the pattern used for each recurring problem, while code examples live in the reference implementations and project skills (Rule 12).

## 2.9 Rule 9 – Designed for phones and tablets from the start

The whole user interface – every page, view, dialog, menu, form, notification and product tour – is designed from the start to work on **phones and tablets** as well as on desktop. Mobile support is never added "later" and no view is desktop-only.

Rule 9 is **directly subordinate to Rule 2** (and through it to Rule 1): on small touch screens the minimum number of steps matters even more, and mobile patterns follow established conventions instead of invented ones.

### Approach (Rule 1)

- **Mobile-first, responsive design**: layouts are designed for the narrowest screen first and extended for wider screens with CSS breakpoints. One application for all devices, no separate mobile version.
- Supported widths start at **360 px**. Reference breakpoints: phone < 768 px, tablet 768–1279 px, desktop ≥ 1280 px. Both portrait and landscape orientation are supported.
- Supported browsers: current versions of Chrome, Safari (including iOS/iPadOS), Firefox and Edge.
- **Touch targets** are at least 44 × 44 px (Apple HIG; Material Design recommends 48 dp), with enough spacing between them – more than the WCAG 2.2 minimum ([§13.4](13-non-functional.md)).
- **No hover-only interactions**: everything available on hover is also available by tap.
- Forms use the correct input types (`email`, `tel`, `number`, `date`) so phones show the right keyboard, and form fields use at least 16 px text so iOS does not zoom in on focus.
- The layout respects device safe areas (notches, home indicators).
- **Content width** in the application shell follows what the page is for. Forms, settings and the detail of one record use a readable width of at most 768 px, so lines stay short and labels stay near their fields. Lists, tables and boards use the full width of the content area, so columns and long titles have room, as in GitHub, Linear and Jira. Help text keeps the width of prose. Below the tablet breakpoint every page fills the screen.
- A **web app manifest** with the brand icons ([`docs/brand/`](../brand/README.md)) lets users add Trybun to the home screen. Offline operation is not required.

### Patterns per element

| Element | Phone | Tablet |
|---|---|---|
| Navigation | Bottom navigation or compact menu; header with search button | Collapsible side navigation |
| Dialogs and pop-ups | Full-screen sheets or bottom sheets | Centered dialogs |
| Tables and lists ([§8.1](08-team-views.md)) | Cards with the key fields; full details on tap | Table with fewer columns or horizontal scroll inside the table |
| Kanban board ([§8.2](08-team-views.md)) | One column at a time, swipe or column picker to switch; status change also from the card menu | Several columns with horizontal scroll; drag and drop by touch |
| Triage queue ([§8.3](08-team-views.md)) | One ticket per screen, quick actions as large buttons | As on desktop |
| Gantt chart ([§10.4](10-roadmap-gantt.md)) | Read-only timeline, scrollable; scheduling through ticket fields instead of dragging | Full chart with touch editing |
| Command palette ([§8.4](08-team-views.md)) | Opened from the search button in the header | Opened from the search button or keyboard |
| GFM editor ([§6.2](06-comments-notifications.md)) | Compact toolbar; images from camera and gallery | As on desktop |
| Product tours (Rule 4) | Bottom-sheet tips instead of tips next to elements; the target is scrolled into view and highlighted, and a tip about an element at the bottom edge opens at the top edge | As on desktop |
| E-mails ([§6.5](06-comments-notifications.md)) | Responsive templates readable on phones | – |

On desktop the side navigation is expanded by default and can be collapsed to icons like on a tablet; the browser remembers the desktop choice. Tablets start with it collapsed and do not remember it. Collapsed, each icon shows the item's name in a tooltip on pointer hover and keyboard focus; the name stays the link's accessible name.

Keyboard shortcuts remain a desktop accelerator; every action they trigger is also reachable by touch.

### Performance

- Pages are usable on mobile networks: code splitting and lazy loading of heavy views (Gantt, editor), optimized images.
- Performance budget checked in CI with Lighthouse (mobile profile, applied throttling with the CPU slowdown calibrated to a mid-tier phone: benchmark index 1000, as in Chrome DevTools): Performance and Accessibility scores of at least 90, LCP < 2.5 s, TBT < 200 ms and CLS < 0.1 for the **key pages**. Each value applies to its median over three Lighthouse runs per page, measured one page at a time after the other E2E tests. Key pages are listed per stage and extended by the task that adds a page:
  - Stage 0: sign-in redirect (the page of the web application; the Keycloak login screen it leads to is not part of the budget), empty application shell,
  - Stage 1: portal project home, ticket creation form, ticket view (end user and team), team list view, Kanban board,
  - later stages: triage queue, roadmap, Gantt chart, SLA report.
- A larger first load need not delay the LCP of the key pages, so the budget does not catch every growth of it. Every production build therefore also checks the **first load of the application shell** deterministically: the JavaScript that the `(team)`, `(portal)` and `help` layouts bring into the first load of every page under them – the files every page loads and the entry chunks of these layouts – must not contain Zod, which the shell does not need before the first paint; a page may still load it with its own chunks ([§18.5](18-code-patterns.md#185-web-application)). The check (`apps/web/scripts/check-first-load.ts`) runs after `next build` and fails the build, the same way on every run.

### Verification

- E2E tests ([§2.14](#214-agent-workflow)) run the key user paths (the user paths of the key pages above, plus the paths named in the "Done when" criteria of the implementation plan) on **phone, tablet and desktop** viewports (Playwright device profiles, e.g. a current iPhone, an Android phone and an iPad).
- Width-sensitive E2E checks – no horizontal scrolling of a page or a table, the height of cards, labels kept on one line where the specification requires it, touch targets – run in **every language of the message catalogues** ([§13.1](13-non-functional.md)), taken from the catalogues rather than listed in the tests, so a new language is checked without changing them, and on tablets also at the **narrowest tablet width** (768 px), not only at the width of the tablet device profile. Translations are often longer than English, so a layout that fits in English can break in another language. They also run in the **pseudo-locale `en-XA`** ([§13.1](13-non-functional.md)), so a layout that fits today's translations but not a longer future language fails before that language lands. It is English with Latin-1 accents and markers (`[…]`), every literal stretched by the lower bound of the W3C expansion rates of *Text size in translation*: × 2.0 up to 10 characters, × 1.8 up to 20, × 1.6 up to 30, × 1.4 up to 50, × 1.5 up to 70 and × 1.3 beyond. A failure in the pseudo-locale **blocks CI** like any other E2E failure, and it is fixed in the layout, never by skipping the check or leaving the pseudo-locale out of it.
- Every UI component in the component catalog (Rule 6) is shown in phone, tablet and desktop viewports.

## 2.10 Rule 10 – Dependencies are monitored and kept up to date

All dependencies – npm packages, frameworks, the Node.js runtime, container base images, GitHub Actions and third-party services in Docker Compose (PostgreSQL, Valkey, Keycloak, SeaweedFS, Caddy, ClamAV) – are **continuously monitored for vulnerabilities** and **kept up to date**.

Rule 10 is **subordinate to Rule 1** (OWASP: *Vulnerable and Outdated Components*; supply-chain security practices).

### Up to date, but not on day one

"Up to date" means the **latest stable version after a short cooldown**, not a version published minutes ago. Freshly published releases are the most common vehicle of supply-chain attacks (a compromised maintainer account publishes a malicious version that is removed within days). Therefore:

- **Security fixes** are applied **immediately** (no cooldown).
- **Regular updates** (patch, minor) are applied only after the version has been public for at least **7 days**.
- **Major updates** (e.g. a new Next.js, NestJS or Prisma major) are separate, planned tasks: the agent reads the release notes and migration guide, updates the code and the specification if needed (Rule 8).
- Only stable releases are used – no alpha, beta, release candidates or `latest`/`next` tags.
- The Node.js runtime uses only **LTS** versions; base images follow the same Node.js LTS line.

### Where it is checked

| Stage | What happens | Blocking? |
|---|---|---|
| **Adding a dependency** (agent) | The agent checks that the package exists, is actively maintained and widely used, has no known vulnerabilities, has an MIT-compatible license ([§16.1](16-open-source.md)), and adds its latest stable version that is at least 7 days old (the cooldown applies to new dependencies too; security fixes excepted) with an explicit version range – never through a dist-tag, because `latest` may point to a release candidate (in October 2026 `prisma@latest` was a Prisma ORM 8 release candidate). It prefers fewer dependencies: no package for what a few lines of code or an existing dependency already do | Agent's responsibility; verified in review |
| **Every pull request** (CI) | Dependency review of added/changed packages, vulnerability audit of the lockfile, license check. Install only from the committed lockfile (`--frozen-lockfile`) | **Yes**, for new vulnerabilities of severity high or critical |
| **Continuously on the main branch** (scheduled, at least daily) | Vulnerability alerts for all dependencies (GitHub Dependabot alerts); daily image scan ([§15.4](15-deployment.md)): Trivy scans the published images of the supported series ([§2.11](#211-rule-11--versioning)) and the images built from `main` for critical vulnerabilities, with the accepted findings of each image in `.trivy/<service>/`, and an audit of those accepted findings: none may be in CISA's Known Exploited Vulnerabilities catalog, an entry whose `reviewed` is more than 30 days ago is an overdue review, and an entry that hid nothing in any scanned slot of its image, or an extension whose `expired_at` has begun, is stale; daily advisory audit of the lockfile (`advisory-audit.yml`): `pnpm audit --audit-level low`, every severity, with the accepted risks of `auditConfig.ignoreGhsas`, plus the exceptions of `pnpm-workspace.yaml`: `minimumReleaseAgeExclude` entries older than `minimumReleaseAge` or whose version is not in the lockfile, `auditConfig.ignoreGhsas` entries whose advisory has a fixed version or was withdrawn, and `overrides` entries whose vulnerable version no dependency asks for any more | Dependabot opens an alert and a fix pull request. A finding of the image scan opens a GitHub code scanning alert, and its fix is a planned task – Dependabot creates no security updates for base images; the alert closes with the first scan that no longer finds the vulnerability. The image scan keeps one tracking issue (*Image scan on main*) open while a job of the run failed or its sections *KEV check*, *Overdue reviews* or *Stale entries* have entries, comments on a failed run and when a section changes, and closes the issue with the first run that passes with every section empty; overdue reviews and stale entries never fail the scan or block a release. The advisory audit keeps one tracking issue (*Vulnerability advisories on main*) open while advisories remain that are not accepted or exceptions are stale (listed in its section *Stale exceptions*), comments when either set changes, on reopening and on closing, and closes the issue when both are gone; it never blocks a pull request |
| **Automated update pull requests** | Dependabot: security updates immediately; patch and minor updates weekly, grouped, with a 7-day cooldown; GitHub Actions and base images included. Major updates arrive as separate pull requests; none for `prisma` and `@prisma/*` ([§14.2](14-architecture.md)), for `typescript` (TypeScript 7 waits for tool support, [ADR 0002](../adr/0002-technology-stack.md)) and for the Node.js base image (LTS line) and `@types/node` (its major follows the runtime and moves with the move to the next LTS line) | Normal review and CI apply |
| **Release** ([§15.4](15-deployment.md)) | Scan of the built images; a **software bill of materials (SBOM)** in CycloneDX or SPDX format is attached to the GitHub Release | **Yes**: no release with known critical vulnerabilities |
| **Monthly** (planned task) | Review of outdated dependencies and pending major updates; planning of major upgrades; review of upstream changes to components copied from shadcn/ui (`shadcn diff`) and deliberate porting of relevant fixes | – |

### Response times

| Severity | Fix released within |
|---|---|
| Critical | 7 days |
| High | 14 days |
| Medium | 30 days |
| Low | next planned update |

If no fixed version exists, the agent documents the risk and the mitigation in the pull request or an ADR, and the vulnerability is tracked until it is fixed. An accepted advisory is listed with its reason in the audit configuration (`auditConfig.ignoreGhsas` in `pnpm-workspace.yaml`) and removed as soon as a fixed version exists; the daily advisory audit reports an entry that is no longer needed. An accepted vulnerability of an image – found by the image scan of a release or by the daily image scan – ends by its kind, not by a date (`.trivy/README.md`). Every entry applies to the one image it was assessed for (`.trivy/<service>/`) and carries its reason with the evidence and the date of its last review (`reviewed`); a review is a pull request that renews that date with what was checked. The kinds:

- **No fix yet / will not be fixed** (`no-fix.json`, applied by the rule `.trivy/no-fix.rego`): holds while Trivy reports the finding with the status `affected`, `under_investigation`, `will_not_fix` or `fix_deferred` and no fixed version. As soon as Trivy knows a fix, the finding blocks the release and the daily image scan reports it as an alert again, and the deadline of the table above starts.
- **False positive / not affected** (`ignore.yaml`, without an expiry date, limited by a path or a package URL with its version): holds until the image changes; each entry names the change that ends it.
- **Fix available, not yet shippable** (`ignore.yaml`, with `fix_available` and `expired_at`): an extension of at most 7 days from the day the fix became available, with the URL of the source of that date; it cannot be renewed past those 7 days.

For the deadline of the table, an entry of the first two kinds is "accepted, deadline not started" and an extension is "accepted with an extension"; neither counts as the deadline met. A finding listed in CISA's Known Exploited Vulnerabilities catalog is never accepted: the release fails on it, and fails closed when the catalog cannot be read; the daily image scan checks the accepted findings against the catalog too and reports a match in its tracking issue. A critical finding with the status `end_of_life` – or any other status not listed – is never accepted as a finding without a fix: the base image or the package is replaced. An entry of the ignore file – a false positive or an extension – hides its finding whatever the status, so it rests on the review of its pull request. The shape of every entry is checked on each pull request (`scripts/release.spec.js`), and the rule with Trivy itself by the required check "Trivy policy" (`ci.yml`). Vulnerabilities in Trybun itself are handled through `SECURITY.md` ([§16.2](16-open-source.md)).

### Supply-chain hardening

- The lockfile (`pnpm-lock.yaml`) is always committed and reviewed.
- GitHub Actions are pinned to a full commit SHA; container base images are pinned to a digest, written in the `FROM` line of the Dockerfile (Dependabot does not read images from `ARG` values) and in `image:` of the Compose files; the images of the integration tests use the references of the Compose files. Dependabot keeps them up to date (`.github/dependabot.yml`); `pnpm lint` checks the pinning (`scripts/check-supply-chain.js`).
- Package install scripts are allowed only for explicitly approved packages (pnpm `allowBuilds` in `pnpm-workspace.yaml`, the pnpm 12 successor of `onlyBuiltDependencies`); the install of a package with an install script that is not listed fails.

## 2.11 Rule 11 – Versioning

Versions are **derived automatically from the commit history** and released only by a **human decision**. Agents never invent version numbers and never edit the changelog by hand.

Rule 11 is **subordinate to Rule 1** (Semantic Versioning, Conventional Commits, Keep a Changelog).

### What is versioned, and how

| Element | Versioning | Reason |
|---|---|---|
| **Product** (the whole monorepo) | One Semantic Versioning number `MAJOR.MINOR.PATCH` for all apps and internal packages | Internal packages are not published separately. Administrators install "Trybun 1.4.0", not a set of component versions |
| **Public API** | Version in the path: `/api/v1`, `/api/v2` ([§12.1](12-api-webhooks-import.md)) | The API changes less often than the product; product 1.9 may still serve only `/api/v1` |
| **Webhook events** | `version` field in every event payload ([§12.4](12-api-webhooks-import.md)) | Receivers must know which payload format they get |
| **Database schema** | Prisma migrations, forward-only, shipped with the product release | Migrations run during updates ([§15.7](15-deployment.md)) |
| **Specification and documentation** | Versioned with the code; the release tag (e.g. `v1.4.0`) is also the version of the specification | The specification for 1.4.0 is the repository state at that tag |

### What counts as MAJOR, MINOR, PATCH

For a self-hosted product, **MAJOR** is anything that requires the Administrator's attention:

- a renamed or removed environment variable or configuration option,
- a manual step during an update,
- a removed feature,
- removal of an old public API version,
- increased server requirements ([§15.2](15-deployment.md)).

**MINOR** is new functionality that is backwards compatible. **PATCH** is a backwards-compatible fix.

Before `1.0.0` (stages 0–7 of the implementation plan), following the common convention for `0.x` versions:

- `feat:` commits and breaking changes increase **MINOR** (e.g. `0.3.0` → `0.4.0`); a MINOR release may contain breaking changes,
- `fix:` and all other release-relevant commits increase **PATCH**.

release-please is configured accordingly (`bump-minor-pre-major: true`). The stage versions in the implementation plan ([`docs/plan/`](../plan/implementation-plan.md)) result from this rule. The only allowed manual version is a **human-authored** `Release-As:` footer (used for `1.0.0` at the end of Stage 7); agents never write it.

### Commits are the source of versions

- Every commit follows **Conventional Commits**: `fix:` → PATCH, `feat:` → MINOR, `feat!:` / `fix!:` or a `BREAKING CHANGE:` footer → MAJOR. Other types (`docs:`, `test:`, `refactor:`, `chore:`, `ci:`) do not trigger a release on their own.
- A breaking change must always be marked with `!` or `BREAKING CHANGE:`, and its footer describes what the Administrator has to do. These texts end up in the release notes.
- Agents never set version numbers in files and never edit `CHANGELOG.md` manually.

### Release process

Releases are prepared by **release-please**:

1. Changes are merged into `main` through reviewed pull requests ([§2.14](#214-agent-workflow)).
2. release-please keeps an open **release pull request** with the next version number calculated from the commits and the generated `CHANGELOG.md` entry (Keep a Changelog format: Added, Changed, Fixed). Its pull requests pass the same checks as every other pull request.
3. A **human decides** when to release by merging the release pull request (optionally after testing a release candidate, see below).
4. Merging creates the tag `vX.Y.Z` and a draft GitHub Release; CI then builds and scans the images and builds the deployment package ([§15.4](15-deployment.md)).
5. After the maintainer approves the publication (GitHub Environment `release`), CI publishes the images, attaches the SBOMs and the deployment package and publishes the GitHub Release. A release whose scan fails stays an unpublished draft ([ADR 0006](../adr/0006-release-pipeline.md)).

**Release candidates**: before a release that deserves testing, a pre-release `X.Y.Z-rc.N` is published and deployed to the test environment. The maintainer starts it with "Run workflow" of the release workflow on `main` (or a maintenance branch): `X.Y.Z` is the version of the open release pull request, `N` counts the candidates of that version from 1. A candidate goes through the same scan and approval; its images get only the tag `X.Y.Z-rc.N`, and `CHANGELOG.md` records releases only. Pre-releases are never marked as the latest release.

**Maintenance branches**: when a fix must be released without the new features already on `main` (e.g. an urgent security fix), a branch `release/X.Y.x` is created from the release tag, the fix is cherry-picked onto it, and release-please prepares a separate PATCH release from that branch; on a maintenance branch it increases only PATCH, whatever the commit types.

### Upgrade path and support

- Updating is possible from any version of the same MAJOR series directly to its latest version.
- Moving to a new MAJOR version goes through the **latest release of the previous series** (e.g. `1.x` → `1.9.3` → `2.0.0`). This allows old migrations and compatibility code to be removed.
- Security fixes (Rule 10) go to the latest MINOR version. After a new MAJOR version is released, the last release of the previous series receives security fixes for **6 months**.
- When a new public API version appears, the previous one is marked as deprecated (`Deprecation` and `Sunset` response headers) and keeps working for at least one more MAJOR product version. The same applies to webhook event versions.

### Where the version is visible

- the "About" page of the Administrator panel ([§15.4](15-deployment.md)),
- the health endpoint (`/health`) of the API; the status of its dependencies is reported by `/health/ready` ([§17.2](17-conventions.md)),
- container image tags: `ghcr.io/trybun/<service>:X.Y.Z`, plus moving tags `:X.Y` and `:X`, which point to the highest release of their series (a PATCH release of a maintenance branch does not move `:X` away from a newer MINOR release). The deployment package always pins the exact version `X.Y.Z` and never uses `latest`. The GitHub Release of the highest version is marked as the latest release.

## 2.12 Rule 12 – One pattern per problem and per user situation

For every recurring problem in the code – where a file belongs, how an endpoint checks permissions, how a change triggers side effects, how the web application reads and changes data – **and for every recurring situation the user experiences** – what the application does after an action succeeds, fails or is under way, where the focus goes, what a screen reader is told, how an error is shown – the project uses **exactly one pattern**. Code written by different agents at different times must read as if one team wrote it, and the application must behave as if one team designed it: users learn a behaviour once and meet it everywhere (Shneiderman: "consistent sequences of actions should be required in similar situations"; Nielsen's "consistency and standards").

**A user situation** is what the user does and needs to learn from the application at that moment, not the component or the screen: one behaviour for every action would be uniform, not consistent (GOV.UK: "be consistent, not uniform"). Removing a domain from an organization and removing a member from a project are one situation (a row I removed leaves the list I stay on); removing a domain and deleting the organization are two (the page I am on goes away in the second). The catalogue names the situations it covers. Where it is unclear whether two places are the same situation, the agent asks the maintainer instead of deciding.

Rule 12 is **subordinate to Rule 1**, and for user situations also to **Rule 2**: the patterns of code come from the conventions of each technology, the patterns of user situations from established UI/UX practice; all are recorded in the pattern catalogue ([18-code-patterns.md](18-code-patterns.md)). A pattern that costs the user a step the situation does not need is changed as a pattern, never shortened in one place.

- Before writing code, the agent looks up the pattern for each problem in the catalogue and follows its **reference implementation** ([§18.9](18-code-patterns.md#189-enforcement-and-changes)) in structure, naming, error handling and tests.
- The agent never introduces a second way of solving a problem or a user situation the catalogue covers, even where it considers another approach better. A better approach is proposed as a change of the pattern.
- A recurring problem or user situation the catalogue does not cover: its first implementation proposes the pattern in the catalogue in the same pull request, for every place where the situation occurs, marked as a specification change for approval (Rule 8).
- Changing a pattern requires an ADR approved by a human ([§2.14](#214-agent-workflow)). The same pull request updates the catalogue, the reference implementation and the affected skills; existing code is migrated in it or in **one** task added to the implementation plan that lists every remaining place and names the stage or group by which it is done. The old pattern is marked deprecated in the catalogue until then, and review rejects new uses of it. Two patterns for the same problem never coexist without such a task; a migration without a deadline is not one (*Software Engineering at Google*, ch. 15: a deprecation without a deadline "often lacks enforcement").
- **An exception** is a place inside a situation where a property of that place makes the pattern fail the user – e.g. the action cannot be undone, or its result is not visible where the user works. It is a specification change for approval (Rule 8), recorded in the catalogue next to the pattern with the property that justifies it. Exceptions stay few (Shneiderman: "comprehensible and limited in number"): a second exception for the same property means the pattern itself is changed to cover it.
- Patterns that can be checked automatically are enforced by lint rules in CI.

## 2.13 Definition of Done

An implementation task is done only when:

1. the solution has been checked against conventions and best practices (Rule 1),
2. the user path has been verified for the minimum number of steps (Rule 2),
3. user documentation has been created or updated (Rule 3),
4. the product tour has been created or updated if the change affects a view covered by a tour (Rule 4),
5. README.md reflects the current state of the project (Rule 5),
6. new components are reusable and UI components have a component catalog entry (Rule 6),
7. knowledge gained during the task has been recorded in project memory and the memory index is up to date (Rule 7),
8. the specification reflects the change, and any change of requirements is marked for approval (Rule 8),
9. the UI works on phones, tablets and desktop and is verified on these viewports (Rule 9),
10. no new known vulnerabilities are introduced and new dependencies are at their latest stable version (Rule 10),
11. commits follow Conventional Commits and breaking changes are marked with the steps required from the Administrator (Rule 11),
12. the change follows the pattern catalogue for code and for user situations – every place it touches behaves as the pattern of its situation says, or as an exception recorded next to it –, a place elsewhere that the change shows to differ is listed in the pull request and in a migration task, and a new or changed pattern is proposed for approval (Rule 12),
13. tests pass and the new functionality is covered by tests,
14. all automated quality gates in CI pass,
15. the change has been reviewed and approved – by a human, or by the review and QA gates of the delivery workflow the maintainer runs ([`SDLC.md`](../../SDLC.md), [ADR 0011](../adr/0011-maintainer-account-and-workflow-approval.md)); changes of requirements always by the maintainer (Rule 8).

## 2.14 Agent workflow

### Agent instructions in the repository

- The repository contains **`AGENTS.md`** (the open convention for coding-agent instructions) with a condensed version of these rules, project conventions, build and test commands and a link to this specification. Tool-specific files (e.g. `CLAUDE.md`) reference `AGENTS.md` instead of duplicating it.
- This specification lives in the repository (`docs/spec/`) and is versioned with the code.
- At the start of every session, the agent reads the project memory index (Rule 7).
- Before starting a task, the agent reads the specification files the task refers to (and the glossary), and the memory topic files relevant to the task.

### Tasks and changes

- Work is split into **small, well-defined tasks**. Every task names the specification sections it implements.
- One task = one pull request of limited scope, easy for a human to review.
- Agents never push directly to the main branch. The main branch is protected and accepts changes only through pull requests with green CI.
- The project's own agents (run by the maintainer, e.g. through Cezar) act on GitHub with the **maintainer's account** ([§16.5](16-open-source.md), [ADR 0011](../adr/0011-maintainer-account-and-workflow-approval.md)). They review, approve and merge pull requests only in the delivery workflows the maintainer runs ([`SDLC.md`](../../SDLC.md)). They never merge a change of requirements (Rule 8) on their own – only when the maintainer tells them in the session to merge that pull request – and never change repository settings, rulesets, environments, secrets or `v*` tags. Before merging a change of requirements at the maintainer's word, the agent posts a comment on the pull request – `🤖 Merging at the maintainer's instruction in the session (<task or session reference>).` – so its history shows that the maintainer decided the merge. External contributors and their agents use their own GitHub accounts ([§16.4](16-open-source.md)).
- If the implementation reveals a gap or contradiction in the specification, the agent **does not resolve it on its own**: it proposes a specification change marked for human approval (Rule 8).
- Significant technical decisions, including deliberate departures from conventions (Rule 1), are recorded as **ADRs** (Architecture Decision Records) in the repository.
- Other agents may be working on other tasks in parallel (separate worktrees, e.g. through Cezar). Keep changes within the scope of the task and keep the branch up to date with `main` before opening a pull request.

### Working practices

These practices follow recommendations of the Claude Code team and apply to every agent.

- **Plan first, re-plan when it goes wrong.** For a non-trivial task the agent first writes a plan (in the change specification or the pull request description) and only then implements it. If the implementation goes sideways – repeated failures, growing workarounds, a design that no longer fits – the agent **stops, re-plans** and updates the plan or the change specification instead of pushing through with patches.
- **Learn from every correction.** When a human corrects the agent, the agent makes sure the mistake does not repeat:
  - a specific pitfall or technique → project memory (`.ai/memory/`, Rule 7),
  - a general working rule → a proposed change to `AGENTS.md` in the pull request, for human approval.
- **Question earlier rules and decisions.** Rules, decisions, non-goals and "kept on purpose" notes were written for the project as it was then, and some without weighing their consequences. At every stage – a new feature, a new step of a plan, a design change – the agent checks whether one that touches its work now blocks a better solution or the growth of the product, and what keeping it costs and brings. When it does, the agent says so and proposes a change with its consequences through the path that owns it: a change specification, a specification change for approval ([§2.8](#28-rule-8--the-specification-is-kept-up-to-date)), an ADR, or a change of `AGENTS.md` and this section. The maintainer decides, and until then the rule stands: the agent never follows a blocking rule silently and never breaks it. Examples: #531 (removing the dark theme, decided and then reversed) and #532 (default looks to be recorded as "kept on purpose", overtaken by the Plane direction, #581).
- **Decide for the whole system, not only for the case.** A solution is judged both as the best answer for its case and by what it brings to, and changes in, the whole system; the best answer for one place is still a worse one when users meet a different behaviour elsewhere in the same situation, or code solves the same problem two ways. Before recommending a solution or asking the user to choose, the agent:
  1. names the cross-cutting question the case belongs to (e.g. "how does the application confirm a change", not "does the domain list need a toast");
  2. lists every place where the same user situation or the same problem occurs and what happens there now, from the pattern catalogue ([§18](18-code-patterns.md)) and the code;
  3. states what the solution brings to the case and what it changes in the whole system.

  The three steps are written into the recommendation – its "whole system" part, the change specification or the pull request description –, so that the user and the review can check them. The outcome is one of four: the existing pattern is followed; the pattern is changed everywhere (Rule 12, ADR); an exception is recorded (Rule 12); or, where no pattern exists yet, a general pattern for every place found is proposed for approval before the case is decided. A topic is never split into per-case questions whose answers may add up to several patterns for one situation. Design systems ask the same of every contribution: "Consider similar patterns used in the product and justify in the issue when diverging from them" (GitLab, design contribution guide), starting "with an audit of similar patterns that already exist" (Primer).
- **Talk to the user in Polish.** The agent's conversation with the user in the session – answers, questions, status updates and summaries – is always in Polish. Everything the agent writes elsewhere – files, commits, pull requests, issues and comments on GitHub – keeps the language of Rule 5 (English; the Polish user documentation stays Polish).
- **Recommend an answer when offering choices.** Whenever the agent asks the user a question with proposed answer options (in prose or as clickable choices), it marks **one option as its recommendation** – listed first and labelled as recommended – and gives the reason in one sentence. If the agent genuinely has no preference, it says so and names what the choice depends on, so the user can decide in one step.
- **Turn repeated work into skills.** When the agent performs the same sequence of steps repeatedly, it proposes a project skill in `.ai/skills/` instead of repeating the steps by hand.
- **Fix the cause, never the gate.** When CI fails, the agent reads the logs and fixes the cause. It **never** disables, skips or weakens tests, lowers coverage or performance thresholds, adds exclusions to the coverage configuration, removes quality gates or adds suppressions (e.g. lint-disable comments, `@ts-ignore`, coverage-ignore comments) to make CI pass. If a gate itself is wrong, the agent proposes changing it as a separate, explained change for human approval.
- **Self-review before the pull request.** Before opening a pull request the agent reviews its own diff against the specification, the code patterns (Rule 12) and the Definition of Done and asks: *knowing everything I know now, is there a simpler, cleaner solution?* If so, it reworks the change before handing it over for review.

### Branching and merging

- **Trunk-based development**: short-lived branches from `main`, one per task, merged through pull requests with **squash merge**, so every merged PR is one Conventional Commit on `main`.
- The squash commit takes the **PR title** as its title and the commit messages as its body, so the PR title must be a Conventional Commit with a scope from the list below (or none); commitlint checks it.
- `main` is protected by the ruleset "Protect main" (no bypass actors): a pull request is required; the CI gates below are its required status checks; squash is the only merge method; force pushes and deletion are blocked. It requires no approval: only accounts with write access – the maintainer and collaborators – can merge, and approval follows the delivery workflow ([§16.3](16-open-source.md), [ADR 0011](../adr/0011-maintainer-account-and-workflow-approval.md)). Branches are deleted after merge.
- Branch names: `<type>/<short-description>` with the Conventional Commit type of the change (`feat/`, `fix/`, `docs/`, `chore/`, …), as the Open Mercato skills create them – `fix/issue-123-short-description` for an issue; `S0-01-short-description` for tasks of the implementation plan; `cez/<id>` for branches created by Cezar; maintenance branches `release/X.Y.x` only according to Rule 11.
- Commit scopes form a closed list: `web`, `server`, `ui`, `contracts`, `i18n`, `config` (shared tooling: `@trybun/tsconfig`, `@trybun/eslint-config`, root configuration), `deploy` (Docker Compose, Caddy, Keycloak configuration, install, update and backup scripts), `docs` (user documentation), `spec`, `plan`, `adr`, `agents` (`AGENTS.md`, `CLAUDE.md`, `SDLC.md`, `.ai/skills/`, the agent pipeline configuration), `runs` (execution plans of agent runs in `.ai/runs/`), `memory` (`.ai/memory/`), `brand`, `repo` (community and GitHub files), `ci`, `deps`, `release`. A new scope is added by changing this list. The scope is optional for repository-wide changes (e.g. `chore: …`). The commit message check (commitlint) enforces this list.
- Commit messages and the DCO sign-off ([§16.3](16-open-source.md)) are checked before they reach the remote, with the rules and exemptions of CI, so a wrong message or a missing sign-off is fixed locally and never needs a force push (#438, #445): the Git hooks in `.githooks/` – `commit-msg` runs commitlint on every commit and merge commit, `pre-push` runs both CI checks (`scripts/check-commit-messages.js`, `scripts/check-dco.js`) on the commits the push adds – those on no remote-tracking branch yet, so commits already published (checked when they were pushed) are not checked again (`scripts/check-pushed-commits.js`); it reports every failing commit of both checks and how to fix it, then stops the push. `pnpm install` turns them on by setting `core.hooksPath` to `.githooks` (`prepare` script, `scripts/install-git-hooks.js`; no hook manager); it keeps the developer's own hooks – a `core.hooksPath` set to another directory, or active hooks in `.git/hooks/`, which the setting would switch off – and says so. The hooks give fast feedback only – `--no-verify` skips them, which agents never do – and CI stays the gate.

### Architecture Decision Records

- ADRs are stored in `docs/adr/` as `NNNN-short-title.md` (sequential number, kebab-case) in the **MADR** format: context, decision, considered options, consequences, status (`proposed`, `accepted`, `superseded by NNNN`).
- `docs/adr/README.md` is the index. ADRs are never deleted; a changed decision gets a new ADR that supersedes the old one.

### Testing approach

- **Unit tests** (Vitest) for domain logic: visibility, permissions, status transitions, SLA calculation, scheduling.
- **Integration tests** (Vitest + Testcontainers) run against real PostgreSQL and Valkey; the database is never mocked. External HTTP services (GitHub, e-mail provider) are simulated with MSW.
- **Component tests**: every Storybook story of `@trybun/ui` runs as a test in Chromium (Vitest browser mode with `@storybook/addon-vitest`), once in the light and once in the dark theme: its interaction test (`play`) and the axe check of the accessibility gate below. A third run, in forced colours, checks the focus indicators of every story instead of the axe check ([§18.6](18-code-patterns.md#186-ui-components)). A story also fails on an error of next-intl and on output to `console.error` or `console.warn` it did not expect ([ADR 0012](../adr/0012-web-component-tests.md), amendment 5).
- **Permission tests**: every row of the permission matrix ([§7.5](07-users-organizations-permissions.md)) is an automated test, for both allowed and denied cases.
- **E2E tests** (Playwright) cover the key user paths on phone, tablet and desktop viewports (Rule 9) and include accessibility checks (axe).
- Test data is created with **factories** (`@faker-js/faker`); tests never depend on each other's data. A separate, deterministic **demo dataset** is used for the local and test environments, documentation screenshots and product tours.

### Automated quality gates

Every pull request passes at least the following in CI:

- formatting and lint,
- type checking in strict mode (TypeScript `strict`),
- unit, integration and E2E tests with the coverage thresholds below; E2E on phone, tablet and desktop viewports (Rule 9),
- Lighthouse mobile performance and accessibility budget (Rule 9, [§2.9](#29-rule-9--designed-for-phones-and-tablets-from-the-start)),
- accessibility tests with axe ([§13.4](13-non-functional.md)): rule tags `wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`; zero violations of impact `serious` or `critical`,
- security analysis: dependency review and vulnerability audit (Rule 10), secret scanning, static application security testing (SAST), license check,
- specification consistency check: links and `§N.M` references (Rule 8),
- building all applications, with the first-load check of the application shell ([§2.9](#29-rule-9--designed-for-phones-and-tablets-from-the-start)).

**Coverage thresholds** (Vitest, V8 coverage; E2E tests are not counted):

| Scope | Lines | Branches |
|---|---|---|
| Domain modules of `apps/server` and `@trybun/contracts` | ≥ 80 % | ≥ 75 % |
| Every other package and application | ≥ 70 % | – |

- **Tests counted:** unit, component and integration tests. CI runs them together (`pnpm test:coverage`) and checks the thresholds once, on the combined result. A local `pnpm test` or `pnpm test:integration` run checks no thresholds, because a single run does not see the other half of the tests.
- **Files measured:** the source files (`src/`) of every application and package, except this closed list:

  | Excluded | Examples | Reason |
  |---|---|---|
  | Test code | `*.spec.ts(x)`, `*.integration.spec.ts`, the `test/` folders (factories, MSW handlers, set-up), `e2e/` | Not product code |
  | Storybook stories | `*.stories.tsx` | Documentation and test cases of components; the components themselves are measured through them |
  | Process entry points that only bootstrap | `apps/server/src/main.ts`, `apps/server/src/worker.ts` | Start-up wiring; covered by starting the built application and by E2E tests |
  | Generated code | Prisma client, `openapi-typescript` types, the Keycloak theme (login and e-mail messages, the tokens with their `@font-face` rules, the e-mail layout template) generated from `@trybun/i18n` and `@trybun/ui`, with the mark, its e-mail PNG and the favicon copied from `docs/brand/`, the font files with their licence from `@fontsource-variable/manrope` and the hand-written stylesheet and scripts from `docker/keycloak/theme-sources/`, each named by its content hash (#690) | Not written by hand; its source is tested |
  | Configuration files | `*.config.ts`, `*.config.mjs` (Vitest, Next.js, Playwright, ESLint, Prisma) | Tooling, not product code |
  | Type declarations | `*.d.ts` | No runtime code |
  | Database seed scripts | `apps/server/prisma/seed.ts` and the demo dataset | Tooling; the demo data is exercised by E2E tests |

- The list lives here and in one shared Vitest coverage configuration (the root `vitest.config.ts`); adding a pattern to it is a specification change for approval.
- Coverage-ignore comments in the code (`/* v8 ignore … */`, `/* istanbul ignore … */`, `/* c8 ignore … */`) are suppressions and are not allowed, like `@ts-ignore` and lint-disable comments; lint reports them.

**Tools of the gates:**

| Gate | Tool |
|---|---|
| SAST | GitHub CodeQL |
| Secret scanning | GitHub secret scanning with push protection |
| Dependency review and license check | `actions/dependency-review-action` with a license allowlist |
| Vulnerability audit of the lockfile | `pnpm audit` (high and critical block); daily on `main`, every severity, reported through the tracking issue |
| Container image scan (release and daily, [§15.4](15-deployment.md)) | Trivy; daily results in GitHub code scanning (SARIF) |
| SBOM (release) | Syft, CycloneDX format |
| Commit messages | commitlint (Conventional Commits, closed scope list) for the title of the pull request and its commits (project script `scripts/check-commit-messages.js`; the same check runs before the push in the `pre-push` Git hook, see Branching and merging); Dependabot's commits are exempt – it chooses the case of their subject – and the title of its pull requests is corrected before merge; so are the commits of the release app of release-please ([ADR 0006](../adr/0006-release-pipeline.md)) |
| DCO ([§16.3](16-open-source.md)) | Project script `scripts/check-dco.js` (job `DCO sign-off`; the same check runs before the push in the `pre-push` Git hook, see Branching and merging) |
| Specification consistency | link checker (lychee) and a project script for `§N.M` references |

**License policy** ([§16.1](16-open-source.md)):

- Allowed for npm dependencies: MIT, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0, 0BSD, MIT-0, BlueOak-1.0.0, CC0-1.0, Unlicense, Python-2.0, and CC-BY-4.0 for data packages (e.g. `caniuse-lite`).
- Denied for npm dependencies: AGPL, GPL, SSPL and other strong copyleft or source-available licenses.
- Documented exceptions (listed in the allowlist configuration with a reason): MPL-2.0 for development-only dependencies (e.g. `axe-core`); LGPL for dynamically loaded optional binaries (e.g. libvips of `sharp`); OFL-1.1 for fonts (e.g. the brand typeface Manrope).
- Third-party services running in their own containers (e.g. ClamAV, GPL-2.0) are aggregated, not linked, and are allowed.

### Agent safety

- Before adding a dependency, the agent follows Rule 10 ([§2.10](#210-rule-10--dependencies-are-monitored-and-kept-up-to-date)): the package must exist, be actively maintained and widely used, have no known vulnerabilities and a compatible license. This also protects against packages whose names imitate popular libraries.
- Agents have no access to production secrets or production data. They work with test data.
