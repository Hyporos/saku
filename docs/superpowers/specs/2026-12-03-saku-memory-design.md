# Saku remembers members and channels: design

Last updated: 2026-12-03

## Why

Brian, 2026-12-03: Saku should know each member so it doesn't treat them like a stranger, without acting like it always knows them. When a member asks about something, or the talk touches on it, Saku should know what they said about it before, if that is still true. It should also understand the channel it's in and what matters there.

Today Saku only has the last 30 messages with a member, a summary of up to 700 characters, and a one-off read of the channel's last 30 messages. The summary is always put in the prompt as "what you remember about them", which is exactly what makes it act like it knows someone. Nothing about a channel survives between pings, and everything about a member is wiped 30 days after their last chat.

## Goals

1. **Notes about each member**, written after each chat: short, one fact each, with a topic, such as "mains a Hero" or "trying to hit 300 by summer".
2. **Only the relevant notes reach a reply.** On each message, Saku sees notes whose topic matches what's being talked about, plus a short card about who the member is. Everything else stays out of the prompt.
3. **Notes stay true.** A new note that contradicts an old one replaces it ("switched to Bishop" replaces "mains a Hero"). Notes about plans and goals fade when they get old.
4. **A running summary of Saku's own channel** (`CHANNELS.SAKU_YAPS`, the one channel members may mention Saku in): what it is on about lately, running jokes, the regulars. It is refreshed when Saku replies there.
5. **A search Saku can use itself, as a backup (B).** One tool for the asking member's older notes, one for messages further back in the channel than the usual 30.

## Non-goals

- No change to who can see what. Private `/chat` stays private: notes from it are private notes, used only in that member's private `/chat`. Bee-only lookups follow the same rule as today.
- No memory about one member used when talking to another. When Alice asks about Bob, Saku uses its tools and the channel, not Bob's notes (today's rule, kept).
- No forget command and no privacy notice (decision 12 stands).
- No embeddings or vector search: there is no embedding provider in the bot, and adding Google's would send more to Google.

## Anti-goals (a failure even if it works)

- Saku reciting what it knows ("As you told me on November 3rd...") or bringing up an old note when nothing in the message touches it.
- A private `/chat` detail showing up in a public reply.
- Spend that eats the $2 daily ceiling: the new requests must be a small share of it.
- Replies getting slower: all new writing happens after the reply is sent.

## Approaches

Brian picked **A, with B as a backup** on 2026-12-03.

- **A. Recall when relevant.** Saku writes topic-tagged notes after chats; the bot picks the matching ones for each message and adds a short card. The channel gets a running summary. Most of the extra cost is the writing after replies.
- **B. Saku looks it up itself.** Same notes, but Saku decides when to search. Cheapest, but it sometimes doesn't look, which brings the stranger feeling back. Kept as the backup search tools in goal 5.
- **C. A bigger profile always in the prompt.** Simplest, but it is what makes Saku act like it always knows you. Rejected.

## How it works

### Member notes

- **Stored** in a new collection, one document per note: member id, the note text (one sentence, at most about 140 characters), a topic and a few keywords, a kind (who they are, what they play, likes and dislikes, plans and goals, things that happened), private or public, when it was first written, and when it was last confirmed. Kept separate from the turn history document so the turn save's compare-and-set does not have to cover it.
- **Written** after each reply, in the background, by a cheap model (Haiku 5.5): it reads the member's turn and Saku's reply and that member's current notes on the same topics, and returns notes to add, notes to confirm (a newer "last confirmed" date) and notes to replace or drop. Only things the member said about themselves count, never what others said or what the channel log says. A turn with nothing worth keeping writes nothing.
- **Picked** for each message by plain matching, with no model call: the message, the text it replies to and the last two turns are reduced to words, and notes score by keyword and topic overlap, newer and more often confirmed notes ranking higher. At most a handful (about 6) go in, under a "things they've told you before; use only if it fits" heading in the volatile part of the prompt, next to where the summary goes today.
- **The card:** the two or three notes of kind "who they are" or "what they play", always in, so Saku is never meeting a stranger. Linked characters already come from the roster and stay as they are.
- **Fading:** plans and goals and things that happened drop out of matching after about 90 days without being confirmed; who they are and what they play stay until replaced.
- **Prompt rules** (persona): use a note only when it helps answer; never say you are remembering or quote dates; if a note seems out of date, ask rather than assert.

