# Privacy: what Saku keeps about people

Last updated: 2026-12-03

**Internal reference, not a published notice.** Today's facts, for agents and for Brian when he writes the real notice. By Brian's decision 12 (2026-11-28) there is no privacy text and no forget command, and nothing is deleted when someone leaves: that is left as is ([decisions.md](decisions.md#open-decisions) lists what is still open).

## What is stored (MongoDB, one model per file in `apps/bot/src/schemas/`)

| Model | About a person | Kept |
|---|---|---|
| `user` | Discord id, birthday month (no day, no year), the year their birthday was last announced, level and XP, and whether they agreed to `/chat` being logged | Until deleted by hand |
| `culvert` | Discord id, their characters (name, member since, graph colour, every weekly score) | Until deleted by hand: the score history is kept on purpose |
| `weeks` | Each week's snapshot: character names and scores | Never expires: the guild's record |
| `saku_chats` | Discord id, the last 30 chat turns as text and numbers Saku looked up. Turns from private `/chat` (and any that used a bee-only lookup) are marked private, with their own numbers, and are left out of public replies; turns stored before the mark count as public. Older documents may still hold a summary until `summaries-to-notes` turns it into notes (decision 61) | 30 days after the last chat |
| `saku_notes` | Discord id and short notes about the member, one fact each, from what they told Saku about themselves, with when each was last confirmed. Notes from private turns are marked private and only that member's private `/chat` reads them (decision 61) | 6 months after the member's last chat |
| `saku_channel_memory` | For Saku's own channel only: a running summary of what the channel talks about, which may name its regulars, and the id of the last message it covers | 30 days after its last refresh |
| `saku_usage` | Chat spend per day (requests and tokens), and how many chat turns each member (by Discord id) had that day, for the daily cap | 30 days |
| `actionLog` | Admin actions with the bee's Discord id; an unlinked character's snapshot, so `/character restore` can put it back | 90 days |
| `starboard` | A starred message's text, attachment links, author id and name, only from channels everyone in the server can see (posts made before that rule stay); the text and links are replaced when the original is edited | Until deleted; removed when the original message is deleted |
| `event` | Discord id, mob count for the guild event | Until deleted by hand |
| `saku_character_meta` | Character name, class and level from Nexon's public rankings | Until deleted by hand |
| `exceptions` | Character names and how the screenshot reader misreads them | Until deleted by hand |

On the bot host, each week finalized from the panel also writes a full copy of every `culvert` row to `apps/bot/backups/` (git-ignored). Only the newest 10 are kept (decision 26). `/finalize` in Discord posts the same copy as a file instead.

The webapp keeps a login session for anyone who signs in, member or bee: Discord id, username, avatar link and whether they are a bee or the owner, in one signed first-party cookie (nothing is stored on the server; `httpOnly`, `sameSite=lax`, `secure` in production, 24 hours).

## Where it is sent

| To | What | Why |
|---|---|---|
| Anthropic (Claude) | Chat messages, the images in them (attachments, stickers, pictures from pasted links) and in the message an @mention replies to, recent channel messages Saku reads for context, chat memory (turns, notes about the member, the channel summary), tool results; after a reply, the member's message, Saku's reply and their notes to write new notes, and new channel messages to update the summary; screenshots of guild lists | Saku's chat and the screenshot reader |
| Google (Gemini) | The same, only while the Anthropic credits are out and `GEMINI_API_KEY` is set | Fallback |
| quickchart.io | Score series and character names in graphs | Rendering `/culvert graph` and friends |
| Nexon | Character names, to look up rankings (one request at a time, answers cached for hours; no stated permission either way) | `/culvert profile`, `/culvert rankings`, chat lookups, the panel and the member dashboard |
| Discord | Everything the bot posts, including every private `/chat` exchange (question, Saku's answer, image link, name, id, channel and time) to the staff log channel, which the staff can read; each member agrees once, on their first `/chat` (decision 58). @mentions are not copied there | It is a Discord bot |

## When someone leaves the guild

`events/guildMemberRemove.js` posts a log message and deletes nothing. Chat memory expires on its own after 30 days and notes 6 months after their last chat; `user`, `culvert`, `event` and `starboard` rows stay.

## What members can do today

Clear their birthday with `/birthday clear`. That removes the month; the year it was last announced stays, so clearing and saving it again never brings a second announcement in the same year. There is no command to see or delete their stored data, and no privacy notice anywhere.

## Discord's privileged intents

The bot asks for Server Members (birthdays, member log, rankings by member) and Message Content (Saku's chat reads mentions, the emoji and gif filters, the starboard copies text). Setup: [deploy.md](deploy.md#discord-developer-portal).
