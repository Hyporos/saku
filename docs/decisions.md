# Decisions

Last updated: 2026-11-28

What was decided for Saku, why, and what was rejected. Numbered, newest at the bottom; never renumber. Items waiting on Brian are under [Open decisions](#open-decisions) at the end: agents never decide those, and never treat one as picked.

Decision 1 is the 2026-11-28 workflow change. Decisions 2 to 8 were written down the same day from choices the repo already recorded (in `CLAUDE.md`, `apps/bot/ARCHITECTURE.md` and code comments); their original dates were not recorded.

## How to add one

1. Re-read the end of the list, so the number is the next free one. When several agents work at once, the main session hands out the numbers.
2. Add it at the end of the numbered list:
   - Heading: `### N. Title (YYYY-MM-DD)`, the title saying what was decided in a few plain words.
   - What was decided, in a short paragraph or bullets.
   - *Why:* in Brian's words where he gave them. *Rejected:* the options not taken, when there were any.
   - `Mockup:` the pick page link, when there is one. `Replaces decision N` / `Replaced by decision N`, written in both entries.
3. Commit it as `Decision N: <title>`, with every doc and comment the decision changes.

A pick from a pick round becomes a decision the same day (the `pick-round` skill). An answered open decision leaves the list below and becomes a numbered one.

## Numbered decisions

### 1. One rules file, the guard and the design loop from Brian's other repos (2026-11-28)

- `AGENTS.md` holds every rule for every tool and person; `CLAUDE.md` imports it and adds only Claude Code notes; the three `copilot-instructions.md` files point at AGENTS.md. Detail lives in `docs/`, one place per rule.
- `.claude/settings.json` starts clean: a short allow list of checks and read-only git, the guard hook, helpers on Sonnet, no attribution lines.
- The design-loop skills (`hub`, `pick-round`, `design-pass`, `audit-pass`, `name-round`) and `design-loop-kit` are a copy of the plugin on Brian's PC, so cloud sessions can run pick rounds; `sync.mjs --check` keeps them in step.
- Saku pages go in the Master Index under project "Other" (it has no Saku project).

*Why:* the same way of working as DeskHoppr, Farwand and Music Traveler, so any session finds the rules, the pending work and the open decisions in the same places.

### 2. Gemini only while the Anthropic credits are out

Chat and the screenshot reader run on Claude. When the Anthropic balance is empty and `GEMINI_API_KEY` is set, both switch to Gemini for 10 minutes at a time (`lib/transient.js`), then try Claude again. Without the key, an empty balance shows as an error.

### 3. The bot's API is one file per resource, with the secret checked once

`routes.js` was split into `apps/bot/src/api/`, one file per resource. The shared-secret gate is applied once, in `api/index.js`, to every route including the read ones, and `tests/api.js` checks no resource file applies it again. Shared mutable state between files (the scanner's cache) gets its own module (`scanCache.js`).

### 4. Command access lives on the command module

`tier`, `culvert` and `tiers` are declared on each command; `events/interactionCreate.js` reads those and nothing else. *Rejected:* name lists in `interactionCreate.js`, which drifted and left `/weekly` and `/event subtract` open.

### 5. Rankings use live characters; weekly totals use snapshots

`/rankings` and `/profile` rank from current characters, so a member is never placed behind people who left. `/weekly` and the graph's rank and median views read the finalized week snapshots, so past guild totals don't shrink as members leave. The two can differ for a finalized week, and that is intended.

### 6. Unlink snapshots last 90 days; week history forever

An unlinked character's snapshot (for `/character restore`) expires after 90 days; finalized week history never does. `/character link` always starts a character at zero; only `/character restore` puts history back.

### 7. The leaderboard image loads avatars its own way

`canvas/userRankingsCanvas.js` does not use the level card's cached avatar loader and keeps its own deadline and one-at-a-time lookups. *Rejected:* sharing the loader, tried and reverted: every version left real members drawn as "Unknown Member".

### 8. Birthdays are stored as a month

Only the month is kept: birthdays are announced together on the 1st, so the day was never used and asking for it only invited a parsing bug.

## Open decisions

Brian decides these; agents never do. Each has the recommendation from the 2026-11-28 audit. The comment after each keeps the audit's id for agents.

### Privacy and security

1. **Private chat can come back in public.** What members say in private `/chat`, and answers only bees should see, are stored with public chat and can be used in later public replies. Recommended: mark stored turns as private and keep them, and anything learned from them, out of public replies. <!-- chat-1 -->
2. **Chat spending has no ceiling,** only a 6 second wait per member. Recommended: a daily limit per member, a daily dollar ceiling that pauses chat and tells Brian, and one reply at a time per member. Needs his numbers. <!-- chat-3 -->
3. **The question-mark and card reactions.** Reacting on any Saku message posts a public "forgotten" reply; the card reaction has no wait; people outside the guild can trigger a paid call. Recommended: stay silent with no record, once per message, members only. <!-- chat-4 -->
4. **A privacy notice and forgetting people.** There is no privacy note and no way to be forgotten; chat memory, levels, birthdays and event rows stay after someone leaves. Recommended: a short privacy text (`/privacy` in the bot and a page on the webapp), `/chat forget`, an erase action for bees, deleting chat memory when someone leaves, and a maximum age for chat memory. Brian decides what happens to the levels, birthdays and culvert history of people who left. Today's facts: [privacy.md](privacy.md). <!-- chat-5, gaps-1, gaps-8, botcore-13 -->
5. **The bot's API is plain HTTP on a public port.** Recommended: put TLS in front (Cloudflare Tunnel or Caddy) or only accept connections from the webapp. Needs his host setup. <!-- sec-4 -->
6. **Logins drop on Vercel,** because sessions live in one server's memory. Options: a signed cookie session (recommended, nothing new to host) or sessions stored in Mongo. <!-- sec-7, gaps-7 -->
7. **The starboard copies from private channels.** A message with enough stars in a bee or admin channel is copied to the public board, and `/starboard random` shows text the author later edited out. Recommended: only channels everyone can see, and refresh on edit. <!-- botcore-6 -->
8. **How far `/say` reaches.** A bee can post as Saku where they can't post themselves and ping any role. Recommended: require the bee's own permissions in that channel, and only roles anyone may mention. <!-- botcore-7 -->
9. **Moving the channel log out of Saku's instructions.** Other members' messages sit where they carry more weight than they should. Changing that needs a `pnpm test-chat` run on the PC (real model, costs credits). Cleaning up display names, the cheap half, is done. <!-- chat-2 -->

### Culvert

10. **Changes to a finalized week don't show.** A rescan, a panel edit or `/gpq` on a finalized week never reaches `/weekly`, the rankings or the guild median, which read the week's snapshot. Options: every change also updates the snapshot (recommended), or finalized weeks refuse changes. <!-- culvert-2 -->
11. **`/guildprofile` shows made-up numbers.** Recommended: delete it, or build it for real. <!-- culvert-6 -->
12. **`/wos` attendance.** Weeks with no row don't count as missed. Recommended: count every finalized week since the member joined. <!-- culvert-8 -->
13. **Scheduled jobs and time zones.** Jobs run in the host's time zone with a hand-flipped daylight saving file that a deploy resets. Recommended: give every job its zone (America/Toronto) and drop the file. Needs the host's time zone confirmed so nothing moves by an hour. <!-- botcore-2 -->
14. **A birthday can be announced twice** after it is cleared or moved. Recommended: keep the "announced this year" mark. <!-- botcore-14 -->

### Webapp

15. **The member dashboard** is half built (one fixed character, a made-up chat line). Finish it or remove it. Until then, people who aren't bees get a plain "bees only" page. <!-- web-6, ux-11 -->
16. **Contrast.** Table headers, resting icons, field borders and the red text are too faint on the panel colour (below WCAG AA). A pick round can show options. <!-- ux-10 -->
17. **Wording.** "member of Saku" or "Saku guild"; deletes ask for confirmation but can't be undone. <!-- ux-15 -->

### Running it

18. **Backups.** Each week finalized from the panel writes a full roster copy on the bot host and none is ever removed; there is no plan for backing up Mongo. <!-- gaps-9 -->
19. **Automatic checks on GitHub.** Running the tests, lint and build on each push uses GitHub Actions minutes. <!-- gaps-6 -->
20. **Broken image links.** Embed icons and the dannis images point at Discord attachment links that have expired. They need hosting somewhere that lasts. <!-- gaps-11 -->
21. **How main moves:** a pull request Brian merges (as in DeskHoppr) or agents fast-forward it after the checks pass (as in Farwand). Until he picks, agents push their own branch only. <!-- main-flow -->
22. **Major upgrades:** Express 5, Mongoose 8 or 9, React 19, Vite 8, Tailwind 4, React Router 7 (clears the last two security advisories), cron 4, @google/genai 3, ESLint 10, TypeScript 7. Each needs its own pass with the bot run against Discord. Listed in [backlog.md](backlog.md). <!-- upgrades -->
23. **Outside services.** Nothing says whether reading Nexon's rankings site this way is allowed; whether the Gemini key's project is billed (billed projects are not used for training) is not confirmed. <!-- gaps-3, gaps-4 -->
24. **Licences.** The bot's `package.json` says ISC; the bundled Quicksand font ships without its licence text. <!-- gaps-12 -->
25. **The Master Index** has no Saku project, so Saku pages are filed under Other. <!-- master-index -->
