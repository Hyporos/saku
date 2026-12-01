# Design moments 4: Saku in Discord

Last updated: 2026-12-01

Part of [design-moments.md](../design-moments.md), the working list for the whole-panel design pass. Classes are explained there.

## Saku in Discord

| # | Moment | Where | What exists or is decided | Needs |
| --- | --- | --- | --- | --- |
| X1 | Colour of Saku's messages | every embed and panel | Pink everywhere; staff log pastel green, salmon, blue; two other reds | Owner, round 9 |
| X2 | Pink declared many times | chart.js, profile.js, fun/starboard.js, help.js and about ten literals | 0xffc3c5 typed by hand | Done (decision 43) |
| X3 | Graph background | domain/culvert/chart.js CHART_BG | #202222, greener than the cards | Done (decision 43) |
| X4 | Saku Pink graph colour | chart.js GRAPH_COLOR, graphColor.js, webapp GRAPH_COLORS | 255,189,213: a member's stored graph colour, not the accent | Style |
| X5 | The graph picture | chart.js buildLineChart | Fill 0.2, points, tension 0.3, median dashed; system font | Owner, round 9 |
| X6 | Axis and legend greys | chart.js chartScales | 0.5 and 0.6 white for the same job | Done (decision 43) |
| X7 | Spread legend words | chart.js buildSpreadUrl | '25th %ile' beside the panel's '25th Percentile' | Done (decision 43) |
| X8 | Graph legend and title | graph.js, weekly.js | Legend only with a second line | Style |
| X9 | Graph service down | chart.js createChartUrl, graph.js, weekly.js | Broken picture | Done (decision 43), except: a short graph link can still break when the link service is down |
| X10 | Level card and leaderboard picture | canvas/userLevelCanvas.js, userRankingsCanvas.js | Dark card, pink left edge, Quicksand; numbers white on the card, pink on the leaderboard | Owner, round 9 |
| X11 | Card font | canvas/canvasUtils.js | Quicksand Regular | Owner, round 3 |
| X12 | Empty leaderboard | user.js leaderboard | Ten empty row bars | Done (decision 43) |
| X13 | 'This is you' on boards | rankings.js, fun/starboard.js, event.js, userRankingsCanvas.js | Star, arrow and 'you', nothing, a wash | Done (decision 43) |
| X14 | Panel skeleton | help, rankings, weekly, graph, graphColor, starboard, checklist | Same skeleton; checklist is raw JSON with its own gaps | Done (decision 43) |
| X15 | Panel footer line | rankings, weekly, starboard, graph | '-# Page N/M · fact' on three, a tip on one | Style |
| X16 | Who sees Saku's replies | graph, weekly, rankings, starboard, help, every 'Error - ' reply | Panels public, help and picker only you; errors public in about 45 places, only you in about 12 | Owner, round 10 |
| X17 | Expired panel | every collector end handler | Greyed out, removed, or 'Panel expired.' | Done (decision 43) |
| X18 | Loading lines | graph, weekly, rankings, starboard, scan, culvertping | 'Rendering…', 'Loading…', 'Analyzing...' with two ellipses | Done (decision 43) |
| X19 | Errors in a panel or as text | weekly.js, graph.js, rankings.js | Three ways | Done (decision 43): nothing to change beyond the full stops |
| X20 | Button colours | graph, weekly, rankings, help, wos, event, pagination | Blurple current or move, green on or save, red risky, grey rest | Style |
| X21 | Weekly stats chevrons | weekly.js | Grey where other boards are blurple | Done (decision 43) |
| X22 | Paging layouts | event.js, user.js, lib/pagination.js | Four layouts | Done (decision 43) |
| X23 | Menu placeholders | help, graphColor vs rankings, starboard, graph | Placeholder on two of five; a default is always chosen | Style |
| X24 | Weeks and page boxes | chart.js promptWeekCount, user.js | Same pattern | Style |
| X25 | Risky command confirms | character.js choose, confirm | Words on the Words round; plain text with buttons | Decided |
| X26 | /profile | commands/culvert/profile.js | The only rich embed; newer screens are panels | Owner, round 9 |
| X27 | Embed footers and icons | fun/starboard.js, wos.js, event.js, scheduling/jobs.js, registry.js | Saku icon on four footers, not on four | Done (decision 43), except: the member join, leave and nickname logs keep their ID footers without the icon |
| X28 | Ranked lists | rankings.js, starboard.js, wos.js, event.js | Medal and #N layout on two, code-block tables on two; event prints user#tag | Done (decision 43), except: no medals on /wos, left for Brian to say |
| X29 | Empty lines | rankings.js, starboard.js, event.js, wos.js | a lone dash line, 'Error - No mob counts', nothing on /wos | Done (decision 43) |
| X29b | Empty /wos | commands/culvert/wos.js | An empty code block | Done (decision 43), except: /wos says "Nobody is under the rate." without "this week", since it measures every week |
| X30 | Starboard repost | domain/starboard.js | Mirrors Discord's quote | Style |
| X31 | Member log typo | events/guildMemberUpdate.js | '**+After:**' | Done (decision 43) |
| X32 | Scheduled posts | scheduling/jobs.js, registry.js, checklist.js | Four shapes; footers fixed with X27 | Fix |
| X33 | Emoji and staff tags | config/ids.js EMOJIS, help.js, weekly.js | Saku images beside unicode; 🐝 and 👮 in help, [BEE] in the picker; '➖' drawn by the phone | Owner, round 10 |
| X34 | [ADMIN] on one option | commands/event/event.js | Means bee | Done (decision 43) |
| X35 | Saku icon address | 6 footers | Hosted with the webapp, waits on Brian's pictures (decision 28) | Decided |
| X36 | How an error starts | about 70 replies | 'Error - ' with and without a full stop; three without the prefix | Done (decision 43) |
| X37 | How success is told | gpq, character, event, exception, finalize, say, birthday | Mixed tenses, exclamations, full stops | Done (decision 43), except: the birthday line keeps its full stop because a timing sentence follows |
| X38 | Week dates | profile, rankings, weekly, gpq, scan, jobs; graph axis | '2026-11-26' in text, 'MM/DD' on graphs, 'Nov 26' in the panel | Owner, round 10 |
| X39 | Numbers | all output | Thousands separators everywhere | Style |
| X40 | Field names and spelling | profile, starboard, graphColor | Title Case and sentence case mixed; 'color' and 'colour' | Done (decision 43) |
| X41 | Chat limit lines | chat.js, mentionChat.js | On the Words round | Decided |
| X42 | Crash notice, latency, checklist | health.js, latencyMonitor.js, checklist.js | Staff only, self-consistent | Style |
| X43 | Animation in Discord | all output | None | Style |
| X44 | Files, command picker, panel background, light theme | export.js, SlashCommandBuilder, every message | Drawn by Discord | Platform |
