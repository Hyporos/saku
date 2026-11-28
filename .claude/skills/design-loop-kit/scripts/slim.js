#!/usr/bin/env node
/* slim.js: make a page smaller without changing what it shows.
   node slim.js <page.html> [out.html] [--keep cls1,cls2] [--no-prune]
   - drops CSS rules whose classes appear nowhere in the page's HTML or scripts
     (classes inside :not(), :is(), :where(), :has() and attribute selectors always count as used;
     a class built by joining strings, like "c3"+k, is kept when its start is joined like that)
   - drops icons from `var IC={...}` that no script or data names
   - drops unused @keyframes, strips CSS comments and spaces, and whole-line JS comments
     (only in a script with no backticks, and only when it still parses after)
   Prints the size before and after. build.js uses the same functions on every page it builds.
   Check the result looks the same (check-page.js --shots) before publishing a slimmed hand-built page. */
"use strict";
const fs = require("fs"), vm = require("vm");

/* ---------- CSS: split into blocks, respecting strings, comments and nesting ---------- */
function skipStr(s, i) { const q = s[i]; i++; while (i < s.length && s[i] !== q) { if (s[i] === "\\") i++; i++; } return i + 1; }
function blocks(s) {
  const out = []; let i = 0;
  while (i < s.length) {
    while (i < s.length && /\s/.test(s[i])) i++;
    if (i >= s.length) break;
    if (s.startsWith("/*", i)) { const e = s.indexOf("*/", i + 2); i = e < 0 ? s.length : e + 2; continue; }
    let j = i, par = 0;
    while (j < s.length) {
      const c = s[j];
      if (c === "\"" || c === "'") { j = skipStr(s, j); continue; }
      if (s.startsWith("/*", j)) { const e = s.indexOf("*/", j + 2); j = e < 0 ? s.length : e + 2; continue; }
      if (c === "(") par++; else if (c === ")") par--;
      else if (par <= 0 && (c === "{" || c === ";")) break;
      j++;
    }
    const pre = s.slice(i, j).replace(/\/\*[\s\S]*?\*\//g, "").trim();
    if (j >= s.length) { if (pre) out.push({ pre, stmt: true }); break; }
    if (s[j] === ";") { out.push({ pre, stmt: true }); i = j + 1; continue; }
    let k = j + 1, d = 1;
    while (k < s.length && d > 0) {
      const c = s[k];
      if (c === "\"" || c === "'") { k = skipStr(s, k); continue; }
      if (s.startsWith("/*", k)) { const e = s.indexOf("*/", k + 2); k = e < 0 ? s.length : e + 2; continue; }
      if (c === "{") d++; else if (c === "}") d--;
      k++;
    }
    out.push({ pre, body: s.slice(j + 1, k - 1) });
    i = k;
  }
  return out;
}
function splitTop(sel) {
  const out = []; let d = 0, cur = "";
  for (let i = 0; i < sel.length; i++) {
    const c = sel[i];
    if (c === "\"" || c === "'") { const e = skipStr(sel, i); cur += sel.slice(i, e); i = e - 1; continue; }
    if (c === "(" || c === "[") d++; else if (c === ")" || c === "]") d--;
    if (c === "," && d === 0) { out.push(cur.trim()); cur = ""; } else cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
/* classes a selector needs: outside attribute brackets and outside :not/:is/:where/:has */
function needed(sel) {
  let s = sel.replace(/"[^"]*"|'[^']*'/g, "\"\"").replace(/\[[^\]]*\]/g, "[]");
  for (let n = 0; n < 5; n++) s = s.replace(/:(not|is|where|has|matches|-webkit-any)\((?:[^()]|\([^()]*\))*\)/g, "");
  return (s.match(/\.(-?[_a-zA-Z][\w-]*)/g) || []).map((x) => x.slice(1));
}

/* the words a page's HTML and scripts use, plus the starts of classes joined in code */
function corpus(texts) {
  const words = new Set(), stems = new Set();
  for (const t of texts) {
    for (const w of t.match(/[A-Za-z_][\w-]*/g) || []) { words.add(w); if (w.includes("-")) w.split("-").forEach((p) => p && words.add(p)); }
    for (const m of t.matchAll(/([A-Za-z_][\w-]*)["']\s*\+/g)) stems.add(m[1]);
    for (const m of t.matchAll(/([A-Za-z_][\w-]*)\$\{/g)) stems.add(m[1]);
  }
  return { words, stems: Array.from(stems) };
}
function used(cls, C, keep) {
  if (C.words.has(cls) || (keep && keep.has(cls))) return true;
  return C.stems.some((s) => cls.startsWith(s));
}

function pruneCss(css, C, keep, dropped) {
  const out = [];
  for (const b of blocks(css)) {
    if (b.stmt) { out.push(b.pre + ";"); continue; }
    const at = /^@([\w-]+)/.exec(b.pre);
    if (at && /^(media|supports|container|layer|document|scope)$/.test(at[1])) {
      const inner = pruneCss(b.body, C, keep, dropped);
      if (inner.trim()) out.push(b.pre + "{" + inner + "}");
      continue;
    }
    if (at) { out.push(b.pre + "{" + b.body + "}"); continue; }
    const sels = splitTop(b.pre).filter((s) => needed(s).every((c) => used(c, C, keep)));
    if (!sels.length) { dropped.rules++; continue; }
    out.push(sels.join(",") + "{" + b.body + "}");
  }
  return out.join("\n");
}
function dropKeyframes(css, texts, dropped) {
  const out = [];
  const rest = blocks(css).filter((b) => !(b.pre && /^@(-webkit-)?keyframes\b/.test(b.pre)));
  const hay = rest.map((b) => b.pre + "{" + (b.body || "") + "}").join("\n") + "\n" + texts.join("\n");
  for (const b of blocks(css)) {
    if (b.stmt) { out.push(b.pre + ";"); continue; }
    const k = /^@(?:-webkit-)?keyframes\s+([\w-]+)/.exec(b.pre);
    if (k && !new RegExp("(^|[^\\w-])" + k[1] + "($|[^\\w-])").test(hay)) { dropped.keyframes++; continue; }
    out.push(b.pre + "{" + b.body + "}");
  }
  return out.join("\n");
}
/* comments out, runs of space to one, no space around { } ; , and no last ; */
function minCss(css) {
  let out = "", i = 0;
  while (i < css.length) {
    const c = css[i];
    if (c === "\"" || c === "'") { const e = skipStr(css, i); out += css.slice(i, e); i = e; continue; }
    if (css.startsWith("/*", i)) { const e = css.indexOf("*/", i + 2); i = e < 0 ? css.length : e + 2; out += " "; continue; }
    if (/\s/.test(c)) { if (!/[\s{};,>]$/.test(out) && out) out += " "; i++; continue; }
    if (/[{};,>]/.test(c)) out = out.replace(/ $/, "");
    out += c; i++;
  }
  return out.replace(/;}/g, "}").trim();
}
function slimCss(css, texts, opts) {
  opts = opts || {};
  const dropped = { rules: 0, keyframes: 0 };
  let out = css;
  if (opts.prune !== false) {
    const C = corpus(texts);
    out = pruneCss(out, C, new Set(opts.keep || []), dropped);
    out = dropKeyframes(out, texts, dropped);
  }
  return { css: minCss(out), dropped };
}
function slimIcons(icons, texts, keep) {
  const C = corpus(texts), k = new Set(keep || []), out = {};
  let dropped = 0;
  for (const n of Object.keys(icons)) { if (C.words.has(n) || k.has(n)) out[n] = icons[n]; else dropped++; }
  return { icons: out, dropped };
}
/* whole-line comments only, never inside a template literal; kept as is unless it still parses */
function slimJs(js) {
  if (js.includes("`")) return js;
  const out = js.replace(/^[ \t]*\/\*[^\n]*?\*\/[ \t]*\n/gm, "").replace(/^[ \t]*\/\*(?:(?!\*\/)[\s\S])*?\*\/[ \t]*\n/gm, "").replace(/^[ \t]*\/\/[^\n]*\n/gm, "");
  try { new vm.Script(out); return out; } catch (e) { return js; }
}

/* ---------- a whole built page ---------- */
function slimHtml(html, opts) {
  opts = opts || {};
  const styles = [], scripts = [];
  let body = html.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (m, c) => { styles.push(c); return "\u0000S" + (styles.length - 1) + "\u0000"; });
  body = body.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (m, a, c) => { scripts.push({ a, c }); return "\u0000J" + (scripts.length - 1) + "\u0000"; });
  const icRe = /var IC=(\{[\s\S]*?\});\n/;
  let iconsDropped = 0;
  for (const s of scripts) {
    const m = icRe.exec(s.c);
    if (!m) continue;
    let ic; try { ic = JSON.parse(m[1]); } catch (e) { continue; }
    const others = [body].concat(scripts.map((x) => (x === s ? x.c.replace(m[0], "") : x.c)));
    const r = slimIcons(ic, others, opts.keepIcons);
    iconsDropped += r.dropped;
    s.c = s.c.replace(m[0], "var IC=" + JSON.stringify(r.icons).replace(/<\//g, "<\\/") + ";\n");
  }
  const texts = [body].concat(scripts.map((x) => x.c));
  const drop = { rules: 0, keyframes: 0 };
  const cssOut = styles.map((c) => { const r = slimCss(c, texts, opts); drop.rules += r.dropped.rules; drop.keyframes += r.dropped.keyframes; return r.css; });
  const jsOut = scripts.map((x) => (/\bsrc=/.test(x.a) ? x.c : slimJs(x.c)));
  const out = body.replace(/\u0000S(\d+)\u0000/g, (m, n) => "<style>" + cssOut[+n] + "</style>").replace(/\u0000J(\d+)\u0000/g, (m, n) => "<script" + scripts[+n].a + ">" + jsOut[+n] + "</script>");
  return { html: out, dropped: { rules: drop.rules, keyframes: drop.keyframes, icons: iconsDropped } };
}

module.exports = { slimCss, slimIcons, slimJs, slimHtml, minCss, corpus };

if (require.main === module) {
  const argv = process.argv.slice(2), A = {}, files = [];
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a === "--no-prune") A.prune = false; else if (a === "--keep") A.keep = argv[++i].split(","); else files.push(a); }
  if (!files[0]) { console.error("usage: slim.js <page.html> [out.html] [--keep cls1,cls2] [--no-prune]"); process.exit(2); }
  const html = fs.readFileSync(files[0], "utf8");
  const r = slimHtml(html, A);
  const out = files[1] || files[0].replace(/\.html?$/, "") + ".slim.html";
  fs.writeFileSync(out, r.html);
  console.log(out + "  " + (html.length / 1024).toFixed(1) + " KB -> " + (r.html.length / 1024).toFixed(1) + " KB  (dropped " + r.dropped.rules + " CSS rules, " + r.dropped.keyframes + " keyframes, " + r.dropped.icons + " icons)");
}
