const axios = require("axios");
const { alnum } = require("./gameData.js");
const { log } = require("../../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// MapleStory Wiki lookups behind the searchMapleStory tool, cached for a few hours.

function decodeEntities(s) {
  return String(s)
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#8217;|&#0?39;|&apos;/g, "'")
    .replace(/&#8211;|&#8212;/g, "-")
    .replace(/&#8230;/g, "...")
    .replace(/&#\d+;/g, "");
}

// ⎯⎯ MapleStory wiki lookups ⎯⎯ //

const WIKI_API = "https://maplestorywiki.net/api.php";
const REQUEST_UA = { "User-Agent": "SakuBot/1.0 (guild culvert bot)" };
const WIKI_CACHE = new Map();
const WIKI_TTL = 6 * 60 * 60 * 1000;

async function wikiRequest(params) {
  const { data } = await axios.get(WIKI_API, { params: { format: "json", ...params }, timeout: 15000, headers: REQUEST_UA });
  return data;
}

function stripWikiHtml(html) {
  return decodeEntities(
    String(html)
      .replace(/<style[\s\S]*?<\/style>/g, " ")
      .replace(/<script[\s\S]*?<\/script>/g, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&#160;|&nbsp;/g, " ")
  )
    .replace(/\[\s*edit(\s*\|\s*edit source)?\s*\]/gi, " ")
    .replace(/\[\s*\d+\s*\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Wiki pages open with infobox and lore clutter, so keep a short head plus a window around the first
// query hit further down.
function wikiExcerpt(text, query, headCap = 1200) {
  const head = text.slice(0, headCap);
  const words = String(query)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 3);
  const lower = text.toLowerCase();
  const at = words.map((w) => lower.indexOf(w)).filter((i) => i > headCap).sort((a, b) => a - b)[0];
  return at === undefined ? head : `${head} [...] ${text.slice(at - 250 > 0 ? at - 250 : 0, at + 900)}`;
}

// The answer to "how does X work" lives in a page section, not the intro, so pull the sections whose
// headings look relevant to the question.
const SECTION_HINTS = /(mechanic|pattern|attack|battle|phase|skill|effect|enhance|obtain|acquisi|drop|reward|overview|requirement|upgrade|level|stat|potential|cost)/i;

async function wikiSections(title, query) {
  const words = String(query)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 3);
  const listed = await wikiRequest({ action: "parse", page: title, prop: "sections", redirects: 1 });
  const scored = (listed?.parse?.sections ?? [])
    .map((s) => {
      const line = String(s.line ?? "");
      const hit = words.some((w) => line.toLowerCase().includes(w));
      return { index: s.index, line, score: (hit ? 2 : 0) + (SECTION_HINTS.test(line) ? 1 : 0) };
    })
    .filter((s) => s.score > 0 && s.index)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);

  const parts = await Promise.all(
    scored.map(async (s) => {
      const body = await wikiRequest({ action: "parse", page: title, prop: "text", section: s.index, redirects: 1 });
      const text = stripWikiHtml(body?.parse?.text?.["*"] ?? "");
      return text ? `[${s.line}] ${text.slice(0, 1100)}` : null;
    })
  );
  return parts.filter(Boolean);
}

// Quest steps, story recaps, and cosmetic drops crowd out the page that actually answers things.
const isJunkPage = (title) => /^\(|Quests?(\/|$)|\/(Story|Monster|NPC)|Soul Shard|Cube Chair|Chair$|Damage Skin|Title$/i.test(title);

// Wiki search is strict AND matching, so a natural-language question ("limbo boss mechanics") finds
// nothing. Strip filler and progressively shorten until something hits.
const FILLER =
  /\b(a|an|the|of|in|on|at|for|to|do|does|did|is|are|was|were|how|what|which|who|whom|when|where|why|and|or|about|me|my|can|you|tell|explain|work|works|working|maplestory|maple|mechanic|mechanics|guide|info|information|stuff|thing|things|please|best|good|get|getting|make|made)\b/gi;

function queryVariants(query) {
  const raw = String(query).trim();
  const trimmed = raw.replace(/[?!.,"']/g, " ").replace(FILLER, " ").replace(/\s+/g, " ").trim();
  const words = trimmed.split(" ").filter(Boolean);
  const variants = [raw];
  if (trimmed && trimmed.toLowerCase() !== raw.toLowerCase()) variants.push(trimmed);
  if (words.length > 2) variants.push(words.slice(0, 2).join(" "));
  if (words.length > 1) variants.push(words[0]);
  return [...new Set(variants.filter(Boolean))];
}

// Prefer the topic page itself over its quest, story, and monster subpages.
function rankHits(hits, query) {
  const q = alnum(query);
  const score = (title) => {
    const t = alnum(title);
    if (t === q) return 3;
    if (q && t.startsWith(q)) return 2;
    if (isJunkPage(title)) return -1;
    return 0;
  };
  return [...hits].sort((a, b) => score(b.title) - score(a.title));
}

async function searchMapleStory(query) {
  const key = String(query).trim().toLowerCase();
  const cached = WIKI_CACHE.get(key);
  if (cached && Date.now() - cached.at < WIKI_TTL) return cached.data;

  let hits = [];
  let matchedOn = null;
  for (const variant of queryVariants(query)) {
    const found = await wikiRequest({ action: "query", list: "search", srsearch: variant, srlimit: 6 });
    hits = rankHits(found?.query?.search ?? [], variant);
    if (hits.length) {
      matchedOn = variant;
      break;
    }
  }
  if (!hits.length) {
    return { query, found: false, message: "The wiki has nothing for that. Try one or two key words instead, or answer from your own knowledge and flag that you're not certain." };
  }

  const useful = hits.filter((h) => !isJunkPage(h.title));
  const targets = (useful.length ? useful : hits).slice(0, 2);

  const pages = (
    await Promise.all(
      targets.map(async (hit, i) => {
        try {
          const parsed = await wikiRequest({ action: "parse", page: hit.title, prop: "text", redirects: 1 });
          const text = stripWikiHtml(parsed?.parse?.text?.["*"] ?? "");
          if (!text) return null;
          const url = `https://maplestorywiki.net/${encodeURIComponent(hit.title.replace(/ /g, "_"))}`;
          if (i > 0) return { title: hit.title, url, excerpt: wikiExcerpt(text, query, 900) };
          const sections = await wikiSections(hit.title, query).catch(() => []);
          return { title: hit.title, url, excerpt: wikiExcerpt(text, query, sections.length ? 700 : 1400), sections };
        } catch (err) {
          log.error("CHAT", `Saku wiki page fetch failed: ${hit.title}`, err?.message);
          return null;
        }
      })
    )
  ).filter(Boolean);

  const data = {
    query,
    found: pages.length > 0,
    matchedOn,
    weakMatch: !useful.length,
    source: "MapleStory Wiki (maplestorywiki.net)",
    pages,
    relatedPages: hits.slice(2).map((h) => h.title),
    note: useful.length
      ? "Wiki text can lag behind the newest patch and leans KMS. Answer confidently from it, but don't quote long chunks and don't state numbers it doesn't give."
      : "Only tangential pages (quests, lore, cosmetics) matched, so this may not answer the question. Try a different search term, or answer from your own knowledge and say you're not fully sure.",
  };
  if (WIKI_CACHE.size > 150) WIKI_CACHE.clear();
  WIKI_CACHE.set(key, { at: Date.now(), data });
  return data;
}

module.exports = { REQUEST_UA, searchMapleStory };
