const { CHAT_DAILY_TURNS, CHAT_DAILY_USD } = require("../../config/chat.js");
const { USERS, EMOJIS, isOwner } = require("../../config/ids.js");
const { loadUsage, perModelUsage, memberTurns, claimPauseNotice } = require("./usage.js");
const { log } = require("../../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The daily limits on chat: turns per member, the whole bot's spend, and one turn at a time per
// member. Checked by /chat and the mention handler after the cooldown, before a turn runs. The numbers
// live in config/chat.js; the day and the spend are the usage ledger's own.

const CAPPED_NOTICE = `That's all the chatting I've got in me for you today. Catch me again tomorrow! ${EMOJIS.SAKU}`;
const PAUSED_NOTICE = `I'm taking the rest of the day off. Try me again tomorrow! ${EMOJIS.SAKU}`;
const BUSY_NOTICE = `Hang on, I'm still answering your last one! ${EMOJIS.SAKU}`;

const inFlight = new Set();

const daySpend = () => perModelUsage().reduce((sum, r) => sum + r.usd, 0);

// For background work (notes, the channel summary), which stops with chat but tells nobody.
async function overCeiling() {
  await loadUsage();
  return daySpend() >= CHAT_DAILY_USD;
}

// The owner is told once a day, on whichever turn first finds the ceiling reached. Every model counts,
// one missing from the price table at the dearest rate, so an unlisted model can't spend past it.
async function chatPaused(client) {
  if (!(await overCeiling())) return false;
  const usd = daySpend();
  if (await claimPauseNotice()) {
    const text = `Saku chat is paused for the rest of the day: today's estimated spend is $${usd.toFixed(2)}, past the $${CHAT_DAILY_USD} ceiling in config/chat.js. It comes back when the day turns over at midnight Pacific.`;
    // Not awaited: /chat has three seconds to answer, and a slow DM must not spend them.
    client?.users?.send(USERS.OWNER, text).catch((err) => log.error("CHAT", "Saku pause notice failed", err?.message));
  }
  return true;
}

// Returns { notice } when the turn may not run, or { release } to call once it is done. The member is
// claimed before anything is awaited, so two messages arriving together cannot both get through.
async function startTurn(userId, client) {
  if (inFlight.has(userId)) return { notice: BUSY_NOTICE };
  inFlight.add(userId);
  const release = () => {
    inFlight.delete(userId);
  };
  try {
    if (!isOwner(userId)) {
      if (await chatPaused(client)) {
        release();
        return { notice: PAUSED_NOTICE };
      }
      if (memberTurns(userId) >= CHAT_DAILY_TURNS) {
        release();
        return { notice: CAPPED_NOTICE };
      }
    }
  } catch (err) {
    release();
    throw err;
  }
  return { release };
}

module.exports = { startTurn, chatPaused, overCeiling };
