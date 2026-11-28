# Webapp

Last updated: 2026-11-28

The Saku admin panel in `apps/webapp`: what it is built with, how its parts fit, and its rules. Hosting and env vars: [deploy.md](deploy.md).

## Stack

- React 18, TypeScript in strict mode (`noUnusedLocals`, `noUnusedParameters`), Vite, Tailwind CSS 3.4, React Router 7 (the `react-router` package; import from `react-router`, `react-router-dom` is gone).
- ESLint 9 flat config (`eslint.config.js`); lint runs with `--max-warnings 0`.
- `axios` for every request, with credentials. `dayjs` for dates (extend `utc` before UTC maths). `recharts` for graphs, each wrapped in `ResponsiveContainer`.
- Icons: `react-icons`, the Font Awesome set (`react-icons/fa`).
- `cn()` in `src/lib/utils.tsx` (`clsx` plus `tailwind-merge`) for conditional classes; `class-variance-authority` for components with variants.
- Storybook (`pnpm --filter saku-webapp storybook`, port 6006) holds stories for the shared components in `src/stories/`.
- No Redux and no other state library: state is local (`useState`, `useEffect`) plus the admin context.

## How it fits together

- `src/server.js` is an Express server: Discord OAuth (`/auth/login`, `/auth/callback`, `/auth/me`, `/auth/logout`), the session cookie, and the `/bot/*` proxy to the bot's API. In dev it runs on 8000 beside Vite on 5173; on Vercel it runs as a function (`api/index.js`) and Vercel serves the built frontend. **Served by the bot** (`SERVE_WEBAPP`, [deploy.md](deploy.md#together-on-sparked-host)), the bot calls `createApp({ frontendDir, botApiUrl })`: it then also serves `dist/` (files under `assets/` cached for a year, `index.html` never cached, `index.html` for any other GET that is not under `/auth`, `/bot` or `/assets`), refuses to start when `dist/index.html` is missing, and the proxy goes to the bot's localhost address.
- **The proxy** needs a signed-in session on every `/bot/*` path (401 otherwise). It decides on the path the bot will receive (dot segments resolved, lowercased) and forwards only `FORWARDED_PREFIXES`: `/api/admin/`, `/api/character/`, `/api/rankings/` and `/api/user/`; anything else is a 404 even for a signed-in member, and so is any path with an encoded slash or backslash. Admin paths also need a bee in the session (403), and so does `/api/user/<id>` for anyone but that person: a member reads only their own user record. It adds `x-admin-secret` and `x-admin-user-id` and nothing else; the bot checks the bee role again itself, live ([ARCHITECTURE.md](../apps/bot/ARCHITECTURE.md#the-api-srcapi)). Limits: 300 requests a minute per signed-in user, 60 for the scanner's scan path, 60 a minute per address on `/auth`; bodies 100 KB, 10 MB for scans.
- **Login:** the OAuth `state` lives in its own short-lived cookie (path `/auth`), checked on the callback, so it survives another server instance answering.
- **The session is a signed cookie** (`saku_session`, decision 14 in [decisions.md](decisions.md)): nothing is kept in the server's memory, so any Vercel instance, or the bot's process, can read it. `encodeSession` / `decodeSession` in `src/server.js` sign it with `SESSION_SECRET` (HMAC SHA-256) and put the expiry inside it, 24 hours from login; a cookie that was edited, signed with another secret or is past its expiry counts as signed out. It is httpOnly, `SameSite=Lax`, secure in production. Every login writes a new one; logout clears it. It holds only the id, username, avatar and the bee and owner flags as worked out at login. Those flags only decide what the webapp shows and which paths it forwards: the bot checks the bee role again, live, on every admin call, so a bee who loses the role is refused by the bot at once, while their webapp session lasts until it expires. CORS allows `http://localhost:5173`, `WEB_ORIGIN`, `sakubot.com`, `www.sakubot.com` and a request's own origin, with credentials. In production the server refuses to start without `SESSION_SECRET`.
- **Ids:** the bee, Friends and owner ids the server checks are literals in `src/config/ids.js` (the same values as the bot's `config/ids.js`, which a Vercel deploy can't import). No id is read from env: `BEE_ROLE_ID`, `OWNER_ID` and `VITE_OWNER_ID` are gone.
- The browser never calls the bot directly. API calls go to `/bot/...` on the webapp's own origin; `src/config/apiBase.ts` picks the base.
- Login: Discord returns to `/auth/callback`, the server reads the person's roles in the Saku guild, and puts `{ id, username, avatar, isBee, isOwner }` in the session cookie (the owner always counts as a bee). `src/context/AuthContext.tsx` loads `/auth/me` on start; `useAuth()` reads it.
- Routes are in `src/App.tsx`. `/` goes to `/admin` for a bee and to `/dashboard` for anyone else; the `/admin/*` paths (users, characters, scores, exceptions, action log, scanner, scheduled tasks, and the user and character detail pages) all render `AdminPanel` behind `ProtectedRoute requireBee`, which sends a non-bee to `/bees-only` (`pages/BeesOnly.tsx`: says the admin panel is for bees, with a button to the dashboard and one to log out). New protected routes use the same gate. A bee switches between the admin and the dashboard from the header's account menu.
- **The member dashboard** (`/dashboard`, `pages/Dashboard.tsx`, decision 23 in [decisions.md](decisions.md)) shows the signed-in person's own characters and their culvert scores, for anyone signed in. It reads `/bot/api/user/<own id>` for the linked names (no record means none linked: it says to ask a bee to link one), then `/bot/api/character/<name>` for the scores and `/bot/api/rankings/<name>` for the picture, level and class (the page still shows the scores when the rankings fail or don't know the name). Several characters get a `Select` in the character box. The sums (this week's score, personal best, lifetime, participation, each week against the one before) are in `src/lib/characterStats.ts`, with a test. Every box has a fixed height, so the loading placeholder, the empty states and the loaded page take the same space; a failed load shows Retry.
- `AppLayout` in `App.tsx` is `flex flex-col h-dvh`; a page that fills the rest of the height puts `flex flex-1 min-h-0` on its outer element.

## The admin panel (`src/features/admin/`)

- `context.tsx` holds what crosses tabs: navigation, the back trail, batch actions, modals. Add cross-tab behaviour there before patching a tab.
- Detail pages go back with the context's `backTrail` / `goBackFromTrail`, never `navigate(-1)` or a hard-coded path. Load the target's data before navigating, so the page doesn't flash.
- The URL decides what shows, so the browser's Back and Forward, a typed address and a reload all work. `hooks/useRouteSync.ts` follows the path: a plain section path (`sectionForUrl` in `utils.ts`, with a test; `/admin` is Users) shows that section and closes any detail page, a detail path opens that user or character, and a tool path opens that tool.
- `tabs/` has one tab per admin section; `scanner/` the scanner tab's parts and logic (`useScanner.ts`, `logic.ts`, its panels); `hooks/` the shared data fetching and state (`useDataFetching`, `useAdminMutations`, `useModals` and the like); `types.ts` every shape the admin area shares; `components/` its own parts.
- List data loads cache-first and refreshes in the background. Nexon rankings responses are not cached.
- **Deletes** (decision 25 in [decisions.md](decisions.md)): deleting a score or an exception, one row or a selection, takes the rows out of the list at once and shows a toast with Undo for about six seconds (`UNDO_MS`). The DELETE is sent only when the toast runs out or is closed, or at once when the page is left or hidden (a `keepalive` request on `pagehide`, or when the tab is hidden, since a phone often drops a hidden tab without a `pagehide`; then the list refreshes in case the page comes back, from the back button's cache or a tab shown again), or when the admin panel unmounts. A score delete goes by the score's id, and its row is hidden by that id, so a score added or scanned again for the same week shows and is never removed with it. A row without an id goes by name and date instead, and any score write for that character and week (a save, an inline edit, a scan, a correction, finalize) sends that delete first and waits for it. A failed delete puts the rows back and says so. The queue is `pendingDeletes.ts` (with a test), driven by `hooks/usePendingDeletes.ts`; the waiting rows are left out of every view in `useDataFetching`. Deleting a user or a character takes their characters or scores with it, so those keep the confirm dialog, and so does clearing the action log. A user delete (one or a selection) removes the user record for good, but the bot first keeps a copy of each of their characters, scores included, so the confirm and the success message say they can be restored from the Characters tab's Archived view for `ARCHIVE_DAYS` days (`constants.ts`); the Archived count reloads after it.
- Tables: with no rows, show the empty-state icon and words instead of column headers. Header sorting cycles ascending, descending, none. The Exceptions tab sorts by character name, descending, by default.
- **The Characters tab** has one table with a switch above it, Active and Archived, each with its count (`components/ViewSwitch.tsx`, a radio group: Tab reaches it, the arrow keys, Home and End move it). Archived lists the unlinked characters that can still be restored (decision 6 in [decisions.md](decisions.md)), from `/bot/api/admin/archived-characters` (`hooks/useArchivedCharacters.ts`): name, owner, member since, scores, when it was unlinked and the days until it is removed, soonest first. Its row action is Restore, a confirm and a toast in the words `/character restore` uses in Discord (`archived.ts`, with a test), sent to `POST /bot/api/admin/archived-characters/<name>/restore` (a 404 or 409 from the bot shows as its own message, [decision 35](decisions/34-on.md#35-archived-characters-are-a-view-of-the-characters-table-and-restore-works-from-the-panel-2026-11-28)); every unlink made in the panel, single or batch, now also leaves a restorable snapshot, so it shows under Archived. The view is `?view=archived` in the URL, not a path, because `/admin/characters/<name>` is a character's page; any other section link goes back to Active, and Back and Forward move between the two views. Both views share the search box, so a typed name carries over; each keeps its own sort and page. The counts reload after a link, unlink, user delete or restore.
- **The Scheduled Tasks tab** shows the times the bot sends, in the bot's own zone (`timeZone` in the response, decision 21), and says once which zone that is ("Times are Toronto time", `zoneLabel` in `utils.ts`). There is no daylight saving switch. Each task may also carry its own `timeZone`: Monster Park and the weekly checklist follow the game's reset (00:00 UTC) all year. A row whose zone differs from the tab's shows its schedule moved into Toronto time, at the offset in force on its next run, with a short note under it that it follows the game's reset and so moves by an hour in Toronto time between summer and winter (`scheduleZone.ts`, with a test). A task without its own zone shows as before.
- `DatePicker` (`src/components/DatePicker.tsx`): `allowedDays` (0 is Sunday; `[3]` is Wednesday only, preferred over the older `wednesdayOnly`), `compact`, `align="right"`, and `clearable`, which only real filters use, never edit or create forms.

### The scanner tab

- `getCulvertWednesday(weekOffset)` (`src/lib/culvertWeek.ts`) gives the culvert Wednesday as an ISO date; `-1` is last week.
- `imageNotFoundNamesRef` (in `scanner/useScanner.ts`) maps each screenshot to the names read off it that matched nobody, so adding an exception can target that image.
- The bot's scanner route builds `historicalNames` from the finalized week snapshots, which flags a name as "renamed or unlinked"; the tab only shows it.
- The coverage panel is always shown, whatever the phase.

## Rules

- **Week dates render in UTC** (AGENTS.md, Saku's own rules): pass `timeZone: "UTC"` whenever a Wednesday is shown.
- **Theme tokens first.** Use `background`, `panel`, `tertiary` and `accent` instead of raw hex. Some status colours (the reds and greens in tables) are still raw hex in components; a new one becomes a token.
- **Text fields** take their edge from `FIELD_EDGE` (`lib/utils.tsx`), through `inputCls` in the admin: the resting edge, a pink edge when focused, a red edge when the field has `aria-invalid`, and a fainter edge with dimmer text when disabled. The date button has the same edge and states (its `invalid` prop). Mark a refused field with `aria-invalid` so its edge turns red along with the error line.
- **Types:** props interfaces sit in the component's file, named after it (`PreviousScoreProps`); no `any` (use `unknown` and narrow); type hook results that aren't trivial; `as` only where TypeScript can't infer.
- **Names:** components `PascalCase.tsx` (pages are default exports in `pages/`, shared components named exports in `components/`); hooks `useThing.tsx` (or `.ts`); helpers `camelCase.tsx`.
- **Errors** from a request are logged or shown, never swallowed.
- **The guild's name is Saku.** Where a sentence needs it, write "a member of Saku" (decision 25), never "the Saku guild" or "the guild".
- **Select:** pickers use `components/Select.tsx`; the old Dropdown is gone.
- **Done** means `pnpm webapp:lint` (0 warnings), `pnpm webapp:build` and `pnpm webapp:test` pass (Vitest, then `tests/server.js`, which drives the proxy, login, the session cookie and the served frontend over HTTP with signed cookies and a fake bot; no Discord, no network): a type error fails the Vercel build.

## Tailwind theme

From `tailwind.config.js`; font Karla (`font-karla`), body text white.

| Token | Value | Use |
|---|---|---|
| `background` | `#292A30` | Page background |
| `panel` | `#222328` | Cards and panels |
| `tertiary` | `#C2C2C2` | Muted text, dividers |
| `accent` | `#FFC3C6` | Highlights, scores, links |
| `lavender` | `#E4C6FF` | A second highlight, used sparingly |

The config also defines `danger` (reds for fills and borders, `danger-light` for icons), `success`, `warn` and the Discord blues; see `tailwind.config.js` for their values. The scanner's orange tints come from Tailwind's own oranges.

### Contrast tokens (decision 24)

Brian's picks from the hard-to-read text round, measured against `panel` (field edges also against the field's fill, `background`):

| Token | Value | Use |
|---|---|---|
| `tertiary-heading` | grey at 65% | Table headers and their sort arrows, the side menu's section names, the page's "Loading..." (4.57 to 1) |
| `tertiary-icon` | grey at half strength | The resting edit icon; hover still turns it pink (3.29 to 1) |
| `danger-icon` | red at 90% | The resting delete icon; hover still turns it full red (3.09 to 1) |
| `danger-text` | `#CA7272` | All red text: error lines, red words in titles, badges and the scanner's counts; also an invalid field's edge (4.60 to 1) |
| `tertiary-edge` | grey at 35% | Every text field's and the date button's edge (2.25 to 1 on the field, 2.30 on the panel) |
| `accent-edge` | pink at 70% | A focused field's edge |
| `tertiary-edge-off` | grey at 10% | A disabled field's edge |

The field edge is under the 3 to 1 minimum by Brian's choice: he asked for a value between the old edge (grey at 20%) and "just visible" (grey at half strength). Don't raise it. The focused, invalid and disabled edges were set so each stays clearly different from the resting one. Red icons other than delete (the cancel crosses, warning triangles) keep `danger` and `danger-light`.

Pick rounds use the same values ([design/page-lib](../design/page-lib/README.md)).
