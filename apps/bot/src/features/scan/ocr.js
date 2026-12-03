const Anthropic = require("@anthropic-ai/sdk");
const { isTransient } = require("../../lib/transient.js");
const { log } = require("../../lib/log.js");
require("dotenv").config();

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Shared screenshot reader for /scan, /culvertping and the webapp scan route.
//
// These used to call one model with no retry, so a single rate limit failed the whole command. The
// chain and the benching stay for a real outage, but with billing on the key the problem changed
// shape: a 429 is a per-minute burst that clears in seconds, not a spent daily cap. So the primary is
// retried before anything descends, because descending is a quality downgrade on the one operation
// where being wrong is invisible. A misread name writes a wrong score or quietly drops a member, and
// nobody finds out until they check their own graph. That's also why the chain is three capable models
// and no lite tier: if all of them are down, an error the bee can retry beats a bad read nobody
// questions. Scanning happens right after Thursday reset, when getting it right matters most.

// Opus leads because a scan is a few images a week, so even at Opus rates a whole scan costs cents,
// and the cheapest thing here by far is not writing a wrong score. SAKU_OCR_MODEL jumps the queue.
const MODEL_CHAIN = [...new Set([process.env.SAKU_OCR_MODEL, "claude-opus-5-5", "claude-sonnet-5-5"].filter(Boolean))];
// Medium rather than chat's low: reading a dense table is exactly where a second look pays off.
const EFFORT = process.env.SAKU_OCR_EFFORT || "medium";
// A full guild page is ~200 lines of output, with thinking on top of that.
const MAX_TOKENS = 8000;
const PRIMARY_ATTEMPTS = 3; // only the primary is worth waiting on; below it, one try each
const RETRY_DELAY_MS = 1500;
const COOLDOWN_MS = 60 * 1000; // a per-minute limit clears on its own, so don't bench for long
const BUSY_MESSAGE = "Error - Every image model is busy or down right now. Give it a minute and run the scan again.";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const cooldowns = new Map();
// A key that isn't scoped to one workspace has to name the workspace it bills on every request.
const ai = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
  timeout: 90000,
  maxRetries: 0, // retries are the chain's job below, so the SDK's own would only double the wait
  defaultHeaders: process.env.ANTHROPIC_WORKSPACE_ID ? { "anthropic-workspace-id": process.env.ANTHROPIC_WORKSPACE_ID } : undefined,
});

// The prompt lives with the reader because /scan and the webapp scan route must parse a screenshot
// the same way. They each had their own byte-identical copy, so a tuning fix (a new ellipsis rule, a
// column quirk) would have landed in one and silently not the other, and that divergence shows up as
// wrong scores nobody thinks to question.
const CULVERT_SCAN_PROMPT = `Analyze this MapleStory guild culvert participation screenshot.

Perform a precise horizontal scan of each row to link the 'Character Name' (Leftmost Column) with the 'Culvert Score' (Rightmost Column).

Rules:
- Spatial Mapping: Treat the first text string as 'CharacterName' and the final integer in the row as 'Score'.
- Ignore Context: Skip all middle columns (Class, Level, World, Guild).
- Data Integrity: If a score is missing or obscured, default to 0.
- Character Encoding: Preserve all special characters and symbols (ö, á, etc.) exactly as rendered.
- Formatting: Return ONLY 'CharacterName Score' (space-separated), one per line. No headers, no intro text.
- Ellipsis Truncation: If a character name contains an ellipsis (..), treat the ellipsis as the end of the name.
- Strict Column Separation: Do not include any text that follows an ellipsis (e.g., if you see heatherhah..Dawn, the name is just heatherhah).
- Integer Only Scores: Output the culvert score as a raw integer with no commas or symbols (e.g., 216993 instead of 216,993).

Example output:
PlayerName1 63100
PlayerName2 62918
PlayerName3 0`;

