# Saku bot: Copilot instructions

Read `AGENTS.md` at the repo root (every rule), then `apps/bot/ARCHITECTURE.md` (the layout and why) and `docs/bot.md` (commands, `/help`, schemas, jobs).

The things most often got wrong here:

- CommonJS only: `require` / `module.exports`, no `import`.
- Discord ids come from `src/config/ids.js` and checks use `isBee` / `isOwner`; never read an id from `process.env`.
- A command change updates `src/commands/utility/help.js` and the `[BEE]` / `[OWNER]` tags in the same change.
- Errors shown to a member start `Error - `.
