const axios = require("axios");
const characterMetaSchema = require("../../schemas/characterMetaSchema.js");
const { normalizeName, RANKINGS_URL } = require("./utils.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Character class and level from the public Nexon rankings, cached in memory and in Mongo. Saku's
// roster tools read it; it holds no Discord types, so anything else that needs a class can too.

const REQUEST_UA = { "User-Agent": "SakuBot/1.0 (guild culvert bot)" };

// That endpoint 403s if you burst it, so results are persisted and refreshed a few at a time.
const META_TTL = 7 * 24 * 60 * 60 * 1000;
const META_MISS_TTL = 6 * 60 * 60 * 1000;
const META_ERROR_TTL = 5 * 60 * 1000;
const META_PER_TURN = 12;
const META_BUDGET_MS = 6000;
const META_FILL_GAP_MS = 400;
const META_CACHE = new Map();

const metaAge = (entry) => Date.now() - new Date(entry.updatedAt ?? 0).getTime();
const metaFresh = (entry) => Boolean(entry) && metaAge(entry) < (entry.error ? META_ERROR_TTL : entry.found ? META_TTL : META_MISS_TTL);
const metaFor = (name) => META_CACHE.get(normalizeName(name)) ?? { found: false, job: null, level: null };

async function fetchCharacterMeta(name) {
  const { data } = await axios.get(RANKINGS_URL(name), { timeout: 8000, headers: REQUEST_UA });
  const ranks = data?.ranks ?? [];
  const hit = ranks.find((r) => normalizeName(r.characterName) === normalizeName(name)) ?? ranks[0];
  return hit ? { found: true, job: hit.jobName ?? null, level: hit.level ?? null } : { found: false, job: null, level: null };
}

async function storeCharacterMeta(name, entry) {
  const _id = normalizeName(name);
  const doc = { name, job: null, level: null, found: false, error: false, ...entry, updatedAt: new Date() };
  META_CACHE.set(_id, doc);
  await characterMetaSchema.updateOne({ _id }, { $set: doc }, { upsert: true }).catch((err) => console.error("Error - Saku meta write failed:", err?.message));
}

async function loadCharacterMeta(names) {
  const unknown = names.map(normalizeName).filter((k) => !META_CACHE.has(k));
  if (!unknown.length) return;
  const docs = await characterMetaSchema.find({ _id: { $in: unknown } }).lean();
  for (const doc of docs) META_CACHE.set(doc._id, doc);
}

// Top up the cache for a roster query. The database read is awaited because it is a single fast query
// and it is what actually populates class and level for the answer. The Nexon refresh is NOT: it is up
// to a dozen sequential HTTP calls against an endpoint that 403s if you burst it, and it used to run
// inside the request path on a 6 second budget, so a handful of turns a day sat there for seconds
// while someone waited. Nothing in the reply needs it, because anything it fetches lands in the cache
// for the NEXT question: a 7 day TTL means the roster is warm and a stale row is at most a week old.
// Only one refresh runs at a time, so a busy minute cannot stack up a queue of them.
let toppingUp = false;

async function warmCharacterMeta(names) {
  await loadCharacterMeta(names);
  const stale = names.filter((n) => !metaFresh(META_CACHE.get(normalizeName(n)))).slice(0, META_PER_TURN);
  if (!stale.length || toppingUp) return;
  toppingUp = true;
  void (async () => {
    const deadline = Date.now() + META_BUDGET_MS;
    for (const name of stale) {
      if (Date.now() > deadline) break;
      try {
        await storeCharacterMeta(name, await fetchCharacterMeta(name));
      } catch (err) {
        await storeCharacterMeta(name, { error: true });
      }
    }
    toppingUp = false;
  })();
}

let filling = false;

// One slow pass over the whole roster, spaced out so Nexon never sees a burst. Runs on startup;
// with a 7 day TTL, later restarts have almost nothing left to fetch.
async function fillCharacterMeta(names) {
  if (filling) return;
  filling = true;
  let fetched = 0;
  let failed = 0;
  try {
    await loadCharacterMeta(names);
    for (const name of names) {
      if (metaFresh(META_CACHE.get(normalizeName(name)))) continue;
      try {
        await storeCharacterMeta(name, await fetchCharacterMeta(name));
        fetched++;
      } catch (err) {
        await storeCharacterMeta(name, { error: true });
        failed++;
      }
      await new Promise((resolve) => setTimeout(resolve, META_FILL_GAP_MS));
    }
  } finally {
    filling = false;
  }
  if (fetched || failed) console.log(`Saku roster class data: ${fetched} fetched, ${failed} failed`);
}

module.exports = { metaFor, loadCharacterMeta, warmCharacterMeta, fillCharacterMeta };
