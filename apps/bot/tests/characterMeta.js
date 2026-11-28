const path = require("node:path");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The class and level cache. A failed Nexon refresh must keep what was known, and a rankings reply
// without this exact character must not store someone else's class under the name. Nexon and Mongo
// are stubbed, so this needs neither.
//
// Run: node tests/characterMeta.js

const stub = (request, exports) => {
  const resolved = require.resolve(request);
  require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports };
};

let reply = null;
stub("axios", { get: async () => (reply instanceof Error ? Promise.reject(reply) : { data: reply }) });
const writes = [];
stub(path.join(__dirname, "../src/schemas/characterMetaSchema.js"), {
  find: () => ({ lean: async () => [] }),
  updateOne: async (filter, update) => writes.push({ filter, update }),
});

const { metaFor, fetchRanking, warmCharacterMeta } = require("../src/domain/culvert/characterMeta.js");
const { clearRankingsCache, RANKINGS_GAP_MS } = require("../src/domain/culvert/utils.js");

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

// warmCharacterMeta refreshes in the background through the shared rankings throttle, so give that
// loop one spacing gap to finish. Each new reply also clears the shared rankings cache, which would
// otherwise answer with the last reply.
const settle = () => new Promise((resolve) => setTimeout(resolve, RANKINGS_GAP_MS + 50));
const answer = (next) => {
  reply = next;
  clearRankingsCache();
};

(async () => {
  answer({ ranks: [{ characterName: "Beezle", jobName: "Bishop", level: 275 }] });
  await warmCharacterMeta(["Beezle"]);
  await settle();
  check("a found character is cached", metaFor("Beezle").job === "Bishop" && metaFor("Beezle").level === 275);

  // Force the entry stale, then fail the refresh.
  metaFor("Beezle").updatedAt = new Date(0);
  answer(new Error("Request failed with status code 403"));
  await warmCharacterMeta(["Beezle"]);
  await settle();
  const after = metaFor("Beezle");
  check("a failed refresh keeps the known class", after.job === "Bishop" && after.level === 275 && after.found === true, JSON.stringify(after));
  check("a failed refresh is marked as an error", after.error === true);
  check("the stored row keeps the class too", writes.at(-1)?.update?.$set?.job === "Bishop");

  answer({ ranks: [{ characterName: "Neighbour", jobName: "Hero", level: 280 }] });
  check("no row for this name is no match", (await fetchRanking("Beezle")) === null);
  await warmCharacterMeta(["Stranger"]);
  await settle();
  check("someone else's row is not stored as this character", metaFor("Stranger").found === false && metaFor("Stranger").job === null);

  answer({ ranks: [{ characterName: "BeezÏe", jobName: "Bishop", level: 275 }] });
  check("the exact row is found through name folding", (await fetchRanking("Beezle"))?.jobName === "Bishop");

  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
})();
