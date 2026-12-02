# Webapp screens

Last updated: 2026-12-02

How each admin screen and the member dashboard are laid out now, on a phone and a computer, after Brian's design rounds ([decisions 44 to 57](decisions.md#parts)). Part of [webapp.md](webapp.md). The shared parts and tokens are in [webapp-theme.md](webapp-theme.md) (phone patterns under [On a phone](webapp-theme.md#on-a-phone)); every animation is in [motion.md](motion.md).

## Rules that run through every screen

- **Done is green, pink is for what you can act on or open.** A name is pink only where it opens a page: character names in the Characters, Scores and Exceptions tables and a user's linked characters, and user names in the Users table. Archived names and names that open nothing are white ([decision 50](decisions/44-on.md#50-one-header-for-a-user-and-a-character-a-save-bar-and-pink-names-that-open-something-2026-12-02)). The phone rows copy the table cells' name colours, so change both together.
- **A week is written "Nov 25"** through `formatWeek` in `src/lib/culvertWeek.ts` (the year only when it is not this year, "Dec 31, 2025"), always in UTC. Stored weeks stay `YYYY-MM-DD`; the bot's action log entries and backup file names keep that form. A week option in a form is still typed as a date.
- **Phones get the same screens, not fewer.** Lists are two-line rows, dialogs and filters are bottom sheets, the admin top is one 56px bar, and the scanner works there too.
- **Confirm wording is short.** Unlink says where it goes: "It moves to Archived with its scores. You can restore it there for N days."; the user delete says the same of each character.

## Lists

- Every list tab (Users, Characters, Scores, Exceptions, Action Log, Scheduled Tasks, Archived) renders a table on a computer and a `PhoneList` on a phone. Under each name the small grey lines are: Characters, the Discord ID with copy, then Member Since and participation; Users, the ID, then how many are linked; Scores, week and score; Exceptions, the exception; Action Log, the user, then the category badge, action and target, then the date and time, with the details eye at the end; Scheduled Tasks, the job, then the schedule (with its tag), then "#channel · next run · in Xd". The highlights a table already had (pink 100%, red 0, the pink count) stay. A column head becomes an option of the Sort select.
- **Tick all:** the head box ticks the page. When more rows match than the page shows, the line "All N on this page are selected." offers "Select all M"; the batch bar's actions then act on every matching row. Ticks stay through page changes.
- **The batch bar** floats at the bottom centre with the count, Unlink Selected and Clear; on a phone it covers rows and the paging buttons at the end of the list. It shares its surface (`FLOATING_BAR`) with the character page's save bar.
- **A list that loads** keeps its header and filter bar and shows ten grey rows shaped like the table (`SkeletonRows`, or `PhoneList`'s loading rows). A tab puts `{loading ? <SkeletonRows widths={[...]} select actions /> : rows}` in its `tbody`, because `ListPanel` renders the table while loading. When a row's shape changes, change its skeleton widths so a loading row keeps its height.
- **An empty list** shows its icon and line centred with room around them, for every list. A failed load shows `ErrorState` with Retry.
- **Archived characters** ([decision 54](decisions/51-on.md#54-archived-characters-keep-the-switch-two-line-rows-a-pink-restore-and-an-empty-state-with-room-2026-12-02)) are the Characters tab's second view, with the switch left of the search box (below it on a phone) and the same Sort select. A phone row has the name and owner on top, "Removed in N days · N scores" under them and Restore at the end; Member Since and Unlinked are left out there. Restore is the primary pink button.
- **Scheduled Tasks:** a task that follows the game's reset shows a small `ResetTag` ("Reset") beside its time; tapping it opens the sentence under the time. A task that keeps another zone is tagged with that zone ("Tokyo time"). The rest of the tab is in [webapp.md](webapp.md).

## Detail pages (a user and a character)

- **One header** (`DetailHeader`, `DetailHeaderSkeleton`): a 56px picture (round for a user, square for a character's art), the name, one grey line (the nickname, or the level and class) and the actions in the same place: buttons on a computer, the three-dot menu on a phone with the red action (Unlink, Delete) last under a line. The user page has a "Discord ID" row with copy at the top of its info card.
- **Saving a character** is one save for both fields, Member Since and Graph Color, through a `SaveBar` at the bottom: it shows as soon as anything changed (a value put back is no change), with Discard and Save; "Character updated" and "Save failed" are its messages. It hides while a dialog or the side panel is open. Back, the side menu or any link to another page asks first, "Unsaved changes" and "Discard them and leave this page?" (`useLeaveGuard`, `guardLeave` in the admin context). Unlink or Transfer leaves without asking; Rename drops the change.
- A user's linked characters use the phone rows too, with "Member Since · Participation % (n/m) · N scores". A character's score history keeps its two-column table on a phone, which fits.
- The owner's name on a character page is pink and opens the user's page.

## The scanner

- **A phone gets the whole scanner** ([decision 51](decisions/51-on.md#51-the-scanner-works-on-a-phone-with-cards-only-and-a-quiet-screenshot-viewer-2026-12-02)). The empty upload box says "Choose screenshots" and "PNG, JPG or WEBP"; tapping it opens the phone's photos (no drag or paste). Thumbnails always show a remove X (white on a dark circle on a phone, a red cross on hover on a computer). Scan is the full-width small button with a 44px touch area.
- Results stack in the computer's order: Matched Scores (two-line rows: the pink name, then "score · status", with a Sort select), Scan Overview with Finalize, DB Week Coverage. On a phone these panels have no fixed height and the page scrolls; the coverage panel's Missing list sits under the scores, each part still capped and scrolling inside.
- **Scan Overview** is the four count cards only, two by two on a phone, with the week in its title (written with `formatWeek`). An issue card's button drops under its text when they do not fit side by side.
- **The screenshot viewer** is quiet: white arrows with no circle, a close X at the top right (the side panels' X), and the file name (12px, white at 70%) beside the counter under the picture. Its file name tooltip is hidden on a phone because it would push the page sideways.
- At 320 wide the date button drops under "Scanning for …" and the week drops under the title.

## The member dashboard

- The top is **one big figure**: Current Score large on the left, with Personal Best and Participation Rate stacked on the right, smaller. On a computer the Previous Scores panel is taller to keep the two columns level.
- With several characters the **name itself is the picker**: pink, with a small arrow, opening the same list as a Select (`Select asTitle`). It turns white on hover.
- The past-scores layout and the no-character notice are not picked and stay as built ([open decisions](decisions.md#open-decisions)).

## Other screens

- **The bees only page** shows Saku's picture at its full size, one line and two buttons. A new line saying who to ask was not picked.
- **Messages** (toasts) show a green tick for done. The Undo message after a delete is a corner card on a computer and spans the width on a phone, with its time line as before.
- **Link preview:** `index.html` carries the title, line and `og:image` tags, with `public/preview.png` (96 by 96, the logo) and the address https://sakubot.com ([decision 45](decisions/44-on.md#45-sakus-brand-stays-the-link-preview-is-a-small-card-2026-12-02)).
