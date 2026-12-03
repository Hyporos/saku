// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Saku chat's daily limits. Both reset when the usage ledger's day turns over (midnight Pacific), and
// the owner is exempt from both. The dollar ceiling is Brian's number; he left the turns number in place.

// Chat turns one member may have in a day, /chat and mentions together.
const CHAT_DAILY_TURNS = 30;
// The whole bot's estimated spend in a day, in US dollars. Reaching it pauses chat until the day
// turns over and tells the owner once.
const CHAT_DAILY_USD = 2;

module.exports = { CHAT_DAILY_TURNS, CHAT_DAILY_USD };
