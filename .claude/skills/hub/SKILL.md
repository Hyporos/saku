---
name: hub
description: Use when a page for the owner is published, picked, replaced or retired, when picks need reading back, when the owner asks where a page is, or to start a hub for a project that has none. Keeps the one private hub artifact that holds every page (To pick, To view, Done), reads the picks pages save into it, and keeps the Master Index row current.
---

# The hub

One private artifact per project: its page is an index, its files are every page made for the owner. URL: config `hub.url` (`.claude/design-loop.json`). PC mode with no artifacts: the same index sits in the scratch folder of pages; skip the Master Index.

## The index

Three groups, newest first: **To pick** (waiting on the owner), **To view** (reference pages), **Done** (dimmed, "Picked: <what>"). One row per page: a bold name, one short line, a chevron, and `data-key` set to the page's page.json `key` (the row then shows the picks saved for it). Template: [index-template.html](index-template.html). Pages link back with "‹ All pages".

## Add or change a page

1. `read` the hub with the Artifact tool and `list` its files (`scope: "files"`), so the publish knows every path.
2. Take the index from the read, without the outer wrapper the read adds; add or move its row.
3. Republish to the same URL: the index as `file_path`, the new or changed page in `files` (`{"<page>.html": "<path>"}`). Pages left out are kept; never resend one you did not change. Leave `capabilities` out on a republish (it keeps the hub's db).
4. One line to the owner: the hub link and the question.

## Picks come back by themselves

Pages built with the kit save the owner's picks, likes and notes as they go, into the hub's db, one document per page: `picks/<key>` with `picks`, `names`, `likes`, `notes`, `line` and `at`. Read them with `ArtifactData` (`url` the hub): `list` the collection `picks`, or `get` `picks/<key>`. The copy button stays as the fallback, and the page says which one is working ("Saved for Claude as you pick", or "use Copy my picks").

The hub needs `capabilities: {db: {}}` on its first publish (or one publish that adds it). After that first publish, check once: open a page in the hub, pick, then `get` its row. If nothing arrives, the pages' files are not getting the db in this runtime: say so to the owner in one line and use the copy line.

## Start a hub

Copy the template into the scratchpad, set its title, publish it with `icon` (e.g. `folder`) and `capabilities: {db: {}}`, put its URL in the config, and give it a Master Index row.

## Master Index

If the config has `masterIndex.url`, every artifact made for the owner gets a row there the same day, written with `ArtifactData` (never by republishing that page): `set` `items/<id>` (`<id>` the last segment of the artifact's URL) with `title`, `url`, `project` (config `masterIndex.project`), `kind` (Mockups and picks, Questions, Plan, Checklist, Report, Update, Database page, Research, Reference or Tool), `state` (`open`, `on hold`, `done` or `dropped`), `next` (at most 12 words: what is left and who it waits on; empty when done or dropped), `why` (at most 15 words), `date` (YYYY-MM-DD), `superseded_by` (the title of the page that replaced it, or empty).

- The hub's own row: `get` it and `update` its `next` whenever To pick changes.
- A page's state changes: `get` its row and `update` it. The owner changes states too: never overwrite one they set without a reason. A replaced page: `update` its `superseded_by`.

## Never

Delete the hub, a page in it, or a Master Index row the owner still uses, without asking. Publish secrets, private data or raw captures into it.
