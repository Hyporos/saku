# Design loop

A Claude Code plugin for the way Brian makes design choices: Claude builds a page of live options, Brian opens it on his phone and picks, and the pick comes back to Claude. The pick becomes a numbered decision the same day, and the built thing must match it. It works for any project; what is special about a project lives in one small config file.

## What changed in 0.2.1

- **One recommended option per question.** Each question marks one option `recommended` in page.json, with one short line on why; the page shows a Recommended tag on it, and the build and `dl check` fail a question with none or two (owner, 2026-12-10). `dl selftest` proves both catch it.

## What changed in 0.2.0

- **Pages from a short file.** A round is now a `page.json` plus a snippet per option (or a small `screen.js`); one shared engine draws the phones, switches, motion helpers and picks bar. Shared screens live once in the project's page library instead of being copied into every round. Today's motion rounds had 40 to 80 KB of hand-written code and CSS each, plus 4 to 17 KB of their own check scripts; the example round is a 2 KB `page.json` and a 3.5 KB `screen.js`, a looks or words round needs no code at all, and no round writes its own check scripts.
- **Smaller pages.** The build drops every CSS rule and icon a page never uses. On today's 24 hub pages that alone takes 10 to 30% off the motion pages (timer 108 to 80 KB, photos 108 to 78 KB), and screenshots of every page at 390 and 1280 wide matched before and after (the odd mismatch did not repeat on a rerun). `dl slim` does the same to any hand-built page.
- **Phone and desktop from one page.** On a phone, one option at a time: tabs (A Fade, B Rise ...) and a swipe, with a dot on the picked one. On a desktop, the options side by side, plus "All at once" to play the same moment on every option together.
- **Picks come back without copy and paste.** Pages save picks, likes and notes into the hub as they are made; Claude reads them with one call. The copy button stays as the fallback, and the bar says which one is working.
- **Motion glitches in words.** `dl watch` traces every element of every phone while each play button runs, in normal and still mode, and writes a short report: snaps, shown or hidden with no fade, resizes, double images, text over text, blank frames, movement in still mode, and where each thing enters from. A whole page takes one to two minutes and needs no screenshots; frames are only recorded for what it flags. Run on today's Shoot motion page, it found the connection badge changing width with each word and pushing the M badge 20 to 33px.
- **One command, one first review.** `dl new` starts a round with the project's tokens, fonts and still-mode name filled in. `dl review <folder>` checks and watches every page and writes one `review.md`, so a cheaper model reads the batch first and the strongest model only fixes what it flags. Each skill now says which model does which step.
- **A taste file.** Each project keeps a short list of what the owner picked and corrected (no bounce, plain words, glitches caught before); every round reads it first, so first drafts land closer.
- **Leaner skills.** Each SKILL.md is short and says when to use it; detail sits in reference files read only when needed; no rule is written in two skills.
- **More checks.** `dl check` now also fails a phone with nothing in it, options that are not one at a time on a phone, picks that do not save, and the still-mode switch throwing; it warns on page controls under 44px and on a page over its size budget. `dl selftest` builds the templates and a fixture with one known glitch per button, and proves every check catches what it should.
- Fixed: the page heading showed `{{H1}}` instead of the title (the template filler skipped names with digits).

## What it does

| Skill | Use it when | What happens |
| --- | --- | --- |
| `pick-round` | You have to choose a look, a control, a screen, a motion, a word | One page with working phones for each option, checked by scripts, filed in the hub; your pick is a decision the same day, and the build is checked against it, pick by pick |
| `design-pass` | A pass over the whole app on one theme (all the motion, all the error states) | Every moment listed, a style picked first, then one round per screen built in parallel; settled rows move into the project's doc |
| `name-round` | Naming an app or a feature | Many ideas, each checked (.com and .app, stores, the web, US marks), with tap-to-check links for the EU and worldwide registers; finalists shown on the real graphics |
| `audit-pass` | "Check everything is consistent", or after a batch of picks | Finds clashes, gaps and stale links, fixes the obvious ones, and gives you one "what's left" page |
| `hub` | Always, quietly | One private page that holds every page made for you (To pick, To view, Done) and keeps your picks; plus a row in your Master Index |

Skills start on their own when the request fits, or by name: `/design-loop:pick-round`.

