#!/usr/bin/env node
/* build.js: put a round folder together into one self-contained pick page.
   node build.js <round-dir> [out.html] [--lib <dir>] [--no-slim]
   The round folder holds page.json (the questions) and, as needed:
     options/*.html  an option's phone as a snippet (page.json "file"), or "html" inline
     screen.js       draws and drives phones in code (var SCREEN = {build, init, play, reset})
     own.css, tokens.css, icons.json
   The project's page library (page.json "lib", or --lib) adds tokens.css, lib.css, lib.js and icons.json
   that every round shares, so a round holds only what is new.
   Every question marks exactly one option "recommended" (its one short line on why); the build refuses none or two.
   In snippets, {{ic:name}} becomes the icon's SVG. The page is slimmed: CSS rules and icons it never uses are dropped. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const { slimCss, slimIcons, slimJs } = require("../scripts/slim.js");
const KIT = __dirname;

function build(dirArg, outArg, o) {
  o = o || {};
  const dir = path.resolve(dirArg);
  const rd = (p) => fs.readFileSync(p, "utf8");
  const opt = (p) => (p && fs.existsSync(p) ? rd(p) : "");
  const json = (p) => (p && fs.existsSync(p) ? JSON.parse(rd(p)) : {});
  const P = JSON.parse(rd(path.join(dir, "page.json")));
  const libDir = o.lib ? path.resolve(o.lib) : P.lib ? path.resolve(dir, P.lib) : null;
  if (libDir && !fs.existsSync(libDir)) throw new Error("the page library is not there: " + libDir);
  const L = (f) => (libDir ? path.join(libDir, f) : null);
  const problems = [], notes = [];

  /* the shape of page.json: catch typos and missing parts before the browser does */
  const KNOWN = ["title", "key", "file", "eyebrow", "h1", "lede", "font", "fontWeights", "back", "slowFactor", "stillName", "stillHint", "quick", "standard", "stillFade", "ease", "buzzes", "buzzLine", "questions", "built", "builtTitle", "builtLede", "picked", "iconStroke", "copyPrefix", "lib", "phone", "save", "slim", "keepClasses", "keepIcons", "budgetKB", "taste"];
  for (const k of Object.keys(P)) if (!KNOWN.includes(k) && !k.startsWith("_")) notes.push("page.json: unknown field \"" + k + "\" (ignored)");
  if (!P.title) problems.push("page.json needs a title");
  if (!Array.isArray(P.questions) || !P.questions.length) problems.push("page.json needs questions");
  const screenJs = opt(path.join(dir, "screen.js"));
  const libJs = opt(L("lib.js"));
  const icon = (icons, n, cls) => "<svg class=\"i" + (cls ? " " + cls : "") + "\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"" + (P.iconStroke || 1.5) + "\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\">" + (icons[n] || "") + "</svg>";
  const icons = Object.assign({}, json(path.join(KIT, "icons.json")), json(L("icons.json")), json(path.join(dir, "icons.json")));
  const snippet = (x, where) => {
    if (x.file) { const f = path.resolve(dir, x.file); if (!fs.existsSync(f)) { problems.push(where + ": file not found " + x.file); return; } x.html = rd(f); delete x.file; }
    if (typeof x.html === "string") x.html = x.html.replace(/\{\{ic:([\w-]+)(?:\s+([\w -]+))?\}\}/g, (m, n, c) => { if (!icons[n]) problems.push(where + ": no icon \"" + n + "\""); return icon(icons, n, c); });
  };
  const ids = new Set();
  (P.questions || []).forEach((q, i) => {
    const w = "question " + (i + 1);
    if (!q.id || !q.title || !Array.isArray(q.opts) || !q.opts.length) { problems.push(w + " needs id, title and opts"); return; }
    if (ids.has(q.id)) problems.push(w + ": id \"" + q.id + "\" used twice"); ids.add(q.id);
    snippet(q, w);
    const oids = new Set();
    q.opts.forEach((op, j) => {
      const ow = w + " option " + (op.id || j + 1);
      if (!op.id || !op.name) problems.push(ow + " needs id and name");
      if (oids.has(op.id)) problems.push(ow + ": id used twice"); oids.add(op.id);
      snippet(op, ow);
      const framed = q.frame !== false && op.frame !== false;
      if (framed && op.html === undefined && q.html === undefined && !/\bbuild\s*[:(]/.test(screenJs + libJs)) problems.push(ow + ": a phone with nothing to show (give it html, a file, or a screen.js with build)");
      if (op.li && op.li.length > 3) notes.push(ow + ": " + op.li.length + " bullets (three at most reads best on a phone)");
      if (op.recommended !== undefined && (typeof op.recommended !== "string" || !op.recommended.trim())) problems.push(ow + ": \"recommended\" is the one short line on why, as text");
      else if (op.recommended && op.recommended.length > 120) notes.push(ow + ": the recommended line is " + op.recommended.length + " characters (one short line reads best)");
    });
    const recs = q.opts.filter((op) => op.recommended !== undefined).length;
    if (recs !== 1) problems.push(w + ": " + (recs ? recs + " options marked recommended" : "no option marked recommended") + " (every question marks exactly one: \"recommended\": \"one short line on why\" on that option)");
    if (P.picked && P.picked[q.id] && !oids.has(P.picked[q.id])) problems.push("picked." + q.id + " names no option");
  });
  (P.built || []).forEach((b, i) => snippet(b, "built " + (i + 1)));
  if (!icons.play || !icons.copy) problems.push("icons need at least play and copy");

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[c]);
  const font = P.font || "Inter";
  const ledes = [].concat(P.lede || []).map((l) => "<p class=\"lede\">" + l + "</p>").join("\n  ");
  const sub = {
    TITLE: esc(P.title), FONT_URL: encodeURIComponent(font).replace(/%20/g, "+") + ":wght@" + (P.fontWeights || "400;500;600;700;800"),
    EYEBROW: esc(P.eyebrow || ""), H1: esc(P.h1 || P.title), LEDE: ledes,
    BACK_HREF: esc(P.back || "index.html"), BACK_HIDDEN: P.back === false ? " hidden" : "",
    SLOW_HINT: esc((P.slowFactor || 4) + "x slower"), STILL_NAME: esc(P.stillName || "Remove animations"), STILL_HINT: esc(P.stillHint || "the phone's setting"),
    VIB_HIDDEN: P.buzzes ? "" : " hidden", BUZZ_LINE: P.buzzLine ? "<p class=\"buzzline\">" + P.buzzLine + "</p>" : "",
    COPY_ICON: icon(icons, "copy").replace("class=\"i\" ", ""),
  };
  const fill = (s) => s.replace(/\{\{([A-Z0-9_]+)\}\}/g, (m, k) => (k in sub ? sub[k] : m));
  const head = fill(rd(path.join(KIT, "head.html"))), body = fill(rd(path.join(KIT, "body.html")));
  let css = [rd(path.join(KIT, "chrome.css")), rd(path.join(KIT, "phone.css")), opt(L("tokens.css")), opt(L("lib.css")), opt(path.join(dir, "tokens.css")), opt(path.join(dir, "own.css"))].join("\n");
  css = ":root{--pg-font:\"" + font + "\",system-ui,-apple-system,\"Segoe UI\",sans-serif}\n" + css;
  let code = rd(path.join(KIT, "core.js")) + "\n" + libJs + "\n" + screenJs + "\nDL.start();\n";
  const data = (ic) => ("var PAGE=" + JSON.stringify(P) + ";\nvar IC=" + JSON.stringify(ic) + ";\n").replace(/<\//g, "<\\/");

  let usedIcons = icons, dropped = { rules: 0, keyframes: 0, icons: 0 };
  const rawSize = head.length + css.length + body.length + data(icons).length + code.length;
  if (P.slim !== false && !o.noSlim) {
    const texts = [body, JSON.stringify(P), code];
    const si = slimIcons(icons, texts, (P.keepIcons || []).concat(["play", "copy", "heart"]));
    usedIcons = si.icons; dropped.icons = si.dropped;
    const sc = slimCss(css, texts, { keep: P.keepClasses });
    css = sc.css; dropped.rules = sc.dropped.rules; dropped.keyframes = sc.dropped.keyframes;
    code = slimJs(code);
  }
  const js = data(usedIcons) + code;
  if (/<\/script/i.test(js)) problems.push("a literal closing script tag inside the script (write <\\/script> in strings)");
  if (/<\/style/i.test(css)) problems.push("a closing style tag inside the CSS");
  try { new vm.Script(js, { filename: "page-script.js" }); } catch (e) { problems.push("the script does not parse: " + e.message + " (an unescaped apostrophe in a single-quoted string?)"); }
  if (problems.length) { const e = new Error("build refused:\n- " + problems.join("\n- ")); e.problems = problems; throw e; }

  const html = head + css + body + js + "</script>\n</body>\n</html>\n";
  const out = outArg ? path.resolve(outArg) : path.join(dir, P.file || "page.html");
  fs.writeFileSync(out, html);
  const dashes = (html.replace(/<script[\s\S]*?<\/script>/g, "").match(/—/g) || []).length + (JSON.stringify(P).match(/—/g) || []).length;
  const kb = html.length / 1024, budget = P.budgetKB || 120;
  if (dashes) notes.push(dashes + " em dashes in the text");
  if (kb > budget) notes.push("over the " + budget + " KB budget: move shared parts into the page library, or drop what the round does not ask about");
  const nOpts = (P.questions || []).reduce((n, q) => n + q.opts.length, 0);
  return { out, kb, rawKb: rawSize / 1024, dropped, notes, questions: (P.questions || []).length, options: nOpts };
}
module.exports = { build };

if (require.main === module) {
  const argv = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a === "--lib") o.lib = argv[++i]; else if (a === "--no-slim") o.noSlim = true; else pos.push(a); }
  if (!pos[0]) { console.error("usage: build.js <round-dir> [out.html] [--lib <dir>] [--no-slim]"); process.exit(2); }
  try {
    const r = build(pos[0], pos[1], o);
    console.log(r.out + "  " + r.kb.toFixed(1) + " KB  (" + r.questions + " questions, " + r.options + " options; slimmed from " + r.rawKb.toFixed(1) + " KB: " + r.dropped.rules + " CSS rules, " + r.dropped.icons + " icons dropped)");
    for (const n of r.notes) console.log("note  " + n);
  } catch (e) { console.error(e.message); process.exit(1); }
}
