# Backlog

Last updated: 2026-11-28

Half-built features and known larger jobs, so they aren't lost. Nothing here is decided: what members or bees would see is Brian's call ([Open decisions](decisions.md#open-decisions)).

## Half built

1. **"Missing scores this week" toggle** on the scores tab: a `TODO` in `apps/webapp/src/components/Footer.tsx`.
2. **Panel versions of bot-only tools:** `/culvertping` and `/export` have no panel counterpart; the footer also lists an error console, crash log, job manager, backfill trigger and server status, none built. There is no health page.
3. **Members managing their own data:** no `/forget` and no way to clear chat memory (`/birthday clear` exists). Open decision 4.
4. **Restoring from a backup:** scan submits write roster copies on the bot host, but nothing reads them back.
5. **Removing a starboard copy on request:** a copy only goes when the original message is deleted.

## Major upgrades (open decision 22)

Each needs its own pass, with the bot run against Discord afterwards:

- Express 5
- Mongoose 8 or 9 (also lets `.npmrc` drop its `DEP0040` warning setting)
- React 19
- Vite 8
- Tailwind 4
- React Router 7 (clears the last two security advisories)
- cron 4
- @google/genai 3
- ESLint 10
- TypeScript 7
