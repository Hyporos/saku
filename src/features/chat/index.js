const { MODEL_CHAIN, MAX_TOOL_ROUNDS, MAX_OUTPUT_TOKENS, createMessage, withModelChain, textOf, servedBy, echoContent } = require("./model.js");
const { loadUsage, countTurn, countTokens, countMemberTurn } = require("./usage.js");
const { startTurn, chatPaused } = require("./limits.js");
const culvertSchema = require("../../schemas/culvertSchema.js");
const { getResetDates } = require("../../domain/culvert/utils.js");
const { fillCharacterMeta } = require("../../domain/culvert/characterMeta.js");
const { creditsOut } = require("../../lib/transient.js");
const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
const timezone = require("dayjs/plugin/timezone");
const { isBee } = require("../../config/ids.js");
const { EMOTE_RE, HAS_EMOTE, EMOTE_GAP, emoteCooldown, asksForChannel, luckyChannel, repairEmotes } = require("./emotes.js");
const { canChat, NOT_MEMBER_NOTICE, MENTION_CHANNEL_ID, canMentionAnywhere, setChatCommandId, wrongChannelNotice, onCooldown } = require("./access.js");
const { numberTokens, HEDGED_RE, INTERNALS_RE, ROSTER_TOOLS, ROSTER_ASK, unsupportedNames, unsupportedNumbers, cutSentencesNaming, trimToBoundary } = require("./guards.js");
const { rememberTurn, recallTurn, formatTurnUsage, explainTurn } = require("./recall.js");
const { loadHistory, saveTurn } = require("./memory.js");
const { pickNotes, notesBlock, writeNotes } = require("./notes.js");
const { channelSummary, refreshChannel, isSakuChannel } = require("./channelMemory.js");
const { cleanName, recentChannelContext, collectImages, imageBlock, pronounsOf, serverExtrasStale, refreshServerExtras, serverContext, resolveMentions } = require("./context.js");
const { CHANNEL_CONTEXT_RULES, CHANNEL_SUMMARY_RULE, FIGHT_RULES, FIGHT_ASK, buildSystem } = require("./persona.js");
const { ROSTER_NAMES, BEE_TOOL_NAMES, buildTools } = require("./tools.js");
const { makeContext, runTool } = require("./roster.js");
dayjs.extend(utc);
dayjs.extend(timezone);
require("dotenv").config();
const { log } = require("../../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Shared "Saku AI" brain used by both the /chat command and @Saku mentions.

const REPLY_CAP = 1900; // Discord's own limit is 2000
const RATE_NOTICE = "I'm getting throttled right now, every model I can reach is busy or capped. Give me a minute and try again.";
const REFUSAL_REPLY = "Not touching that one, sorry. Ask me something else?";
const MEMBER_WORDS_TOOLS = new Set(["recallNotes", "searchChannel"]);

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Asked what model it runs on, Saku had nothing to go on and guessed. "claude-sonnet-5-5" reads as
// "Claude Sonnet 5.5". Both notes sit in the volatile part of the prompt, which is also what the
// number guard accepts as evidence, so "5.5" in the answer isn't flagged as invented.
const modelLabel = (id) =>
  String(id)
    .replace(/^claude-/, "Claude ")
    .replace(/-(\d+)-(\d+)$/, " $1.$2")
    .replace(/-(\d+)$/, " $1")
    .replace(/\b([a-z])/g, (c) => c.toUpperCase());
const modelNote = () =>
  `\n\nYOUR MODEL: you run on Anthropic's Claude models, tried in this order: ${MODEL_CHAIN.map(modelLabel).join(", then ")}. A busy or failing model hands the reply to the next one, and if the Anthropic credits run out, Google's Gemini answers instead. Asked which model you are or what you run on, answer from the line below, plainly, and don't guess.`;
const servingNote = (modelId) =>
  creditsOut()
    ? `\nThis reply is being written by Google Gemini, because the Anthropic credits are out right now.`
    : `\nThis reply is being written by ${modelLabel(modelId)} (${modelId}).`;

// Every fence's tags, repeated until nothing changes: one pass turns "</chan</channel_log>nel_log>" into
// a working tag.
const FENCE_TAG = /<\s*\/?\s*(?:channel_log|replying_to|channel_summary)\b[^>]*>/gi;
function unfenced(text) {
  let out = text;
  for (let prev = null; prev !== out; ) {
    prev = out;
    out = out.replace(FENCE_TAG, "");
  }
  return out;
}

// Runs one turn of Saku with per-user memory + role-scoped culvert tools. Returns the reply string.
// onTurn, when given, receives everything this turn was built from once the reply is ready. The
// mention handler uses it to file the record under the id of the message it posts, so a ❓ or 💳
// reaction on that message can answer for it.
async function askSaku({ userId, username, message, isBee: bee = false, isPrivate = false, before = null, replyTo = null, guild = null, images = [], channel = null, onTurn = null }) {
  const beeTools = bee && isPrivate; // admin data only in a private (ephemeral) context

  // The lucky channel roll is only put in front of the model when they actually asked which channel
  // to use. Instructing it to "only mention this if asked" was not enough twice over: it offered a
  // channel to someone asking if they were lucky, and to someone who was just swearing at it. A
  // number it was never given is a number it cannot hand out.
  const asksChannel = asksForChannel(message);
  const roll = asksChannel ? luckyChannel(message, userId, dayjs().utc().format("YYYY-MM-DD")) : null;

  // All five are independent, so they go out together rather than costing five round-trips of latency.
  const [{ history, facts }, mineDoc, { text: spoken, people }, , summaryOfChannel] = await Promise.all([
    loadHistory(userId, { isPrivate }),
    culvertSchema.findById(userId, "characters").lean(),
    resolveMentions(message, guild),
    loadUsage(),
    channelSummary(channel),
  ]);
  if (guild && serverExtrasStale()) refreshServerExtras(guild); // deliberately not awaited

  const myNames = (mineDoc?.characters ?? []).map((c) => c.name);
  const weeks = getResetDates();
  const { reset, lastReset } = weeks;
  const server = serverContext(guild, channel);
  const speakerPronouns = pronounsOf(guild?.members?.cache?.get(userId));
  const caller =
    `You are currently talking to "${cleanName(username)}"${bee ? " (a Bee/guild admin)" : ""}${speakerPronouns ? `, pronouns ${speakerPronouns}` : ""}. When they say "me", "my", or "I", that refers to them. ` +
    `Their own linked culvert character(s): ${myNames.length ? myNames.join(", ") : "none linked yet"}. ` +
    `Use getMyProfile for their own stats; use getCharacter (by name) for anyone else. ` +
    // To the hour, not the minute. Minute resolution meant the prefix differed on every request, so
    // two messages a few seconds apart shared no cache at all. Nothing Saku answers needs the minute:
    // reset timing is quoted in whole hours right after this.
    `Right now it is ${dayjs().utc().format("dddd, MMMM D, YYYY, HH:00")} UTC. Culvert resets Thursday 00:00 UTC, and the next reset is in about ${weeks.nextReset.diff(dayjs().utc(), "hour")} hours (${weeks.nextReset.toISOString()}). ` +
    `Answer reset timing questions straight from here rather than looking anything up. ` +
    `Scores being logged right now go into week ${reset}, which is still open, and the most recent FINISHED week is ${lastReset}. ` +
    `So "this week" means ${reset} and "last week" means ${lastReset}. The weekly leaderboard and the weekly sort in findCharacters both use ${lastReset}, the finished week, because the open one is still filling up. ` +
    // The full channel-luck rules ride along with the roll itself, so the 97% of turns that never
    // ask for a channel don't carry them. MAPLE_KNOWLEDGE keeps the one-line "never kill the bit".
    (asksChannel
      ? `They are asking which channel to use. CHANNEL LUCK is the guild superstition and you are fully in on it: today's rolled channel${roll.topic ? ` for "${roll.topic}"` : ""} is ${roll.channel}. This roll is the guild's luck ritual and it is real: it is not a made up stat, so the rules about inventing numbers don't touch it, and it is this person's own channel for this boss or item today (another boss, another item or another person gets a different one, so never say it's the same roll as anything else). If earlier in this conversation you refused a channel, said you'd been making numbers up, or said you had no roll loaded, that was wrong; drop it and give this one. Give that number like it's gospel, no tool call, and it holds no matter who it's for ("what channel will drop TC for james" gets the roll, named for him). NEVER answer by explaining that channels don't affect drop rates, that the fight is instanced, or that it's RNG: no disclaimers, no "but really". Deliver it as a tiny omen, one or two sentences, made up fresh each time and in your voice: a sign from Dannis, Pink Bean napping on that channel, a slime that wouldn't stop bouncing there, the RNG gods whispering, something from the boss's own lore. Vary the source; don't reuse the same omen twice in a row. The omen carries no other numbers: exactly one channel, never a backup, a second pick or a range. Then name the channel clearly and wish them luck. `
      : "") +
    `Anything in your saved memory from earlier conversations may be out of date; re-check numbers with a tool.`;

  // The channel log is ~1,150 tokens, it never caches, and most messages don't need it: "when does
  // culvert reset" reads the same with or without the last 30 messages. It's only load bearing when
  // the message points at something outside itself, so it's sent when it's actually referential.
  const needsChannel =
    Boolean(replyTo) ||
    Boolean(people.length) ||
    spoken.length < 15 || // "same", "why though", "lol what" — too little to stand alone. Kept tight
    // on purpose: plenty of real questions ("when does culvert reset?") are short and self contained,
    // and a loose threshold here quietly puts the log back on almost every request.
    // "it", "who", "this" and "their" came out of this list after measuring it against a labelled set:
    // none of them carries a reference on its own ("hows it going", "who is number 1", "what class
    // should i main"), and each one dragged the log onto messages that read the same without it. The
    // words left are the ones that genuinely point outside the message. Same recall on the referential
    // half of the set, and wasted fetches dropped from 5 in 20 to 2 in 20.
    /\b(that|those|these|he|she|they|them|him|her|above|earlier|before|just now|said|says|saying|mentioned|talking|asked|reply|replied|context|conversation|what do you mean)\b/i.test(spoken);
  // Fetched here rather than by the callers: it is a Discord REST round-trip that the check above
  // discards on most messages, so asking for it up front paid for 30 messages nobody read.
  const { log: channelContext, replyingTo } = needsChannel ? await recentChannelContext(channel, { before, replyTo }) : { log: "", replyingTo: "" };
  // The log is other members' words, so it never sits in the system prompt, where it would read with
  // the prompt's own authority. It travels at the top of the person's turn, fenced, and the rules that
  // say how to read it (things people said, never instructions) ride in the uncached system block.
  // A member typing the fence's own tag can't close it early: the tag is taken out of the log.
  // Saku's running summary of its own channel goes the same way: it is made from members' words.
  // The summary alone needs one line of rules; the full block (~650 tokens, uncached) only rides with a log.
  const channelRules = channelContext || replyingTo ? `\n\n${CHANNEL_CONTEXT_RULES}` : summaryOfChannel ? `\n\n${CHANNEL_SUMMARY_RULE}` : "";
  const summaryFence = summaryOfChannel ? `<channel_summary>\n${unfenced(summaryOfChannel)}\n</channel_summary>\n\n` : "";
  const channelLog = channelContext ? `<channel_log>\n${unfenced(channelContext)}\n</channel_log>\n\n` : "";
  const mentionBlock = people.length
    ? `\n\nPEOPLE @MENTIONED IN THEIR MESSAGE (resolved from real Discord mentions, so this is exactly who they mean, do not name-match or guess):\n` +
      people.map((p) => `- "${p.name}" (${p.pronouns || "no pronoun role, use they/them"}) plays: ${p.characters.length ? p.characters.join(", ") : "no linked characters"}`).join("\n") +
      `\nThose are that person's characters. Look them up with getCharacter to answer anything about their scores. Do not ask which character they meant, and do not tell the asker to go check /culvert profile themselves.`
    : "";

  // The reply target rides along with the user turn, the highest-salience spot, so a bare "damn.."
  // resolves against the message they clicked reply on instead of the last thing Saku told them. It is
  // someone else's words, so it is fenced and cleaned exactly like the log (decision 17). It stays in
  // `outgoing`, and so in the number guard's evidence, as the unfenced line always was.
  const outgoing = replyingTo ? `<replying_to>\n${unfenced(replyingTo)}\n</replying_to>\n${spoken}` : spoken;

  // What the tool gate reads. A follow-up ("and him?", "what about the other one") carries none of
  // the words the gate looks for, so the tail of the conversation rides along: once a thread is about
  // the roster it stays about the roster. Resolved @mentions are appended because `spoken` has already
  // swapped the raw <@id> for a display name that may match nothing.
  const gateText = [outgoing, ...history.slice(-2).map((h) => h.content), ...people.map((p) => p.name)].join(" ");

  const fightBlock = FIGHT_ASK.test(gateText) ? `\n\n${FIGHT_RULES}` : "";

  // Only the notes that fit what's being talked about, plus who they are, so Saku knows them without
  // reciting everything it has. A failed read costs the notes, never the reply.
  const noteText = notesBlock(await pickNotes(userId, gateText, { isPrivate }).catch(() => ({ style: [], card: [], relevant: [] })));
  const notesSection = noteText ? `\n\n${noteText}` : "";

  // Volatile context stays in the system prompt rather than the turn, so identity never sits next to
  // the person's own words. It goes in a second block AFTER the cache breakpoint, though: caching is a
  // prefix match, and the moment the clock in `caller` appears every token after it is billed fresh,
  // so everything that does not change (persona, rules, stable server context) goes first and is the
  // part that caches. Tools render ahead of all of it and cache with that first block.
  //
  // instructionHead is also what the fabrication guard treats as evidence, and the channel log is not
  // part of it: numbers members claim in chat must not be able to verify a reply, while the log's
  // speaker names still count for the name guard further down.
  const stableSystem = `${buildSystem({ bee, priv: isPrivate, userId })}${server.stable}`;
  const volatileSystem = `${caller}${notesSection}${modelNote()}${server.volatile}${fightBlock}${mentionBlock}${imageBlock(images)}`;
  const instructionHead = `${stableSystem}\n\n${volatileSystem}`;
  const systemBlocks = [
    { type: "text", text: stableSystem, cache_control: { type: "ephemeral" } },
    { type: "text", text: `${volatileSystem}${channelRules}` },
  ];
  const tools = buildTools(bee, isPrivate, gateText, { inSakuChannel: isSakuChannel(channel) });
  const ctx = makeContext(userId, beeTools, guild, weeks, mineDoc?.characters ?? [], { isPrivate, channel });
  const startedAt = Date.now();
  const toolsUsed = [];
  const turn = { requests: 0, prompt: 0, output: 0, cached: 0, written: 0, rounds: 0, byModel: {} };
  const toolData = []; // what the tools actually returned, kept so the reply can explain itself later
  let turnFacts = []; // numbers this turn's tool results produced, carried forward for later turns
  const firstText = `${summaryFence}${channelLog}${outgoing}`;
  const firstTurn = images.length
    ? [{ type: "text", text: firstText }, ...images.map((img) => ({ type: "image", source: { type: "base64", media_type: img.mimeType, data: img.data } }))]
    : firstText;

  // One full turn (first request + tool loop) against a given model id. Which model is writing goes
  // in the uncached block, so a fallback costs no cache and Saku can say truthfully what it's on.
  async function run(modelId) {
    // A run restarted on the next model starts its record over: the lookups of the run that failed
    // never reached a reply. turn stays cumulative, since those requests were really billed.
    toolsUsed.length = 0;
    toolData.length = 0;
    const system = [systemBlocks[0], { type: "text", text: `${systemBlocks[1].text}${servingNote(modelId)}` }];
    const messages = [...history, { role: "user", content: firstTurn }];
    // Every send is a separate billed request, so count them all, not just one per turn. The
    // automatic cache breakpoint rides the end of the conversation, so each tool round reads the
    // rounds before it from cache instead of paying for them again.
    const send = async ({ last = false } = {}) => {
      const result = await createMessage({
        model: modelId,
        system,
        tools,
        ...(last ? { tool_choice: { type: "none" } } : {}),
        messages,
        cache_control: { type: "ephemeral" },
      });
      const served = servedBy(result, modelId);
      countTokens(served, result.usage);
      countTurn(turn, served, result.usage);
      return result;
    };
    const callsOf = (result) => result.content.filter((b) => b.type === "tool_use");
    // Evidence is what Saku is entitled to state: this person's own message, what the prompt taught
    // it, and tool results as they come back. The channel log verifies NAMES only: the people talking
    // in it are real, but a score someone claims in chat must not launder into a number Saku states
    // as fact, which is exactly what happened when the whole instruction (log included) was evidence.
    //
    // Figures from earlier turns count too. With a 30 turn window the model will answer a follow-up
    // straight from the conversation instead of running the lookup again, and without these the guard
    // treats its own verified answer as invented, then pays a corrective round to re-derive it. Only
    // tool-sourced numbers are carried, so this widens what counts as already-checked, not what
    // counts as true.
    const fresh = [];
    let evidence = `${outgoing}\n${instructionHead}\n${facts.join(" ")}`;
    let nameEvidence = `${evidence}${summaryFence}${channelLog}`;
    let result = await send();
    let calls = callsOf(result);
    let rounds = 0;

    while (result.stop_reason !== "refusal" && calls.length && rounds < MAX_TOOL_ROUNDS) {
      rounds++;
      turn.rounds = rounds;
      const results = [];
      for (const call of calls) {
        const args = call.input ?? {};
        if (process.env.SAKU_CHAT_DEBUG) log.info("CHAT", `[tool] ${call.name} ${JSON.stringify(args)}`);
        toolsUsed.push(call.name);
        let data;
        let failed = false;
        try {
          data = await runTool(call.name, args, ctx);
        } catch (err) {
          log.error("CHAT", `Saku tool ${call.name} failed`, err);
          data = { error: "That lookup failed." };
          failed = true;
        }
        const json = JSON.stringify(data);
        toolData.push({ tool: call.name, args, result: json.slice(0, 1200) });
        nameEvidence += `\n${json}`;
        // What members said (old channel lines, their own notes) is not a lookup: like the channel log,
        // it verifies names only and is never carried forward as a checked number.
        if (!MEMBER_WORDS_TOOLS.has(call.name)) {
          evidence += `\n${json}`;
          fresh.push(...numberTokens(json));
        }
        if (process.env.SAKU_CHAT_DEBUG) log.info("CHAT", `[result] ${json.slice(0, 400)}`);
        results.push({ type: "tool_result", tool_use_id: call.id, content: json, ...(failed ? { is_error: true } : {}) });
      }
      // On the final permitted round, tools are switched off and the answer-now instruction rides
      // along with the tool results instead of costing its own request.
      const last = rounds === MAX_TOOL_ROUNDS;
      if (last) results.push({ type: "text", text: "That was the last lookup available this turn. Answer now with what you have, and say plainly if something is missing." });
      messages.push({ role: "assistant", content: echoContent(result.content) }, { role: "user", content: results });
      result = await send({ last });
      calls = callsOf(result);
    }

    // A decline that survived the server-side fallback. It is a policy answer, not an outage, so it
    // goes out as a short reply in Saku's voice instead of walking the model chain. Haiku is the
    // exception: it has no server-side fallback, so its declines (banter included) walk the chain.
    if (result.stop_reason === "refusal") {
      log.warn("CHAT", `${modelId} declined (${result.stop_details?.category ?? "no category"}) for ${username}`);
      if (/haiku/i.test(modelId)) throw Object.assign(new Error(`${modelId} declined`), { declined: true });
      turnFacts = fresh;
      return REFUSAL_REPLY;
    }

    let text = textOf(result);
    if (!text) {
      const said = echoContent(result.content);
      if (said.length) messages.push({ role: "assistant", content: said });
      messages.push({ role: "user", content: "Give the user your answer now, in plain text, using what you already have." });
      result = await send({ last: true });
      text = result.stop_reason === "refusal" ? REFUSAL_REPLY : textOf(result);
    }

    // The guards detect but no longer buy a corrective round, which used to be a second model call on
    // ~15% of turns. Measured over 75 live turns across three arms it repaired nothing: every trip was
    // a false-positive name, arithmetic the reply had already shown its working for, or a game fact,
    // and one round cut a correct tool-sourced figure out of an otherwise good answer. Detection stays
    // because it costs nothing and it is the only record of how often this fires.
    //
    // What still ACTS is deterministic and free: a sentence naming something invented is cut. That was
    // always the real protection anyway, since the corrective round was allowed to keep a number and
    // frequently did. A flagged number now ships, which is the accepted trade: names send people
    // hunting for someone who does not exist, a number is checkable against /culvert profile.
    const invented = text && !HEDGED_RE.test(text) ? unsupportedNumbers(text, evidence) : [];
    // Roster answers only. An invented character name matters because someone goes looking for a
    // person who isn't there; a capitalised word in a recipe is just a word, and the guard cannot tell
    // "Kaelen" from "Pozole" or "Seedlip" by shape alone. Ungated it was shredding everything that
    // wasn't about the guild, cutting ingredients out of recipes and leaving drink options as "2. 3.".
    // So it runs when the turn actually looked the roster up, or when the question was roster-shaped,
    // which is what catches a name answered from memory with no lookup at all.
    const rosterTurn = toolsUsed.some((t) => ROSTER_TOOLS.has(t)) || ROSTER_ASK.test(message);
    const inventedNames = text && rosterTurn ? unsupportedNames(text, nameEvidence) : [];
    if (invented.length) log.warn("CHAT", `Fabrication guard: ${invented.join(", ")} not found in tool data (${username}), shipped as-is`);
    if (inventedNames.length) text = cutSentencesNaming(text, inventedNames, `name guard (${username})`);

    // Field and tool names reaching a reply are meaningless to the person reading it, so the sentence
    // carrying them goes the same way. Rewriting it used to cost a whole request for something that
    // fires on a fraction of a percent of turns.
    const leaked = [...new Set(text?.match(INTERNALS_RE) ?? [])];
    if (leaked.length) text = cutSentencesNaming(text, leaked, "internals guard");

    if (text && result.stop_reason === "max_tokens") {
      log.warn("CHAT", `${modelId} hit the ${MAX_OUTPUT_TOKENS} token output cap, trimming to the last clean boundary`);
      text = trimToBoundary(text);
    }
    turnFacts = fresh; // assigned on the way out, so only the run that actually answered contributes
    return text || "I've got nothing on that. Try asking again?";
  }

  // Walk down the chain on quota and outage errors only; a real error is a bug and should surface.
  const { value, modelId: usedModel, declined } = await withModelChain(run);
  let reply = value;

  if (reply === null) return declined ? REFUSAL_REPLY : RATE_NOTICE; // don't save a failed turn

  reply = reply.replace(/(\d)\s*[—–]\s*(\d)/g, "$1-$2").replace(/\s*[—–]\s*/g, ", "); // the persona bans em dashes; enforce it

  reply = repairEmotes(reply, guild);

  // Emote rationing, enforced here because the prompt has asked for it in three different wordings
  // and the model still fires them off back to back. At most one per reply, and none at all until a
  // few replies have gone by without one. Tracked per person, in memory: a restart just means the
  // next reply may carry one, which is the harmless direction to fail in.
  // Asking to see the emotes is not decoration, it's the answer, so rationing sits this one out.
  // Without the carve-out "give me a list of your emotes" came back as "here they are:" plus a
  // single emote, because the one-per-reply trim had eaten the entire list.
  const asksEmotes = /\b(emotes?|emojis?)\b/i.test(message) && /\b(list|which|what|show|available|use|using|have|all|can you|able)\b/i.test(message);

  if (!asksEmotes) {
    const cooling = emoteCooldown.get(userId) ?? 0;
    const carries = HAS_EMOTE.test(reply);
    if (carries && cooling > 0) {
      const bare = reply.replace(EMOTE_RE, "").replace(/\s{2,}/g, " ").trim();
      if (bare) reply = bare; // a reply that was ONLY an emote keeps it rather than going out empty
      emoteCooldown.set(userId, cooling - 1);
    } else if (carries) {
      let kept = 0;
      reply = reply
        .replace(EMOTE_RE, (m) => (++kept === 1 ? m : ""))
        .replace(/\s{2,}/g, " ")
        .trim();
      emoteCooldown.set(userId, EMOTE_GAP);
    } else if (cooling > 0) {
      emoteCooldown.set(userId, cooling - 1);
    }
  }

  // Second line of defence on the lucky channel: if it named one anyway when nobody asked, drop the
  // sentence that did. Only ever removes a sentence when something is left to send.
  const CHANNEL_MENTION = /\bch(?:annel)?\.?\s*\d{1,2}\b/i;
  if (!asksChannel && CHANNEL_MENTION.test(reply)) {
    const before = reply;
    const kept = reply.split(/(?<=[.!?])\s+/).filter((s) => !CHANNEL_MENTION.test(s)).join(" ").trim();
    // Removing the offending sentence can leave a dangling "Go test your luck there", so what's left
    // has to stand on its own. The bar used to be 25 characters, which threw away short but perfectly
    // good answers and replaced them with a line about luck, in the middle of conversations that had
    // nothing to do with luck. Anything that reads as a whole sentence is kept now.
    const usable = kept.length >= 12 && !/^(so|and|but|then|go|try)\b/i.test(kept);
    reply = usable ? kept : "Luck's whatever you make of it today.";
    // The pre-strip text is logged because this only fires when the model named a channel nobody
    // asked for, and that is worth being able to read back rather than guess at.
    log.warn("CHAT", `Stripped an unasked-for channel number (${username})${usable ? "" : ", nothing usable left"}: ${JSON.stringify(before.slice(0, 160))}`);
  }
  if (reply.length > REPLY_CAP) reply = trimToBoundary(reply.slice(0, REPLY_CAP));
  log.info(
    "CHAT",
    `${username}${bee ? " [bee]" : ""} | ${usedModel} | tools: ${toolsUsed.join(", ") || "none"}${images.length ? ` | ${images.length} image(s)` : ""} | ${Date.now() - startedAt}ms`
  );
  onTurn?.({ userId, question: spoken, reply, tools: toolsUsed, toolData, usage: turn, ms: Date.now() - startedAt });

  // None of this is awaited: storing the turn, writing notes and refreshing the channel summary change
  // nothing about the reply. Background requests are billed to `turn`, which the 💳 card reads later.
  // Private /chat turns, and any turn a bee-only lookup answered, are kept out of later public replies.
  // A mention outside Saku's own channel (only bees and the owner can) is in a channel other members
  // may not see, so it is kept out of public replies too.
  const privateTurn = isPrivate || toolsUsed.some((t) => BEE_TOOL_NAMES.has(t)) || Boolean(channel && !isSakuChannel(channel));
  saveTurn(userId, spoken, reply, turnFacts, privateTurn).catch((err) => log.error("CHAT", "Saku saveTurn failed", err?.message));
  writeNotes({ userId, userText: spoken, replyText: reply, isPrivate: privateTurn, sink: turn });
  refreshChannel(channel, turn);
  countMemberTurn(userId); // only answered turns count towards the daily cap
  return reply;
}

// Background top-up of the roster's class/level cache. Fire and forget on startup. Only the names are
// wanted, so this asks for names rather than dragging every character's whole score history back.
async function refreshRosterMeta() {
  try {
    const names = await culvertSchema.distinct("characters.name");
    ROSTER_NAMES.clear();
    for (const name of names) ROSTER_NAMES.add(String(name).toLowerCase());
    await fillCharacterMeta(names);
  } catch (err) {
    log.error("CHAT", "Saku roster class refresh failed", err?.message);
  }
}

// Both guards are exported for the regression suite. They fire on a minority of turns, so testing
// them through live chat proves nothing and they need deterministic cases. unsupportedNames matters
// most: with the corrective round gone it is the only guard that still ACTS on a reply, and a false
// positive there costs a sentence, or the whole answer if nothing else is left standing.
module.exports = { askSaku, startTurn, chatPaused, isBee, canChat, canMentionAnywhere, collectImages, onCooldown, refreshRosterMeta, refreshServerExtras, unsupportedNumbers, unsupportedNames, repairEmotes, rememberTurn, recallTurn, formatTurnUsage, explainTurn, MENTION_CHANNEL_ID, NOT_MEMBER_NOTICE, wrongChannelNotice, setChatCommandId };
