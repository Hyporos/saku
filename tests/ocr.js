require("dotenv").config();
const assert = require("node:assert");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The model chain behind /scan, /culvertping and the webapp scan route. It is the one place where
// getting it wrong is invisible: a bad read writes a wrong score or drops a member silently, and the
// retry and fallback rules are what decide whether a bad read happens at all. None of it was tested.
//
// The Anthropic SDK is replaced in the require cache before ocr.js loads, so every branch can be driven
// deterministically without a network call or an API key.
//
// Run: node tests/ocr.js

const SDK = require.resolve("@anthropic-ai/sdk");
const GENAI = require.resolve("@google/genai");
const TRANSIENT = require.resolve("../src/lib/transient.js");

// transient.js checks errors with instanceof against the SDK's classes, so the fake needs them too.
// Gemini is stubbed so a test can never reach it, and the key is cleared so creditsOut() stays false.
// Set to empty rather than deleted: dotenv only fills variables that are missing, and .env may hold real ones.
process.env.GEMINI_API_KEY = "";
process.env.ANTHROPIC_WORKSPACE_ID = "";

// Rebuilt per test so the module-level cooldown map starts empty each time.
function loadOcr(script) {
  const calls = [];
  const clients = [];
  const fake = class {
    static RateLimitError = class extends Error {};
    static InternalServerError = class extends Error {};
    static APIConnectionError = class extends Error {};
    constructor(options) {
      clients.push(options);
    }
    beta = {
      messages: {
        async create({ model }) {
          calls.push(model);
          const behaviour = script[model];
          const step = Array.isArray(behaviour) ? behaviour.shift() : behaviour;
          if (typeof step === "function") return step();
          if (step instanceof Error) throw step;
          return { content: [{ type: "text", text: step }], stop_reason: "end_turn" };
        },
      },
    };
  };

  require.cache[SDK] = { id: SDK, filename: SDK, loaded: true, exports: fake };
  require.cache[GENAI] = { id: GENAI, filename: GENAI, loaded: true, exports: { GoogleGenAI: class {} } };
  delete require.cache[TRANSIENT];
  delete require.cache[require.resolve("../src/features/scan/ocr.js")];
  const ocr = require("../src/features/scan/ocr.js");
  return { ocr, calls, clients };
}

const transient = (message) => Object.assign(new Error(message), { status: Number.parseInt(message, 10) });
const read = (ocr) => ocr.readImage({ prompt: "p", data: "ZGF0YQ==", mimeType: "image/png" });

let failed = 0;
const check = async (name, fn) => {
  try {
    await fn();
    console.log(`pass  ${name}`);
  } catch (err) {
    failed++;
    console.log(`FAIL  ${name}\n      ${err.message}`);
  }
};

