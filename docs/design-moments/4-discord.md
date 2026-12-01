# Design moments 4: Saku in Discord

Last updated: 2026-12-01

Part of [design-moments.md](../design-moments.md), the working list for the whole-panel design pass. Classes are explained there.

## Saku in Discord

| # | Moment | Where | What exists or is decided | Needs |
| --- | --- | --- | --- | --- |
| X1 | Colour of Saku's messages | every embed and panel | Pink everywhere; staff log pastel green, salmon, blue; two other reds | Owner, round 9 |
| X2 | Pink declared many times | chart.js, profile.js, fun/starboard.js, help.js and about ten literals | 0xffc3c5 typed by hand | Fix: one exported ACCENT 0xffc3c5 imported everywhere |
| X3 | Graph background | domain/culvert/chart.js CHART_BG | #202222, greener than the cards | Fix: #222328, the panel and card colour |
| X4 | Saku Pink graph colour | chart.js GRAPH_COLOR, graphColor.js, webapp GRAPH_COLORS | 255,189,213: a member's stored graph colour, not the accent | Style |
| X5 | The graph picture | chart.js buildLineChart | Fill 0.2, points, tension 0.3, median dashed; system font | Owner, round 9 |
| X6 | Axis and legend greys | chart.js chartScales | 0.5 and 0.6 white for the same job | Fix: axis and legend text rgba(255,255,255,0.6) |
| X7 | Spread legend words | chart.js buildSpreadUrl | '25th %ile' beside the panel's '25th Percentile' | Fix: '25th Percentile', '75th Percentile', 'Median' |
| X8 | Graph legend and title | graph.js, weekly.js | Legend only with a second line | Style |
| X9 | Graph service down | chart.js createChartUrl, graph.js, weekly.js | Broken picture | Build: when the image can't be drawn, the panel shows 'Error - Couldn't draw the graph. Try again in a moment' |
| X10 | Level card and leaderboard picture | canvas/userLevelCanvas.js, userRankingsCanvas.js | Dark card, pink left edge, Quicksand; numbers white on the card, pink on the leaderboard | Owner, round 9 |
| X11 | Card font | canvas/canvasUtils.js | Quicksand Regular | Owner, round 3 |
| X12 | Empty leaderboard | user.js leaderboard | Ten empty row bars | Build: '-# Nobody has earned EXP yet.' instead of the picture |
| X13 | 'This is you' on boards | rankings.js, fun/starboard.js, event.js, userRankingsCanvas.js | Star, arrow and 'you', nothing, a wash | Fix: the custom star after your name, as /rankings; the picture keeps its wash |
| X14 | Panel skeleton | help, rankings, weekly, graph, graphColor, starboard, checklist | Same skeleton; checklist is raw JSON with its own gaps | Fix: built with ContainerBuilder and the default divider spacing |
| X15 | Panel footer line | rankings, weekly, starboard, graph | '-# Page N/M · fact' on three, a tip on one | Style |
| X16 | Who sees Saku's replies | graph, weekly, rankings, starboard, help, every 'Error - ' reply | Panels public, help and picker only you; errors public in about 45 places, only you in about 12 | Owner, round 10 |
| X17 | Expired panel | every collector end handler | Greyed out, removed, or 'Panel expired.' | Fix: controls greyed out in place, the text left as it was |
| X18 | Loading lines | graph, weekly, rankings, starboard, scan, culvertping | 'Rendering…', 'Loading…', 'Analyzing...' with two ellipses | Fix: unicode '…' everywhere; scan keeps its percentage |
| X19 | Errors in a panel or as text | weekly.js, graph.js, rankings.js | Three ways | Fix: plain 'Error - ' text; a panel only where the command already shows one |
| X20 | Button colours | graph, weekly, rankings, help, wos, event, pagination | Blurple current or move, green on or save, red risky, grey rest | Style |
| X21 | Weekly stats chevrons | weekly.js | Grey where other boards are blurple | Fix: previous and next Primary (blurple) |
| X22 | Paging layouts | event.js, user.js, lib/pagination.js | Four layouts | Fix: first, previous, next, last through lib/pagination.js; the user leaderboard keeps Go to Page and Jump to Me |
| X23 | Menu placeholders | help, graphColor vs rankings, starboard, graph | Placeholder on two of five; a default is always chosen | Style |
| X24 | Weeks and page boxes | chart.js promptWeekCount, user.js | Same pattern | Style |
| X25 | Risky command confirms | character.js choose, confirm | Words on the Words round; plain text with buttons | Decided |
| X26 | /profile | commands/culvert/profile.js | The only rich embed; newer screens are panels | Owner, round 9 |
| X27 | Embed footers and icons | fun/starboard.js, wos.js, event.js, scheduling/jobs.js, registry.js | Saku icon on four footers, not on four | Fix: every embed with a footer carries the Saku icon; Monster Park gets 'Get your EXP coupons!' as its footer with the icon |
| X28 | Ranked lists | rankings.js, starboard.js, wos.js, event.js | Medal and #N layout on two, code-block tables on two; event prints user#tag | Fix: medals for the top 3, `#N` in code font, bold number, server name not user#tag |
| X29 | Empty lines | rankings.js, starboard.js, event.js, wos.js | a lone dash line, 'Error - No mob counts', nothing on /wos | Fix: '-# No scores submitted yet.' style, no 'Error - ' on empties, no lone dash |
| X29b | Empty /wos | commands/culvert/wos.js | An empty code block | Build: '-# Nobody is under the rate this week.' |
| X30 | Starboard repost | domain/starboard.js | Mirrors Discord's quote | Style |
| X31 | Member log typo | events/guildMemberUpdate.js | '**+After:**' | Fix: '**After:**' |
| X32 | Scheduled posts | scheduling/jobs.js, registry.js, checklist.js | Four shapes; footers fixed with X27 | Fix |
| X33 | Emoji and staff tags | config/ids.js EMOJIS, help.js, weekly.js | Saku images beside unicode; 🐝 and 👮 in help, [BEE] in the picker; '➖' drawn by the phone | Owner, round 10 |
| X34 | [ADMIN] on one option | commands/event/event.js | Means bee | Fix: '[BEE]' |
| X35 | Saku icon address | 6 footers | Hosted with the webapp, waits on Brian's pictures (decision 28) | Decided |
| X36 | How an error starts | about 70 replies | 'Error - ' with and without a full stop; three without the prefix | Fix: 'Error - Sentence' with no full stop after one sentence; user.js page error 'Error - Enter a page number between 1 and N'; chat lines wait for the Words round |
| X37 | How success is told | gpq, character, event, exception, finalize, say, birthday | Mixed tenses, exclamations, full stops | Fix: bare past verb, bold name, no full stop or exclamation: 'Set **a** as an exception for **b**', 'Submitted every score for the week of **date**', 'Sent the message in #channel', 'Removed your birthday', 'Set your birthday to **May**', 'Added 5 mobs. You now have 40', gpq keeps its trophy without the '!' |
| X38 | Week dates | profile, rankings, weekly, gpq, scan, jobs; graph axis | '2026-11-26' in text, 'MM/DD' on graphs, 'Nov 26' in the panel | Owner, round 10 |
| X39 | Numbers | all output | Thousands separators everywhere | Style |
| X40 | Field names and spelling | profile, starboard, graphColor | Title Case and sentence case mixed; 'color' and 'colour' | Fix: Title Case field names ('Stars Earned'); 'color' everywhere |
| X41 | Chat limit lines | chat.js, mentionChat.js | On the Words round | Decided |
| X42 | Crash notice, latency, checklist | health.js, latencyMonitor.js, checklist.js | Staff only, self-consistent | Style |
| X43 | Animation in Discord | all output | None | Style |
| X44 | Files, command picker, panel background, light theme | export.js, SlashCommandBuilder, every message | Drawn by Discord | Platform |
