// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The model chain every chat request walks: chat turns, summaries and the question-mark explanation.
// A model that fails with an outage is benched for all of them, a decline moves on without benching,
// and a real bug is thrown. No request is sent; the work each model does is a stub.
//
// Run: node tests/modelChain.js

delete process.env.SAKU_CHAT_MODEL;
const { MODEL_CHAIN, withModelChain } = require("../src/features/chat/model.js");

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

const [first, second] = MODEL_CHAIN;
const overloaded = Object.assign(new Error("Overloaded"), { status: 529 });
const quiet = (fn) => async (...args) => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    return await fn(...args);
  } finally {
    console.warn = warn;
  }
};

(async () => {
  check("the chain has two models to walk", Boolean(first && second), MODEL_CHAIN.join(", "));

  const got = await quiet(withModelChain)(async (modelId) => {
    if (modelId === first) throw overloaded;
    return "hi";
  });
  check("an outage hands the request to the next model", got.value === "hi" && got.modelId === second, JSON.stringify(got));

  const later = [];
  await withModelChain(async (modelId) => {
    later.push(modelId);
    return "ok";
  });
  check("the benched model is skipped by the next request", later[0] === second, later.join(", "));

  const empty = await withModelChain(async () => undefined);
  check("no answer from any model comes back as null", empty.value === null && empty.modelId === null);

  const declined = await withModelChain(async () => {
    throw Object.assign(new Error("declined"), { declined: true });
  });
  check("a decline is reported, not benched", declined.value === null && declined.declined === true);

  let threw = false;
  await withModelChain(async () => {
    throw new TypeError("a bug");
  }).catch(() => {
    threw = true;
  });
  check("a real error is thrown, not swallowed", threw);

  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
})();