(async () => {
  await check("a clean read uses the primary and stops there", async () => {
    const { ocr, calls } = loadOcr({ "claude-opus-5-5": "Rally 304130" });
    assert.strictEqual(await read(ocr), "Rally 304130");
    assert.deepStrictEqual(calls, ["claude-opus-5-5"], "should not have touched the fallbacks");
  });

  // The primary is worth waiting on: descending is a quality downgrade on the one operation where
  // being wrong goes unnoticed.
  await check("a rate limit retries the primary rather than descending", async () => {
    const { ocr, calls } = loadOcr({
      "claude-opus-5-5": [transient("429 Too Many Requests"), "Rally 304130"],
    });
    assert.strictEqual(await read(ocr), "Rally 304130");
    assert.deepStrictEqual(calls, ["claude-opus-5-5", "claude-opus-5-5"], "should have retried the same model");
  });

  await check("the primary gets three tries before anything else is used", async () => {
    const { ocr, calls } = loadOcr({
      "claude-opus-5-5": [transient("503"), transient("503"), transient("503")],
      "claude-sonnet-5-5": "Rally 304130",
    });
    assert.strictEqual(await read(ocr), "Rally 304130");
    assert.strictEqual(calls.filter((m) => m === "claude-opus-5-5").length, 3, "primary attempts");
    assert.strictEqual(calls.at(-1), "claude-sonnet-5-5", "should have fallen through in chain order");
  });

  // An empty answer is not an error but is definitely not a result either.
  await check("an empty answer is retried, not accepted", async () => {
    const { ocr, calls } = loadOcr({ "claude-opus-5-5": ["   ", "Rally 304130"] });
    assert.strictEqual(await read(ocr), "Rally 304130");
    assert.strictEqual(calls.length, 2, "the blank answer should not have been returned");
  });

  // A malformed request or a bad key is not going to fix itself on the next model.
  await check("a non-transient failure throws at once and spares the chain", async () => {
    const { ocr, calls } = loadOcr({
      "claude-opus-5-5": new Error("400 Invalid argument: image too large"),
      "claude-sonnet-5-5": "should never be reached",
    });
    await assert.rejects(read(ocr), /Invalid argument/);
    assert.deepStrictEqual(calls, ["claude-opus-5-5"], "must not fall through on a real error");
  });

  await check("every model down gives the retry-later message, flagged for the caller", async () => {
    const { ocr, calls } = loadOcr({
      "claude-opus-5-5": [transient("429"), transient("429"), transient("429")],
      "claude-sonnet-5-5": transient("429"),
    });
    await assert.rejects(read(ocr), (err) => {
      assert.strictEqual(err.quotaExhausted, true, "the flag /scan checks to show this text verbatim");
      assert.match(err.message, /busy or down/);
      assert.ok(err.cause, "the underlying failure should be kept");
      return true;
    });
    assert.strictEqual(calls.length, 4, "3 primary attempts + 1 on the fallback");
  });

  // Benching is what stops a burst from paying the retry cost on every image in a scan.
  await check("a benched model is skipped on the next read", async () => {
    const { ocr, calls } = loadOcr({
      "claude-opus-5-5": [transient("429"), transient("429"), transient("429")],
      "claude-sonnet-5-5": ["Rally 304130", "Etel 209729"],
    });
    await read(ocr);
    const afterFirst = calls.length;
    assert.strictEqual(await read(ocr), "Etel 209729");
    assert.strictEqual(calls.length - afterFirst, 1, "the second read should go straight to the fallback");
    assert.strictEqual(calls.at(-1), "claude-sonnet-5-5");
  });

  await check("a recovered model clears its bench", async () => {
    const { ocr, calls } = loadOcr({
      "claude-opus-5-5": ["Rally 304130"],
    });
    await read(ocr);
    assert.deepStrictEqual(calls, ["claude-opus-5-5"]);
  });

  // The prompts are shared so /scan and the webapp parse a screenshot identically; a divergence
  // there shows up as wrong scores nobody thinks to question.
  await check("both prompts are exported and carry the ellipsis rule", async () => {
    const { ocr } = loadOcr({});
    assert.match(ocr.CULVERT_SCAN_PROMPT, /[Ee]llipsis/);
    assert.match(ocr.CULVERTPING_PROMPT, /[Tt]runcation|[Ee]llipsis/);
    assert.match(ocr.CULVERT_SCAN_PROMPT, /raw integer/, "scores must be asked for without commas");
  });

  await check("the workspace header is sent when ANTHROPIC_WORKSPACE_ID is set, and the timeout is 90s", async () => {
    process.env.ANTHROPIC_WORKSPACE_ID = "wrkspc_test";
    try {
      const { clients } = loadOcr({});
      assert.strictEqual(clients.length, 1);
      assert.deepStrictEqual(clients[0].defaultHeaders, { "anthropic-workspace-id": "wrkspc_test" });
      assert.strictEqual(clients[0].timeout, 90000);
    } finally {
      process.env.ANTHROPIC_WORKSPACE_ID = "";
    }
  });

  await check("no workspace header is sent when ANTHROPIC_WORKSPACE_ID is unset", async () => {
    const { clients } = loadOcr({});
    assert.strictEqual(clients[0].defaultHeaders, undefined);
  });

  console.log(failed ? `\n${failed} failed` : "\nall passed");
  process.exit(failed ? 1 : 0);
})();