// /culvertping reads the same screenshot for names alone, so its prompt lives beside the one above
// rather than inline in the command — the two share the ellipsis and column rules, and those are
// exactly the rules that get tuned.
const CULVERTPING_PROMPT = `Analyze this MapleStory guild list screenshot for the 'culvertping' utility.

Your goal is to extract character names with 100% accuracy, specifically handling truncated names and column overlaps.

Rules:
- Truncation Logic: If a character name contains an ellipsis (..), stop the extraction immediately at the first dot. Do not include the dots or any text following them (e.g., 'heatherhah..Dawn' becomes 'heatherhah').
- Column Isolation: Extract ONLY the first vertical column. Strictly ignore the Class (Adele, Night Walker, etc.), Level, and Score columns.
- Encoding: Preserve all special characters (ö, á, etc.) exactly as they appear.
- Formatting: Return ONLY the character names, one per line. No headers, introductory text, or blank lines.

Example output:
PlayerName1
PlayerName2
PlayerName3`;

/**
 * Fetch a Discord attachment and return it as base64, ready for readImage.
 *
 * @param {Object} attachment - The attachment from interaction.options.getAttachment.
 * @returns {Promise<{data: string, mimeType: string}>}
 */
async function fetchAttachment(attachment) {
  // proxyURL first: it is the CDN copy, and it keeps working when the original URL's signature has
  // aged out from under a slow interaction.
  const response = await fetch(attachment.proxyURL || attachment.url);
  if (!response.ok) throw new Error("Image fetch failed");
  return {
    data: Buffer.from(await response.arrayBuffer()).toString("base64"),
    mimeType: attachment.contentType || "image/png",
  };
}

/**
 * Reads an image with the first model that answers.
 *
 * @param {Object} options
 * @param {string} options.prompt - The extraction instructions.
 * @param {string} options.data - Base64 image data.
 * @param {string} [options.mimeType] - Image mime type, defaults to image/png.
 * @returns {Promise<string>} The model's raw text response.
 */
async function readImage({ prompt, data, mimeType = "image/png" }) {
  const ready = MODEL_CHAIN.filter((m) => Date.now() > (cooldowns.get(m) ?? 0));
  const chain = ready.length ? ready : MODEL_CHAIN; // all benched, so try anyway

  let lastError = null;
  for (const [index, modelId] of chain.entries()) {
    const attempts = index === 0 ? PRIMARY_ATTEMPTS : 1;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        const result = await ai.beta.messages.create({
          model: modelId,
          max_tokens: MAX_TOKENS,
          output_config: { effort: EFFORT },
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          messages: [
            {
              role: "user",
              content: [
                { type: "image", source: { type: "base64", media_type: mimeType, data } },
                { type: "text", text: prompt },
              ],
            },
          ],
        });
        // A cut-off list would silently drop everyone below the cut, so it is treated as a failed read.
        if (result.stop_reason === "max_tokens") throw new Error(`${modelId} ran out of output tokens mid-list`);
        const text = result.content
          .filter((b) => b.type === "text")
          .map((b) => b.text)
          .join("");
        // An empty answer is worth another go rather than failing the scan, so it takes the retry
        // path with the rate limits.
        if (!text?.trim()) {
          const empty = new Error("Empty response from the image model");
          empty.retryable = true;
          throw empty;
        }
        cooldowns.delete(modelId);
        return text;
      } catch (err) {
        lastError = err;
        if (!err?.retryable && !isTransient(err)) throw err;
        if (attempt < attempts) {
          log.warn("SCAN", `${modelId} busy, retrying in ${RETRY_DELAY_MS}ms (attempt ${attempt} of ${attempts})`);
          await sleep(RETRY_DELAY_MS);
          continue;
        }
        cooldowns.set(modelId, Date.now() + COOLDOWN_MS);
        log.warn("SCAN", `model ${modelId} unavailable, trying the next one (${(err?.message ?? "").replace(/\s+/g, " ").slice(0, 60)})`);
      }
    }
  }

  const busy = new Error(BUSY_MESSAGE);
  busy.quotaExhausted = true; // the flag /scan, /culvertping and the scan route check to show this text as-is
  busy.cause = lastError;
  throw busy;
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

module.exports = { readImage, fetchAttachment, CULVERT_SCAN_PROMPT, CULVERTPING_PROMPT };
