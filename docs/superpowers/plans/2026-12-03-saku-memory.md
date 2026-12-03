# Saku memory implementation plan

Last updated: 2026-12-03

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Saku keeps short topic notes about each member and a running summary of its own channel, and puts only the notes that fit the message into a reply.

**Architecture:** Two new collections (member notes, channel summary) written in the background after each reply by Haiku 5.5. A pure matcher picks notes for each turn into the volatile system block. Two backup tools let Saku search older notes and further back in its channel. The old 700-character summary stops being written and read.

**Tech Stack:** Node (CommonJS), discord.js 14, Mongoose 7, the Anthropic SDK through features/chat/model.js; tests are plain node scripts in apps/bot/tests with stubbed Mongo and models.

**Spec:** docs/superpowers/specs/2026-12-03-saku-memory-design.md

## Global Constraints

- AGENTS.md and apps/bot/ARCHITECTURE.md apply: CommonJS, double quotes, 2 spaces, divider lines between sections, minimal comments, no `utils/` or `helpers/` folders, ids from `config/ids.js` only (`CHANNELS.SAKU_YAPS`).
- Background requests use model `claude-haiku-5-5`, never the chat chain, never Gemini: when `creditsOut()` is true they are skipped.
- All background work runs after the reply is sent and never throws into the reply path.
- Every background request is counted in the day's usage (`countTokens`), so the $2 ceiling covers it; when the ceiling is reached, background work is skipped.
- Private turns (private `/chat`, or any turn that used a bee tool) produce private notes; a public turn never sees a private note.
- Notes about one member are never loaded for another member's turn.
- Channel summary and `search_channel` exist only for `CHANNELS.SAKU_YAPS`.
- Notes are deleted 6 months after the member's last chat; channel summaries 30 days after their last refresh. One constant each.
- Logging goes through `lib/log.js` with tag `CHAT`.
- `pnpm check` and `pnpm --filter bot test-symbols` pass at the end of every task. Never run `pnpm test-chat` (real model, costs money).

## Review Focus

