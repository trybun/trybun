# 0021 – An empty list or view is one `Empty` with three uses

- Status: accepted
- Date: 2026-12-13
- Deciders: the maintainer (`@dtk7c2`), who chose the variants and the place of the create action on 2026-12-11 ([decisions of step 3 of #719](https://github.com/trybun/trybun/issues/719#issuecomment-7614911028)) and the look, the copy and **Clear filters** on 2026-12-13 ([decisions of step 3c](https://github.com/trybun/trybun/issues/719#issuecomment-7675261533), on the [research](https://github.com/trybun/trybun/issues/719#issuecomment-7675159974)), and accepted this record after the QA of #748 on 2026-12-13
- Specification: [§18.2](../spec/18-code-patterns.md#182-quick-reference), [§18.5](../spec/18-code-patterns.md#185-web-application), [§5.7](../spec/05-visibility-and-search.md)
- Issues: #412, #719 (step 3c)

## Context and problem statement

An empty list said so with `EmptyText`, one muted line, whatever the reason: a team that has not
created anything yet, filters that match nothing, an empty Archived tab, a predefined view that
is empty for good reason. Only the own filters of the ticket list offered a way on (**Clear
filters**, a link); a predefined view offered none (#412). The empty portal root was a `Notice`,
rendered differently by the server and by the browser.

How should an empty list or view look, what should it say, and which way on should it offer?

## Decision drivers

- Established practice of empty states (Primer Blankslate, GitLab Pajamas, Carbon, Polaris,
  Atlassian, Cloudscape, shadcn `Empty`, Plane).
- WCAG 2.2: 1.3.1 (a real heading), 4.1.3 (a change of the results said by a status), 2.4.3
  (the focus after the way on goes away).
- Rule 12: one pattern for every empty list or view; `EmptyText` stays for a small section.

## Considered options

1. **One `Empty` (icon, heading, description, at most one action) with three uses** – first use,
   no results, informational – the design systems above.
2. **`EmptyText` everywhere, with an optional action** – the compact text of Carbon "if space is
   limited"; no heading, so no place in the outline, and no distinction between the uses.
3. **`Notice` for empty lists** – the page notice, left-aligned reading text; made for a page that
   only informs, not for the area of a list.

Within option 1 the research compared an icon, an illustration or text only; centred or
left-aligned; a state or an action as the first-use heading; **Clear filters** in the empty state
or in the filter bar, clearing the search too or not; replacing a table or keeping its headers.

## Decision outcome

Option 1, with the maintainer's choices:

- `Empty` of `@trybun/ui` replaces the whole list – a table with its column headers (Carbon,
  Primer, Polaris) –, centred, without a frame, at Primer's compact size, the description up to
  ~380 px. An optional lucide icon in a muted 40 px tile, decorative: the object's icon of the
  navigation, the search icon for no results. A real heading at the size of a group heading, its
  level continuing the page. `reading` for the portal.
- **First use**: the state as the heading ("No projects"), a sentence on what appears here and
  why, and the create action of the page with its label – only when the person may create; the
  page-header button stays.
- **No results**: a heading that names the object, a sentence that suggests a change, and **Clear
  filters**, a secondary button that resets the whole view – the search field too – never
  **Create**. The query and the filters are not repeated: they stay visible in their controls.
- **Informational**: the state and where its items come from, no action – an empty Archived
  tab; a predefined ticket view says what it gathers and offers **Show all tickets** (#412).
- **Show all tickets** – a link, as the views are addresses – and **Clear filters** go with the
  empty state, so the focus first moves to the heading of the page, which names the list.
- `Empty` is no live region. A change of the view, the filters or the search that leaves the list
  empty says the heading of the empty state through the announcer of the page
  (`useEmptyAnnouncement`; the ticket list, the accounts): a status of its own would stay silent
  when one empty list follows another with the same text, as the server renders each new address
  with its data (review of #748). The list as the page loads it is not announced.
- The empty portal root is one `Empty` for the server and the browser, with **My tickets** when the
  person has tickets. A whole view without the permission it needs stays a `Notice` (a new ticket
  without a project). `EmptyText` stays for a small section inside a page (My tickets on the
  project home, the sections of a record, dialogs).
- Tone: no jokes, blame, "Oops" or exclamations; the description does not repeat the heading.

### Consequences

- Every empty list or view tells first use, no results and an empty archive apart, and offers the
  way on that fits.
- A list whose create action lives in its page header receives it as `createAction`.
- The pages that name a list give their heading an id (`TICKET_LIST_HEADING_ID`,
  `ACCOUNTS_HEADING_ID`, `PageHeader` `headingId`).
