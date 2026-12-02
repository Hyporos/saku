# Docs

Last updated: 2026-12-02

Every Saku doc, what it covers, and when to read and update it. Start with [AGENTS.md](../AGENTS.md). When you add, rename or remove a doc, change its row here in the same commit.

## Rules and process

| Doc | What it covers | Read it when | Update it when |
|---|---|---|---|
| [AGENTS.md](../AGENTS.md) | Every rule: session start, non-negotiables, Saku's own rules, code style, definition of done, Git, when to stop and ask, living docs | Before any work | A rule changes (only when Brian says so) |
| [CLAUDE.md](../CLAUDE.md) | Imports AGENTS.md, plus Claude Code only: how to talk to Brian, pages for him, cloud sessions, models, path rules, auditors, hooks, Windows | Loaded by Claude Code | Claude-specific behaviour changes |
| [handoff.md](handoff.md) | Where the work stands: done, waiting on Brian, next | At session start | The state moves on (replace, don't append) |
| [reminders.md](reminders.md) | Steps only Brian or his PC can do, and the cloud-files line | At session start | Something waits on him, or is done |
| [mistakes.md](mistakes.md) | One-line rules past mistakes taught | At session start | A mistake teaches a rule |
| [mistakes-log.md](mistakes-log.md) | What happened behind each rule | When a rule's reason isn't clear | A mistake costs real debugging time |
| [decisions.md](decisions.md) | The index of numbered decisions (the entries are in `docs/decisions/`, in parts by number) and the Open decisions | Before questioning a choice or starting an open item | A decision is made, a pick comes back, an open item is answered |
| [artifacts.md](artifacts.md) | The Saku hub and the Master Index rows | Making a page for Brian | The filing protocol changes |
| [taste.md](taste.md) | Brian's picks and corrections that a first draft should already follow | Before drawing any pick round or building UI | A pick or correction shows a lasting preference |
| [backlog.md](backlog.md) | Half-built features and the major upgrades | Planning work | Something is finished or found half built |
| [design-moments.md](design-moments.md) | What is left of the design pass: the open rows only | Before drawing a round or fixing a detail | A row closes; the list is deleted when none is left |
| [motion.md](motion.md) | Every animation in the panel: what triggers it, what moves, how long, its Reduce motion row, and the loading rule | Adding or changing anything that moves | An animation or duration changes |

## The product

| Doc | What it covers | Read it when | Update it when |
|---|---|---|---|
| [README.md](../README.md) | What Saku is, the two apps, the main commands | Setting up | Setup or the layout changes |
| [apps/bot/ARCHITECTURE.md](../apps/bot/ARCHITECTURE.md) | The bot's layout and why, access tiers, the API, chat, screenshot matching, testing, deliberate oddities, where ids live | Before moving a bot file or adding a folder | The layout or a reason changes |
| [bot.md](bot.md) | Writing a command, `/help`, how a reply is written, schemas, scheduled jobs | Touching a command, schema or job | Those conventions change |
| [webapp.md](webapp.md) | The webapp's stack, auth server, admin panel and its rules | Touching the webapp | It changes |
| [webapp-theme.md](webapp-theme.md) | Every token (colour, contrast, shape, depth, motion), icons, the rule that components use them and the shared parts, how overlays mount and unmount, the phone patterns | Changing how the panel looks or moves | A token, shared part or the overlay hook changes |
| [webapp-screens.md](webapp-screens.md) | How each admin screen and the member dashboard look on a phone and a computer: lists, detail pages, the scanner, the dashboard | Building or changing a screen | A screen's layout changes |
| [deploy.md](deploy.md) | Where each app runs (together on Sparked Host, or apart), the Discord portal, every env var, the tunnel | Deploying or adding an env var | Hosting, portal settings or env vars change |
| [backups.md](backups.md) | The weekly database dump and how to test a restore | Setting up or checking backups | The backup steps change |
| [privacy.md](privacy.md) | What Saku stores about people, where it goes, how long | Touching stored or sent personal data | That changes |
| [apps/bot/README.md](../apps/bot/README.md), [apps/webapp/README.md](../apps/webapp/README.md) | Each app in short: running and testing it | Working in one app | Its commands change |

## Agent setup

| Path | What it is |
|---|---|
| `.claude/settings.json` | Allowed commands, the guard hook, helper model, no attribution |
| `.claude/hooks/guard.mjs` | Blocks risky git (AGENTS.md, Git); self-test `guard.test.mjs` |
| `.claude/rules/` | Short notes that load when you open bot commands, the bot API or the webapp |
| `.claude/agents/` | Read-only auditors: commands, security, docs drift |
| `.claude/skills/` | The design-loop skills, a copy of Brian's plugin (CLAUDE.md, Pages for Brian) |
| `.claude/design-loop.json` | Saku's settings for those skills |
| `design/page-lib/` | Saku's parts for pick-round pages |
| `scripts/docs-check.mjs` | `pnpm docs:check` (AGENTS.md, Living docs) |
| `.github/workflows/check.yml` | GitHub Actions runs `pnpm check` on every push and pull request (Node 22, pnpm 10, no secrets) |
| `.github/copilot-instructions.md` and one in each app | Short pointers here for Copilot |
