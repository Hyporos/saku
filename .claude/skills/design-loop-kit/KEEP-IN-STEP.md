# Design loop: the repo copy

Last updated: 2026-12-10

The five skills beside this folder (`hub`, `pick-round`, `design-pass`, `audit-pass`, `name-round`) and this folder (the page kit, the `dl` scripts and their self-test) are a copy of the design-loop plugin, version 0.2.1 (`plugin.json`). The copy is here so cloud sessions, which have no local plugins, can run pick rounds and keep the hub (decision 1 in `docs/decisions.md`).

- **The master copy** is the plugin on Brian's PC: `~/.claude/local-plugins/plugins/design-loop`. Change it there, never here.
- **Keep the two in step:** after any change to the master, run `node .claude/skills/design-loop-kit/sync.mjs` from the repo root and commit the result. `--check` lists what differs and fails if anything does. A fix made in a cloud session goes back to the master in the same week, then is synced.
- **Ahead of the master since 2026-12-10:** 0.2.1 (one Recommended option per question) was made here in a cloud session. Until it is copied back to the PC (the Reminders), `--check` lists those files and a plain sync run would undo the change: copy it back first.
- **What differs on purpose:** in the copied Markdown, `${CLAUDE_PLUGIN_ROOT}` (set only for an installed plugin) reads `.claude/skills/design-loop-kit`, so `dl` is `node .claude/skills/design-loop-kit/scripts/dl.js`, run from the repo root. Scripts are byte for byte.
- **On the PC both are loaded:** the plugin's skills answer as `design-loop:pick-round` and the repo's as `pick-round`. They are the same text; use either.
- The project's settings are `.claude/design-loop.json`; the project's page library is `design/page-lib/`.
