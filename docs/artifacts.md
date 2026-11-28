# Artifacts

Last updated: 2026-11-28

Pages made for Brian (pick rounds, reports, questions) are private artifacts. This is how they are filed.

## The Saku hub

One private hub page holds every Saku page, in To pick, To view and Done; the `hub` skill keeps it and reads back the picks pages save into it. Its link is `hub.url` in `.claude/design-loop.json`; while that is empty, the next session that makes a page starts the hub with the `hub` skill and writes the link there in the same change.

## Master Index

Every artifact made for Brian goes into the Master Index the same day: https://claude.ai/artifact/1Uis7hSCXLLiVJCFv6UY3c. Never republish that page; write its database with `ArtifactData` (url = the Master Index): `set` the document `items/<id>`, where `<id>` is the last segment of the new artifact's URL, with these fields:

| Field | Value |
|---|---|
| `title` | Starts with "Saku" |
| `url` | The artifact's link |
| `project` | `Other` (the index has no Saku project yet; an open decision) |
| `kind` | Mockups and picks, Questions, Plan, Checklist, Report, Update, Database page, Research, Reference or Tool |
| `state` | `open`, `on hold`, `done` or `dropped` |
| `next` | What's left and who it waits on, at most 12 words; empty when done or dropped |
| `why` | At most 15 words |
| `date` | YYYY-MM-DD |
| `superseded_by` | The title of the page that replaced it, or empty |

When a page's state changes, `get` its row and `update` it. Brian changes states himself, so never overwrite a state he set without a reason. The hub has its own row; update its `next` when its To pick group changes.

## Every page

- Short and plain, real Saku data only, nothing made up; upright phone frames for anything he picks.
- Saku's look: the colours and Karla from [webapp.md](webapp.md#tailwind-theme).
- Number every question (Q1, Q2 ...) so he can answer by number. No em dashes.
- Load the `artifact-design` skill before writing the page.