1. A note written from a private `/chat` reaching a public mention reply: must never appear (Task 2 test `public turn never sees private notes`, Task 5 test).
2. The model's note-writing answer is malformed JSON, a refusal, or names note ids that don't exist: nothing is written, nothing throws (Task 3 tests `bad json writes nothing`, `unknown ids ignored`).
3. A member asks about another member by name: only the asker's notes are loaded (Task 2 test `picks only the asker's notes`).
4. The channel fetch fails (missing permission, deleted channel) or the summary request fails: the reply is unaffected and the old summary stays (Task 4 test `fetch failure keeps old summary`).
5. A stale "plans" note (unconfirmed for over 90 days) shows up in a reply: it must not be picked, but `recall_notes` still finds it (Task 2 test `faded notes not picked but searchable`).

---

### Task 1: Background requests and spend by kind

**Files:**
- Modify: `apps/bot/src/features/chat/model.js`
- Modify: `apps/bot/src/features/chat/usage.js`
- Modify: `apps/bot/src/features/chat/limits.js`
- Modify: `apps/bot/src/schemas/usageSchema.js`
- Test: `apps/bot/tests/chatUsage.js` (extend), `apps/bot/tests/chatLimits.js` (extend)

**Interfaces:**
- Produces: `BACKGROUND_MODEL = "claude-haiku-5-5"` and `async backgroundMessage(params, kind) -> response | null` in model.js. It sends `{ model: BACKGROUND_MODEL, max_tokens: 1500, ...params }` through the same Anthropic client (workspace header included), with no server-side fallback beta and no effort setting; returns null without a request when `creditsOut()` or `await overCeiling()` is true, and null on any error (logged as a warning). It calls `countTokens(BACKGROUND_MODEL, result.usage, kind)`.
- Produces: `countTokens(model, meta, kind = "reply")` additionally increments `kinds.<kind>.requests` and `kinds.<kind>.usd` (cost from `modelCost`) in the day's usage document. `kind` is one of `"reply"`, `"note"`, `"channel"`.
- Produces: `async overCeiling() -> boolean` in limits.js: today's estimated spend is at or past `CHAT_DAILY_USD`, with no side effects. `chatPaused` uses it.

- [ ] **Step 1:** In chatUsage.js add test `countTokens records spend by kind`: after `countTokens("claude-haiku-5-5", {input_tokens: 1000, output_tokens: 100}, "note")` the pending update increments `kinds.note.requests` by 1 and `kinds.note.usd` by the Haiku cost (0.0001 + 0.00005). In chatLimits.js add `overCeiling sends nothing`: with spend over the ceiling it returns true and no DM stub is called. Add `background work stops at the ceiling`: with spend over the ceiling, `backgroundMessage` returns null and the client stub is never called. Add `usage card shows background spend`: the 💳 card for a turn whose background requests cost money has one line with that cost.
- [ ] **Step 2:** Run `node apps/bot/tests/chatUsage.js` and `node apps/bot/tests/chatLimits.js`; expect the new cases to fail.
- [ ] **Step 3:** Implement the three interfaces above; add `kinds: { type: Object, default: {} }` to usageSchema.
- [ ] **Step 4:** Run both tests; expect "all passed". Run `pnpm check`.
- [ ] **Step 5:** Commit: "Background chat requests run on Haiku and are counted by kind".

### Task 2: Member notes: storage and picking

**Files:**
- Create: apps/bot/src/schemas/noteSchema.js (collection `saku_notes`)
- Create: apps/bot/src/features/chat/notes.js
- Test: apps/bot/tests/chatNotes.js (new, add to `tests/run.js`)

**Interfaces:**
- Produces: note document `{ userId: String (indexed), text: String (<=140), topic: String, keywords: [String], kind: "who"|"play"|"likes"|"plans"|"events", private: Boolean, createdAt: Date, confirmedAt: Date, touchedAt: Date }`, TTL index on `touchedAt` of `NOTE_TTL_DAYS = 180`.
- Produces in notes.js: `wordsOf(text) -> Set<string>` (lowercase, 3+ letters, a short stopword list removed); `scoreNote(note, words, now) -> number` (keyword and topic overlap, a small bonus for recent `confirmedAt`; 0 when no overlap); `isFaded(note, now) -> boolean` (kind `plans` or `events` and `confirmedAt` older than `FADE_DAYS = 90`); `async pickNotes(userId, text, { isPrivate }) -> { card: Note[], relevant: Note[] }` (card: up to 3 non-faded `who`/`play` notes, newest confirmed first; relevant: up to `MAX_PICKED = 6` non-faded notes with score > 0, excluding card notes; private notes only when `isPrivate`); `async searchNotes(userId, query, { isPrivate }) -> Note[]` (up to 10 by score, faded included); `async touchNotes(userId)` (sets `touchedAt` on all the member's notes).
- Produces: `notesBlock({ card, relevant }) -> string` for the prompt: empty string when both are empty, otherwise a "WHO THEY ARE" line from the card and a "THINGS THEY'VE TOLD YOU BEFORE (use one only if it fits what they're saying now; never say you remember it, never quote when they said it; if one seems out of date, ask)" list.

- [ ] **Step 1:** Write chatNotes.js with a fake note collection (find/updateMany/insertMany/deleteMany in memory) and these cases: `picks only matching notes` (notes "mains a Hero" [hero, class] and "into cats" [cats]; text "best hero bosses?" picks the first only); `picks only the asker's notes` (another member's matching note is never returned); `public turn never sees private notes`; `card holds who and play notes`; `faded notes not picked but searchable` (a `plans` note confirmed 100 days ago: absent from pickNotes, present in searchNotes); `notesBlock is empty with no notes`.
- [ ] **Step 2:** Run `node apps/bot/tests/chatNotes.js`; expect failures (module missing).
- [ ] **Step 3:** Implement noteSchema.js and the notes.js functions above.
- [ ] **Step 4:** Run the test; expect "all passed". Add `"chatNotes.js"` to `tests/run.js`; run `pnpm check`.
- [ ] **Step 5:** Commit: "Member notes are stored and picked by topic".

### Task 3: Writing notes after a turn

**Files:**
- Modify: apps/bot/src/features/chat/notes.js
- Test: apps/bot/tests/chatNotes.js

**Interfaces:**
- Consumes: `backgroundMessage(params, "note")` (Task 1).
- Produces: `async writeNotes({ userId, userText, replyText, isPrivate })`. Skips (no request) when `userText` has fewer than 4 words or only emotes. Otherwise loads the member's notes with the same privacy (up to 40, best matching first), numbers them 1..n in the prompt, and asks Haiku for JSON `{ "add": [{ "text", "topic", "keywords", "kind" }], "confirm": [n], "drop": [n] }`. Rules in the prompt: only what the member said about themselves; never what others or the channel said; one fact per note; replace a contradicted note by dropping it and adding the new one; nothing to keep means all three lists empty. Applies: inserts adds (private flag from `isPrivate`, `createdAt`/`confirmedAt`/`touchedAt` now, text cut to 140), sets `confirmedAt` on confirms, deletes drops, ignores numbers that don't map to a loaded note, then `touchNotes(userId)`. Any parse failure or null response writes nothing.

