# Webapp

Last updated: 2026-11-28

The Saku admin panel in `apps/webapp`: what it is built with, how its parts fit, and its rules. Hosting and env vars: [deploy.md](deploy.md). File names inside `src/features/admin/` are moving in the current clean-up; trust the folder, check the file.

## Stack

- React 18, TypeScript in strict mode (`noUnusedLocals`, `noUnusedParameters`), Vite, Tailwind CSS 3.4, React Router 6.
- ESLint 9 flat config (`eslint.config.js`); lint runs with `--max-warnings 0`.
- `axios` for every request, with credentials. `dayjs` for dates (extend `utc` before UTC maths). `recharts` for graphs, each wrapped in `ResponsiveContainer`.
- Icons: `react-icons`, the Font Awesome set (`react-icons/fa`).
- `cn()` in `src/lib/utils.tsx` (`clsx` plus `tailwind-merge`) for conditional classes; `class-variance-authority` for components with variants.
- Storybook (`pnpm --filter saku-webapp storybook`, port 6006) holds stories for the shared components in `src/stories/`.
- No Redux and no other state library: state is local (`useState`, `useEffect`) plus the admin context.

## How it fits together

- `src/server.js` is an Express server: Discord OAuth (`/auth/login`, `/auth/callback`, `/auth/me`, `/auth/logout`), the session cookie, and `/bot/*`, which forwards to the bot's API with the shared secret after a bee check on admin paths. In dev it runs on 8000 beside Vite on 5173; on Vercel it runs as a function (`api/index.js`).
- The browser never calls the bot directly. API calls go to `/bot/...` on the webapp's own origin; `src/config/apiBase.ts` picks the base.
- Login: Discord returns to `/auth/callback`, the server reads the person's roles in the Saku guild, and stores `{ id, username, avatar, isBee }` in the session. `src/context/AuthContext.tsx` loads `/auth/me` on start; `useAuth()` reads it.
- Routes are in `src/App.tsx`. `/` goes to `/admin`; the `/admin/*` paths (users, characters, scores, exceptions, action log, scanner, scheduled tasks, and the user and character detail pages) all render `AdminPanel` behind a bee check. New protected routes use the same gate.
- `AppLayout` in `App.tsx` is `flex flex-col h-dvh`; a page that fills the rest of the height puts `flex flex-1 min-h-0` on its outer element.

## The admin panel (`src/features/admin/`)

- `context.tsx` holds what crosses tabs: navigation, the back trail, batch actions, modals. Add cross-tab behaviour there before patching a tab.
- Detail pages go back with the context's `backTrail` / `goBackFromTrail`, never `navigate(-1)` or a hard-coded path. Load the target's data before navigating, so the page doesn't flash.
- `tabs/` has one tab per admin section; `hooks/` the shared data fetching and state; `types.ts` every shape the admin area shares; `components/` its own parts.
- List data loads cache-first and refreshes in the background. Nexon rankings responses are not cached.
- Tables: with no rows, show the empty-state icon and words instead of column headers. Header sorting cycles ascending, descending, none. The Exceptions tab sorts by character name, descending, by default.
- `DatePicker` (`src/components/DatePicker.tsx`): `allowedDays` (0 is Sunday; `[3]` is Wednesday only, preferred over the older `wednesdayOnly`), `compact`, `align="right"`, and `clearable`, which only real filters use, never edit or create forms.

### The scanner tab

- `getCulvertWednesday(weekOffset)` gives the culvert Wednesday as an ISO date; `-1` is last week.
- `imageNotFoundNamesRef` maps each screenshot to the names read off it that matched nobody, so adding an exception can target that image.
- `historicalNames` (from finalized week snapshots) is what flags a name as "renamed or unlinked".
- The coverage panel is always shown, whatever the phase.

## Rules

- **Week dates render in UTC** (AGENTS.md, Saku's own rules): pass `timeZone: "UTC"` whenever a Wednesday is shown.
- **Theme tokens first.** Use `background`, `panel`, `tertiary` and `accent` instead of raw hex. Some status colours (the reds and greens in tables) are still raw hex in components; a new one becomes a token.
- **Types:** props interfaces sit in the component's file, named after it (`ChatMessageProps`); no `any` (use `unknown` and narrow); type hook results that aren't trivial; `as` only where TypeScript can't infer.
- **Names:** components `PascalCase.tsx` (pages are default exports in `pages/`, shared components named exports in `components/`); hooks `useThing.tsx` (or `.ts`); helpers `camelCase.tsx`.
- **Errors** from a request are logged or shown, never swallowed.
- **Done** means `pnpm webapp:lint` (0 warnings) and `pnpm webapp:build` pass: a type error fails the Vercel build.

## Tailwind theme

From `tailwind.config.js`; font Karla (`font-karla`), body text white.

| Token | Value | Use |
|---|---|---|
| `background` | `#292A30` | Page background |
| `panel` | `#222328` | Cards and panels |
| `tertiary` | `#C2C2C2` | Muted text, dividers |
| `accent` | `#FFC3C6` | Highlights, scores, links |
| `lavender` | `#E4C6FF` | A second highlight, used sparingly |

The config also defines `danger` (the same pink as `accent`) and `orange` (`#7C2D12`); the panel's orange tints today come from Tailwind's own `orange-800` and `orange-900`.

Pick rounds use the same values ([design/page-lib](../design/page-lib/README.md)).