### What happens to the summary and the turn history

The rolling 30-message window stays as it is, for following a conversation. The 700-character summary becomes redundant with notes: it stops being written and stops going into the prompt. The decision 37 clear ran on 2026-12-03 and emptied 15 of the 16 summaries; whatever summaries remain when this ships are turned into notes once with Haiku 5.5, public into public notes and private into private notes (cents in all; builder's call). The tool-sourced numbers ("facts") stay as they are (they only feed the number check).

### Channel summary

- **Stored** in a new collection, one document per channel: the summary (at most about 1,200 characters), the id of the last message it covers, and when it was written.
- **Refreshed** after Saku replies in a channel, in the background, when the summary is older than about 6 hours or more than about 150 messages have gone by. It reads the messages since the last one it covered (up to about 300, by the same kind of fetch used today, other bots left out) and updates the summary with Haiku 5.5. Channels nobody pings never cost anything.
- **Only Saku's own channel** (Brian, 2026-12-03). Other channels, private channels and threads get no summary; a reply elsewhere (a bee's mention, a private `/chat`) gets the usual channel log only.
- **In the prompt** on every reply in that channel, as fenced channel text in the user turn, next to where today's channel log goes when it is fetched; never in the system prompt (decision 17: other members' words never become instructions). About 300 tokens a reply. *Builder's call.*
- **Private `/chat` run in Saku's channel** gets that channel's summary and may use the channel search, since both hold only what everyone there can already read. Its reply may trigger a refresh; a refresh reads only channel messages, never the `/chat` text. *Builder's call.*
- The summary describes the channel, not people: it may name the regulars and what the channel talks about in general, but never profiles one person (what they said, did or are like). *Builder's call.*

### Backup search (B)

- **recall_notes:** searches the asking member's own notes, faded ones included, by words. Private notes only in their private `/chat`.
- **search_channel:** looks further back in Saku's channel than the usual 30 messages (up to about 500) for a word or name, and returns the matching lines with who said them and when. Only offered in Saku's channel.
- Both go in the tool list on every turn (they are small); the persona says to use them when the member refers to something earlier that isn't in front of it.

### Cost and limits

- Note writing and channel summaries use Haiku 5.5 and are counted in the day's spend like every other request, so the $2 ceiling covers them. Target: background work under a tenth of a day's chat spend. Note writing is skipped for turns with nothing in them (a few words, emotes only, a pure lookup). *Builder's call.*
- Spend is recorded with a kind (reply, note, channel summary) next to the model in the day's usage record, and the 💳 card gets one line for the background spend its turn caused. *Builder's call.*
- When the ceiling pauses chat, the background writing pauses too.
- When the Anthropic credits are out, the background writing is skipped rather than sent to Gemini.

### Privacy and retention

- privacy.md gets the two new collections: what is kept, why, and for how long.
- Notes and channel summaries are sent to Anthropic like the rest of chat memory.
- Notes are deleted 6 months after the member's last chat (Brian, 2026-12-03); the turn history keeps its 30 days. Channel summaries are deleted 30 days after the channel's last refresh. Either way a single setting holds the number.

## Decided by Brian

- Approach A with B as a backup (2026-12-03).
- Old chat memory cleared once (2026-12-03, decision 37), so notes start from today's conversations plus the summaries that are left.
- The design approved, notes kept 6 months, and the channel summary only for Saku's own channel (2026-12-03).

## Left to the builder

The exact matching score, the note and summary prompts, the numbers marked "about", collection and index names, how the summaries are turned into notes, and the tests: notes never crossing from private to public, a contradicting note replacing the old one, matching picking the right notes, the channel summary skipping private channels, background work stopping when the ceiling pauses chat, and the stable prompt block staying byte-identical.

