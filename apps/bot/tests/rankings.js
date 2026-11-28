const axios = require("axios");
const { lookupRankings, clearRankingsCache, RANKINGS_GAP_MS, RANKINGS_QUEUE_MAX } = require("../src/domain/culvert/utils.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Every rankings lookup shares one throttle and one cache: one request at a time, spaced apart, a full
// queue refused at once, a found row and a miss reused, a failure never kept. Nexon is never called:
// axios.get is a stand-in that records when each request started.
//
// Run: node tests/rankings.js

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
};

const started = [];
let running = 0;
let overlapped = false;
let failNext = false;
axios.get = async (url) => {
  const name = new URL(url).searchParams.get("character_name");
  started.push({ name, at: Date.now() });
  // A reply that never finishes, however long the HTTP client's idle timeout would let it run.
  if (name === "Stuck") return new Promise(() => {});
  running++;
  if (running > 1) overlapped = true;
  await new Promise((resolve) => setTimeout(resolve, 20));
  running--;
  if (failNext) {
    failNext = false;
    throw new Error("403");
  }
  return { data: { ranks: name.startsWith("Nobody") ? [] : [{ characterName: name, level: 280 }] } };
};

(async () => {
  const [a, b, c] = await Promise.all(["Katie", "Zero", "Rally"].map((n) => lookupRankings(n)));
  check("each lookup gets its own row", a[0].characterName === "Katie" && b[0].characterName === "Zero" && c[0].characterName === "Rally");
  check("never two requests at once", !overlapped);
  const gaps = started.slice(1).map((s, i) => s.at - started[i].at);
  check("requests are spaced apart", gaps.every((g) => g >= RANKINGS_GAP_MS - 5), gaps.join(", "));

  started.length = 0;
  await lookupRankings("katie");
  check("a found row is reused, whatever the case", started.length === 0);
  await Promise.all([lookupRankings("Nobody1"), lookupRankings("Nobody1")]);
  check("the same name asked twice at once is one request", started.length === 1);
  check("a miss is reused for a while", (await lookupRankings("Nobody1")).length === 0 && started.length === 1);

  started.length = 0;
  failNext = true;
  let threw = false;
  try {
    await lookupRankings("Broken");
  } catch {
    threw = true;
  }
  check("a failure reaches the caller", threw);
  await lookupRankings("Broken");
  check("and is not cached: the next lookup asks again", started.length === 2);

  clearRankingsCache();
  const outcome = async (name) => {
    try {
      await lookupRankings(name);
      return "ok";
    } catch (error) {
      return error.busy ? "busy" : "error";
    }
  };
  const flood = Array.from({ length: RANKINGS_QUEUE_MAX + 3 }, (_, i) => outcome(`Flood${i}`));
  const results = await Promise.all(flood);
  check("a long queue refuses at once", results.includes("busy") && results.filter((r) => r === "ok").length <= RANKINGS_QUEUE_MAX + 1, results.join(" "));
  check("the queue it accepted still finishes", results.filter((r) => r === "ok").length >= RANKINGS_QUEUE_MAX);

  clearRankingsCache();
  const stuckAt = Date.now();
  const stuck = await (async () => {
    try {
      await lookupRankings("Stuck", { timeout: 150 });
      return "ok";
    } catch (error) {
      return error.busy ? "busy" : "error";
    }
  })();
  const took = Date.now() - stuckAt;
  check("a request that never settles is given up on at its limit, as busy", stuck === "busy" && took < 1000, `${stuck} after ${took}ms`);
  const after = await lookupRankings("Afterwards");
  check("and the queue moves on behind it", after[0]?.characterName === "Afterwards");

  console.log(failures === 0 ? "\nall passed" : `\n${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
})();
