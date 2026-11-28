# Saku webapp: Copilot instructions

Read `AGENTS.md` at the repo root (every rule), then `docs/webapp.md` (the stack, the auth server, the admin panel, the theme).

The things most often got wrong here:

- TypeScript strict mode: no unused imports or variables, no `any`.
- The bot's API is reached through the webapp's own `/bot/*` proxy, never called directly from the browser.
- Classes go through `cn()` from `src/lib/utils.tsx`; colours use the theme tokens in `tailwind.config.js`.
- Week dates are shown with `timeZone: "UTC"`.