## The command

`node <plugin>/scripts/dl.js <command>` (inside skills: `.claude/skills/design-loop-kit/scripts/dl.js`):

| Command | What it does |
| --- | --- |
| `new <folder> [--title ...] [--from <round>] [--kind motion, static or names]` | starts a round with the project's settings |
| `build <folder>` | makes the page, slimmed |
| `check <page>` | 320, 390 and 1280 wide: overflow, cut text, empty phones, tabs, one recommended option per question, pick, copy, saving, size |
| `watch <page> [--modes normal,still]` | the motion report for every play button |
| `review <folder>` | check and watch every page, one `review.md` |
| `slim <page>` | shrinks a hand-built page |
| `selftest` | proves the build and every check on known cases |

## Install it in a project

**From a folder (now):** start Claude Code with the plugin folder:

```
claude --plugin-dir /path/to/design-loop
```

Or add it to a local marketplace once and install it by name (a `marketplace.json` that lists this folder, then `/plugin marketplace add <path>` and `/plugin install design-loop@<marketplace>`).

**From a marketplace (later):** put this folder in its own git repository with a `.claude-plugin/marketplace.json` that lists it, then in each project:

```
/plugin install design-loop --marketplace <owner>/<repo>
```

The scripts need Node and Playwright with Chromium (`npm i -D playwright && npx playwright install chromium`), plus `curl` and `python3` for the domain check.

## The config file

Each project gets `.claude/design-loop.json`. Copy `config.example.json` and fill it in:

| Field | What it is |
| --- | --- |
| `project`, `owner` | names used on pages and in messages |
| `mode` | `cloud` (private artifacts and the hub), `pc` (local pages), or `auto` |
| `docs.decisions` | where numbered decisions live; `docs.openDecisions` is the heading of the ones only you decide |
| `docs.designSystem`, `docs.motion`, `docs.gaps` | tokens and components; every animation; what has no pick yet |
| `docs.mistakes`, `docs.handoff`, `docs.reminders` | rules learned the hard way; where the work stands; check requests for your phone |
| `docs.realValues` | the doc that lists the real numbers a page may show |
| `docs.taste` | your picks and corrections in short lines, read before every round |
| `hub.url`, `hub.title` | the hub artifact (empty until the first one is made) |
| `masterIndex.url`, `masterIndex.project` | your Master Index and the project name its rows use |
| `page.font`, `page.tokens` | the page font and the file holding the project's colours for pages |
| `page.lib` | the project's page library: its phone parts, shared by every round |
| `page.icons` | icon set, stroke and package |
| `page.phone`, `page.landscape` | the phone the frames show, in dp; when sideways frames are allowed |
| `page.phoneLayout` | `swipe` (one option at a time on phones) or `stack` |
| `page.checkWidths` | the widths every page is checked at (320, 390, 1280) |
| `page.stillName`, `page.stillHint`, `page.stillFadeMs` | what the platform calls "no animations", and the fade that replaces motion |
| `page.slowFactor`, `page.watchFactor` | Slow motion on pages (4x); the slow-down for frame-by-frame checks (10x) |
| `page.buzzes` | vibration patterns the pages may play, or leave out |
| `words.noEmDash`, `words.replyLines` | no em dashes in anything for you; how long replies may be |
| `pc.companion`, `pc.previewPort`, `pc.open`, `pc.neverUsePorts` | the PC's companion command, its preview port, how to open your browser, ports never to touch |

## Two ways of working

- **Cloud (on your phone):** every page is a file of the hub. You open the hub, pick, and your picks are saved there for Claude; "Copy my picks" still works if saving does not.
- **PC:** pages are served on your machine (through the project's companion if it has one, so options can show the real app live), opened in your browser, and your clicks are read back directly.

## Inside

- `skills/`: the five skills, each short, with longer notes beside them.
- `kit/`: the engine (`build.js`, `core.js`, the page parts) and the templates: [kit/README.md](kit/README.md).
- `scripts/`: `dl.js` (the command), `check-page.js`, `watch-frames.js`, `slim.js`, `rdap.sh` (domains and the register links).
- `tests/glitch-round/`: the fixture `dl selftest` uses: one known glitch per button and one clean fade.