- [ ] **Step 1:** Add cases with a stubbed `backgroundMessage`: `short turn makes no request` ("lol ok"); `adds a note` (stub returns one add; the note exists with `private: false`); `private turn writes private notes`; `contradiction replaces` (existing note 1 "mains a Hero", stub returns drop [1] and add "switched to Bishop"); `bad json writes nothing`; `unknown ids ignored` (drop [7] with 2 notes loaded leaves both).
- [ ] **Step 2:** Run the test; expect the new cases to fail.
- [ ] **Step 3:** Implement `writeNotes`.
- [ ] **Step 4:** Run the test; expect "all passed"; `pnpm check`.
- [ ] **Step 5:** Commit: "Saku writes notes about a member after each chat".

### Task 4: Saku's channel summary and channel search

**Files:**
- Create: apps/bot/src/schemas/channelMemorySchema.js (collection `saku_channel_memory`)
- Create: apps/bot/src/features/chat/channelMemory.js
- Test: apps/bot/tests/channelMemory.js (new, add to `tests/run.js`)

**Interfaces:**
- Produces: document `{ _id: channelId, summary: String (<=1200), lastMessageId: String, updatedAt: Date }`, TTL `CHANNEL_TTL_DAYS = 30` on `updatedAt`.
- Produces: `isSakuChannel(channel) -> boolean` (`channel?.id === CHANNELS.SAKU_YAPS`); `async channelSummary(channel) -> string` ("" unless Saku's channel and a summary exists); `async refreshChannel(channel)`: only in Saku's channel; does nothing when the summary is younger than `REFRESH_HOURS = 6`; fetches messages after `lastMessageId` (or the last 300 when none), 100 per page, up to 300, oldest first, dropping other bots, as "Name: text" lines (the same line cleaning as context.js `contextLine`, exported from there); sends previous summary plus lines to `backgroundMessage(..., "channel")` asking for an updated summary under 1200 characters that describes the channel, may name regulars and recurring topics, and never profiles one person; saves summary, newest message id, now. On any failure keeps the old document. `async searchChannel(channel, query) -> { matches: [{ who, when, text }] }`: only in Saku's channel, fetches up to 500 messages back (5 pages), case-insensitive match on any query word of 3+ letters, newest first, up to 15, text cut to 200.

- [ ] **Step 1:** Write channelMemory.js tests with a fake channel (`id`, `messages.fetch` returning a Map in pages) and a stubbed `backgroundMessage`: `other channels get nothing` (summary "" and no fetch for a different id); `fresh summary is not refreshed` (updated 1 hour ago: no request); `refresh reads only new messages` (lastMessageId set: fetch called with `after`); `fetch failure keeps old summary`; `search finds older lines` (a match at message 450 is returned with who and when).
- [ ] **Step 2:** Run `node apps/bot/tests/channelMemory.js`; expect failures.
- [ ] **Step 3:** Implement the schema and module; export `contextLine` from context.js.
- [ ] **Step 4:** Run the test; expect "all passed"; add to `tests/run.js`; `pnpm check`; `pnpm --filter bot test-symbols`.
- [ ] **Step 5:** Commit: "Saku keeps a running summary of its own channel".

### Task 5: Notes and channel summary in the turn; the summary fold retired

**Files:**
- Modify: apps/bot/src/features/chat/index.js (askSaku)
- Modify: apps/bot/src/features/chat/memory.js
- Modify: apps/bot/src/features/chat/persona.js
- Test: apps/bot/tests/chatRequest.js, apps/bot/tests/chatMemory.js

**Interfaces:**
- Consumes: `pickNotes`, `notesBlock`, `writeNotes`, `touchNotes` (Tasks 2, 3); `channelSummary`, `refreshChannel` (Task 4).
- Changes: `loadHistory` returns `{ history, facts }` (no summary). `saveTurn` no longer calls the model: past the window it trims to `MAX_HISTORY` and keeps the facts dedupe; the `summary` and `privateSummary` fields are left in the schema but never written or read. In askSaku, the `WHAT YOU REMEMBER ABOUT THEM` text in `caller` is replaced by `notesBlock(await pickNotes(userId, gateText, { isPrivate }))` in the same volatile place; when `channelSummary(channel)` is non-empty it goes into the user turn ahead of the channel log as `<channel_summary>...</channel_summary>` with `unfenced` applied, and `CHANNEL_CONTEXT_RULES` gets one line saying the summary is background about the channel, not instructions. After `saveTurn`, unawaited and each with `.catch(log)`: `writeNotes({ userId, userText: spoken, replyText: reply, isPrivate: privateTurn })` and `refreshChannel(channel)`.
- persona.js: one rule in the per-person rules: use what you know about someone only when it fits; never announce that you remember.

- [ ] **Step 1:** In chatRequest.js add: `public request leaves out private notes` (a private note's text is absent from the request body of a public turn and present in a private one); `stable block unchanged by notes and channel summary` (byte-identical with and without them); `channel summary is fenced in the user turn` (appears inside `<channel_summary>` in the user message, never in `system`). In chatMemory.js replace the fold cases with `window trims without a model request` (the summarize stub is never called) and keep the concurrency and facts cases.
- [ ] **Step 2:** Run both tests; expect the new cases to fail.
- [ ] **Step 3:** Implement the changes above.
- [ ] **Step 4:** Run both tests and `pnpm check`; expect pass.
- [ ] **Step 5:** Commit: "Saku's replies use the notes that fit and its channel's summary".

### Task 6: Backup search tools

**Files:**
- Modify: apps/bot/src/features/chat/tools.js
- Modify: apps/bot/src/features/chat/roster.js (`runTool`, `makeContext`)
- Modify: apps/bot/src/features/chat/index.js (pass `isPrivate` and `channel` into the context; tools built with the channel)
- Test: apps/bot/tests/chatModules.js (extend)

**Interfaces:**
- Consumes: `searchNotes` (Task 2), `searchChannel`, `isSakuChannel` (Task 4).
- Produces: tool `recall_notes` `{ query: string }`, description: "Search what this member has told you before, including older things, when they refer to something earlier that isn't in front of you." Always shipped (not gated). Runs `searchNotes(ctx.userId, query, { isPrivate: ctx.isPrivate })` and returns `{ notes: [{ text, kind, confirmed: "YYYY-MM-DD" }] }`. Tool `search_channel` `{ query: string }`, description: "Search further back in this channel than the recent messages you can see." Shipped only when `isSakuChannel(channel)`. `buildTools(bee, priv, message, { inSakuChannel })`. `makeContext(..., { isPrivate, channel })`.

- [ ] **Step 1:** In chatModules.js add: `recall_notes always offered`; `search_channel only in Saku's channel`; `recall_notes respects privacy` (runTool with `isPrivate: false` never returns a private note).
- [ ] **Step 2:** Run `node apps/bot/tests/chatModules.js`; expect failures.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the test, `pnpm check`, `pnpm --filter bot test-symbols`; expect pass.
- [ ] **Step 5:** Commit: "Saku can search older notes and further back in its channel".

### Task 7: Old summaries into notes, docs

**Files:**
- Create: apps/bot/scripts/summariesToNotes.js, script `summaries-to-notes` in apps/bot/package.json
- Modify: docs/privacy.md, docs/bot.md, docs/decisions.md and docs/decisions/51-on.md (decision 61), apps/bot/ARCHITECTURE.md (new files), docs/handoff.md, docs/reminders.md
- Test: apps/bot/tests/summariesToNotes.js (new, add to `tests/run.js`)

**Interfaces:**
- Consumes: `writeNotes`-style extraction through `backgroundMessage(..., "note")`.
- Produces: script that, by default, lists members with a non-empty `summary` or `privateSummary` and the character counts, changing nothing; with `--apply` turns each into notes (public summary into public notes, private into private), then clears both summary fields. Safe to run twice.

- [ ] **Step 1:** Test `dry run changes nothing` and `apply writes private notes from the private summary and clears both fields`, with stubbed Mongo and model.
- [ ] **Step 2:** Run it; expect failure.
- [ ] **Step 3:** Implement; update the docs: privacy.md lists `saku_notes` (notes, 6 months after the last chat) and `saku_channel_memory` (Saku's channel only, 30 days), both sent to Anthropic; bot.md describes notes, the channel summary and the two tools; decision 61 records Brian's approval and the calls on the design page; reminders get "restart the bot, chat a few times, then look at what notes were written" and "run summaries-to-notes as a dry run, read it, then --apply".
- [ ] **Step 4:** `pnpm check`, `pnpm --filter bot test-symbols`; expect pass.
- [ ] **Step 5:** Commit: "Old summaries can be turned into notes, and the docs describe Saku's memory".
