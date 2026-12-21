---
title: Ticket view
description: The parts of a ticket for the team – title, description, files, fields and activity – and how changes are saved.
views: ['/tickets/[identifier]']
---

A ticket opens at its identifier, for example `/tickets/ERP-12`, also from the [ticket list](ticket-list.md). On a computer its fields are in a panel on the right; on a phone or a tablet they are in the **Details** section below the title, and on a phone each field opens its choices at the bottom of the screen.

You can change only what your role allows; everything else is shown as text. In an archived project the whole ticket is read-only, and a note says so.

## Header

- The **identifier**, for example `ERP-12`, with a button that copies it.
- The **title**. Select **Edit title**, change it, and select **Save** or press **Enter**; **Cancel** or **Esc** keeps the old title.
- Who opened the ticket and when, and where it came from: **User** (from the portal), **Developer** (the team) or **Integration**.

## Description and files

The description is shown formatted ([format text](../../end-user/reference/formatting-text.md)). Select **Edit** to change it, then **Save**. If you select **Cancel** or leave the page with unsaved text – through a link or with the back button of your browser or phone – Trybun asks "Discard your changes?" first. The files of the ticket are listed below the description ([attach files](../../end-user/how-to/attach-files.md)).

## Fields

| Field | Meaning and how it changes |
|---|---|
| **Status** | The internal status, grouped into **Initial**, **Active**, **Paused** and **Closed**; a ticket waiting for the requester also shows why – **Waiting for information** or **Waiting for confirmation**. See **Statuses** below |
| **Assignee** | Who works on the ticket. See **Assignment** below |
| **Type** | **Bug**, **Feature**, **Task** or **Question**; **Not set** for a ticket from the portal that nobody has classified yet. Changing the type never changes the description |
| **Priority** | **Low**, **Normal**, **High** or **Critical** |
| **Project** | The project of the ticket; it cannot be changed |
| **Requester** | Who reported the ticket |
| **Organization** | The organization of the requester, shown only when there is one |
| **Visibility** | Who among the customers sees a ticket from the portal: **Only me**, **My organization** or **All customers**, with a waiting or refused sharing request. See [Share a ticket with all customers](../how-to/share-a-ticket-with-all-customers.md) |
| **Created**, **Updated** | When the ticket was created and last changed, in your time zone |

To change many tickets in one step, use the list: see [Change many tickets at once](../how-to/change-many-tickets-at-once.md).

## Saving

Status, assignee, type, priority and visibility are saved as soon as you choose a value, and the field shows the new value at once. To go back to the previous value, choose it again. You can make the next change right away: it is saved after the one before. If saving takes longer than a moment, a spinner shows in the field.

Title and description are saved only when you select **Save**.

If a change cannot be saved – for example because someone else changed the ticket in the meantime – the field shows the saved value again with the reason below it, and Trybun shows the ticket again; text you typed in the title or description stays in the field, so you can save it again.

## Assignment

- **Project manager and Administrator**: choose any person who can be assigned in the project – search by name or GitHub login. **Assign to me** is the first choice when you can be assigned yourself, and **Unassigned** the last.
- **Developer**: **Assign to me** assigns the ticket to you, also when it is assigned to someone else; **Unassign me** removes you. A Developer cannot assign other people.

## Statuses

Choose the new status in **Status**:

- **Rejected** asks for the reason, which is required. The reason is added to the timeline as your public comment ([comments and internal notes](comments-and-internal-notes.md)).
- **Duplicate** asks for the **Original ticket** of the same project – enter its identifier, for example `ERP-7` or just `7`, check its title and select **Mark as duplicate**.
- **Done** in a project that asks requesters to confirm the solution ([project settings](project-settings.md)) moves the ticket to **Waiting for requester** instead. While the ticket waits, the sentence under **Status** says so: "The requester is asked to confirm that the problem is solved. Without an answer, the ticket closes automatically 7 days after the request."

To change a status back, choose the previous one; **Rejected** and **Duplicate** ask for more first.

## Activity

**Activity** lists everything that happened to the ticket, oldest first: who opened it, and every change of its title, description, type, priority, assignee, status, visibility and files, with the old and the new value. Changes made automatically show **System** instead of a person; a person whose account was deleted shows as **Deleted user**, and a person who has no name yet shows their GitHub login or **No name yet**. **Show more** at the end loads the later entries.

Comments and internal notes appear between these entries, and the form to write one is at the end: see [Comments and internal notes](comments-and-internal-notes.md).

Switch on **Hide events** to hide these entries and show only the comments and notes. Trybun remembers the choice for your account, so it applies on every device.
