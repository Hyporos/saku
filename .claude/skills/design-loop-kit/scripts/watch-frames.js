#!/usr/bin/env node
/* watch-frames.js: watch interactions in slow motion and report glitches in words.
   node watch-frames.js <page.html | url> (--plays | --target <selector>) [options]
     --plays                   every play button on the page ([data-play]), each in its own phone; with --q q1 only that question
     --target <selector>       what to press; with --each, every match (one run each), else the first
     --action click|hold|none  what to do to the target (default click)
     --hold <ms>               how long a hold lasts, in page time (default 800)
     --before <selector>       click this first, at normal pace (repeat the flag for several)
     --modes normal,still      run each target with animations on, in still mode, or both (default normal)
     --no-frames               no screenshots: only the trace and the report (fast; use it first on a whole page)
     --slow <N>                slow-motion factor (default 10 with frames, 2 without)
     --duration <ms>           page time to record after the action starts (default 1500)
     --lead <ms>               page time recorded before the action (default 100)
     --every <ms>              page time between samples and frames (default 16, about 60 a second)
     --clip <selector>         the phone to watch (default: the play button's own phone, or the target's .app / figure / [data-frame])
     --width 390 --height 844  viewport
     --out <dir>               where it all goes (default ./frames-<time>)
     --page-slow               slow the page with its own ?slow=N (kit pages) instead of slowing the browser
     --jobs <N>                phones watched at once (default 3 with --no-frames, 1 with frames)
   What it reports, per run, from a trace of every element in the phone (position, layout size, opacity):
     snaps (a jump in one frame, with no movement either side), pops (shown or hidden with no fade),
     resizes (layout size changes while shown), doubles (two copies of the same thing on top of each other),
     text over text, blank frames, still moving at the end, any movement in still mode,
     and where each thing enters from or leaves to (so a slide from an odd direction is named).
   With frames it also saves f0001_t+0016ms.png ..., sheet.png (all frames in a grid) and flags pixel jumps.
   Output: report.md (short, read this first), report.json, and one folder per run. */
"use strict";
const fs = require("fs"), path = require("path");
let chromium;
try { ({ chromium } = require("playwright")); } catch (e) { console.error("Playwright is not installed: npm i -D playwright && npx playwright install chromium"); process.exit(2); }
const argv = process.argv.slice(2), A = { action: "click", hold: 800, duration: 1500, lead: 100, every: 16, width: 390, height: 844, before: [], modes: "normal" };
const flags = new Set(["page-slow", "no-frames", "plays", "each", "no-sheet"]);
let target;
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith("--")) { const k = a.slice(2); if (flags.has(k)) A[k] = true; else if (k === "before") A.before.push(argv[++i]); else A[k] = argv[++i]; }
  else target = a;
}
if (A["no-sheet"]) A["no-frames"] = true;
A.slow = A.slow !== undefined ? +A.slow : A["no-frames"] ? 2 : 10;
for (const k of ["hold", "duration", "lead", "every", "width", "height"]) A[k] = +A[k];
if (!target || (!A.target && !A.plays && A.action !== "none")) { console.error("usage: watch-frames.js <page> (--plays | --target <selector> [--each]) [--modes normal,still] [--no-frames] [--out dir]"); process.exit(2); }
let url = /^(https?|file):/.test(target) ? target : "file://" + path.resolve(target);
const k = A.slow;
if (A["page-slow"]) url += (url.includes("?") ? "&" : "?") + "slow=" + k;
const out = path.resolve(A.out || "frames-" + new Date().toISOString().replace(/[:.]/g, "-"));
fs.mkdirSync(out, { recursive: true });

/* stretch timers and clocks by k (installed before the page's own scripts run) */
const shim = (k) => {
  const st = window.setTimeout.bind(window), si = window.setInterval.bind(window), raf = window.requestAnimationFrame.bind(window);
  const pn = performance.now.bind(performance), t0 = pn(), dn = Date.now.bind(Date), d0 = dn();
  window.setTimeout = (f, d, ...a) => st(f, (+d || 0) * k, ...a);
  window.setInterval = (f, d, ...a) => si(f, (+d || 0) * k, ...a);
  performance.now = () => t0 + (pn() - t0) / k;
  Date.now = () => d0 + (dn() - d0) / k;
  window.requestAnimationFrame = (cb) => raf((ts) => cb(t0 + (ts - t0) / k));
};

/* the trace: every element in the phone, every sample (page time), until stopped */
const tracer = ({ sel, every }) => {
  const root = document.querySelector(sel); if (!root) return false;
  const ids = new WeakMap(), meta = {}; let n = 0;
  const name = (e) => {
    let s = e.tagName.toLowerCase();
    if (e.id) s += "#" + e.id;
    else if (typeof e.className === "string" && e.className.trim()) s += "." + e.className.trim().split(/\s+/).slice(0, 2).join(".");
    else { const d = Array.from(e.attributes).find((a) => a.name.startsWith("data-")); if (d) s += "[" + d.name + "]"; }
    return s;
  };
  const T = { samples: [], meta, stop: false };
  const t0 = performance.now(); let last = -1e9;
  const sample = () => {
    const now = performance.now();
    if (now - last >= every * 0.9) {
      last = now;
      const R = root.getBoundingClientRect(), opc = new Map(), sfc = new Map(), row = [];
      // the nearest opaque surface under an element: text on different surfaces is layering, not a clash
      const surf = (e) => {
        if (!e || e === root) return 0;
        if (sfc.has(e)) return sfc.get(e);
        const bg = getComputedStyle(e).backgroundColor, m = /rgba?\(([^)]+)\)/.exec(bg), al = m ? (m[1].split(",")[3] === undefined ? 1 : +m[1].split(",")[3]) : 0;
        const v = al > 0.85 ? (ids.get(e) || 0) : surf(e.parentElement); sfc.set(e, v); return v;
      };
      const eff = (e) => {
        if (e === root || !e) return 1;
        if (opc.has(e)) return opc.get(e);
        const s = getComputedStyle(e);
        const v = s.display === "none" ? -1 : (s.visibility === "hidden" ? 0 : +s.opacity) * Math.max(0, eff(e.parentElement));
        opc.set(e, v); return v;
      };
      for (const e of root.querySelectorAll("*")) {
        if (e.closest("svg") && e.tagName.toLowerCase() !== "svg") continue;
        const op = eff(e); if (op < 0) continue;
        const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
        let id = ids.get(e);
        if (!id) {
          id = ++n; ids.set(e, id);
          const leaf = e.tagName.toLowerCase() === "svg" || !e.children.length;
          const txt = e.textContent.trim().replace(/\s+/g, " ");
          meta[id] = { parent: ids.get(e.parentElement) || 0, name: name(e) + (leaf && txt ? " \"" + txt.slice(0, 24) + "\"" : ""), sig: leaf ? (e.tagName.toLowerCase() === "svg" ? "svg:" + e.innerHTML.length + ":" + e.innerHTML.slice(0, 80) : txt ? "t:" + txt : "") : "", text: leaf && !!txt };
        }
        const lw = e.offsetWidth !== undefined ? e.offsetWidth : r.width, lh = e.offsetHeight !== undefined ? e.offsetHeight : r.height;
        row.push([id, Math.round(r.left - R.left), Math.round(r.top - R.top), Math.round(r.width), Math.round(r.height), lw, lh, Math.round(op * 100) / 100, meta[id].text ? surf(e) : 0]);
      }
      T.samples.push({ t: Math.round(now - t0), els: row });
    }
    if (!T.stop) requestAnimationFrame(sample);
  };
  window.__dlTrace = T; requestAnimationFrame(sample); return true;
};

/* ---------- reading the trace ---------- */
function analyse(tr, mode, rootW, rootH) {
  const S = tr.samples, M = tr.meta, found = { snaps: [], pops: [], resizes: [], doubles: [], overlaps: [], blanks: [], moves: [], stillMoves: [] };
  if (S.length < 2) return { found, notes: ["too few samples"] };
  const at = (i, id) => (S[i] ? S[i].map.get(id) : undefined);
  S.forEach((s) => { s.map = new Map(s.els.map((e) => [e[0], e])); });
  const ids = new Set(); S.forEach((s) => s.els.forEach((e) => ids.add(e[0])));
  const cx = (e) => e[1] + e[3] / 2, cy = (e) => e[2] + e[4] / 2;
  const area = (e) => e[3] * e[4];
  const big = Math.max(6, rootW * 0.015);
  const seen = (arr, key, text) => { if (!arr.some((x) => x.key === key)) arr.push({ key, text }); };
  // a re-render (old element out, an identical one in, same place, same moment) is not a pop
  const rerender = new Set();
  for (let i = 1; i < S.length; i++) {
    const out = [], inn = [];
    for (const e of S[i - 1].els) { const n = S[i].map.get(e[0]); if (e[7] > 0.5 && (!n || n[7] < 0.05)) out.push(e); }
    for (const e of S[i].els) { const o = S[i - 1].map.get(e[0]); if (e[7] > 0.5 && (!o || o[7] < 0.05)) inn.push(e); }
    const key = (e) => (M[e[0]] ? M[e[0]].name : "?") + "|" + Math.round(e[1] / 3) + "," + Math.round(e[2] / 3) + "," + Math.round(e[3] / 3) + "," + Math.round(e[4] / 3);
    const ins = new Map(); inn.forEach((e) => ins.set(key(e), e));
    for (const e of out) { const twin = ins.get(key(e)); if (twin && Math.abs(twin[7] - e[7]) < 0.2) { rerender.add(e[0] + "@" + i); rerender.add(twin[0] + "@" + i); } }
  }
  for (const id of ids) {
    const m = M[id] || { name: "?" };
    const ops = S.map((s, i) => { const e = at(i, id); return e ? e[7] : 0; });
    const d = S.map((s, i) => { const a = at(i - 1, id), b = i ? at(i, id) : null; return a && b && a[7] > 0.05 && b[7] > 0.05 ? Math.hypot(cx(b) - cx(a), cy(b) - cy(a)) : 0; });
    for (let i = 1; i < S.length; i++) {
      if (S[i].t < 0) continue; // before the press: left over from an earlier run
      const a = at(i - 1, id), b = at(i, id);
      const resized = a && b && (Math.abs(a[5] - b[5]) > 2 || Math.abs(a[6] - b[6]) > 2);
      const sz = Math.max(a ? area(a) : 0, b ? area(b) : 0);
      // a snap: one step far bigger than the steps either side
      if (!resized && d[i] > big && d[i] > 4 * Math.max(d[i - 1] || 0, d[i + 1] || 0, 0.5)) seen(found.snaps, id, m.name + " jumps " + Math.round(d[i]) + "px at t+" + S[i].t + "ms");
      // a pop: most of its opacity in one step, on something big enough to see
      if (sz > 100 && Math.abs(ops[i] - ops[i - 1]) > 0.5 && !rerender.has(id + "@" + i)) seen(found.pops, id, m.name + (ops[i] > ops[i - 1] ? " appears" : " disappears") + " with no fade at t+" + S[i].t + "ms");
      // a resize while shown (layout size; a scale does not count)
      if (resized && a[7] > 0.05 && b[7] > 0.05) seen(found.resizes, id, m.name + " resizes " + a[5] + "x" + a[6] + " to " + b[5] + "x" + b[6] + " at t+" + S[i].t + "ms");
      if (mode === "still" && d[i] > 1) seen(found.stillMoves, id, m.name + " moves in still mode at t+" + S[i].t + "ms");
    }
    // where it enters from and leaves to
    const first = ops.findIndex((o) => o > 0.05), full = ops.findIndex((o, i) => i >= first && o > 0.9);
    const wasHidden = ops[0] < 0.05;
    if (wasHidden && first > 0 && full >= first) {
      const a = at(first, id), b = at(Math.min(S.length - 1, full + 2), id) || at(full, id);
      if (a && b) { const dx = cx(b) - cx(a), dy = cy(b) - cy(a); if (Math.hypot(dx, dy) > 3) seen(found.moves, id, m.name + " enters from " + dir(-dx, -dy, "from") + " (" + Math.round(Math.hypot(dx, dy)) + "px)"); }
    }
    const lastVis = ops.length - 1 - ops.slice().reverse().findIndex((o) => o > 0.9);
    if (ops[0] > 0.9 && ops[ops.length - 1] < 0.05 && lastVis < ops.length - 1) {
      const gone = ops.findIndex((o, i) => i > lastVis && o < 0.05), a = at(lastVis, id), b = at(Math.max(lastVis, gone - 1), id);
      if (a && b) { const dx = cx(b) - cx(a), dy = cy(b) - cy(a); if (Math.hypot(dx, dy) > 3) seen(found.moves, id, m.name + " leaves " + dir(dx, dy, "to") + " (" + Math.round(Math.hypot(dx, dy)) + "px)"); }
    }
    if (!found.moves.some((x) => x.key === id) && ops[0] > 0.9 && ops[ops.length - 1] > 0.9) {
      const a = at(0, id), b = at(S.length - 1, id);
      if (a && b && Math.hypot(cx(b) - cx(a), cy(b) - cy(a)) > 6) seen(found.moves, id, m.name + " moves " + dir(cx(b) - cx(a), cy(b) - cy(a), "to") + " " + Math.round(Math.hypot(cx(b) - cx(a), cy(b) - cy(a))) + "px");
    }
  }
  // doubles and text over text, sample by sample
  const before = new Set(); // pairs already overlapping before the press are an earlier run's state, not this one's
  for (let i = 0; i < S.length; i++) {
    const pre = S[i].t < 0;
    const vis = S[i].els.filter((e) => M[e[0]] && M[e[0]].sig && e[7] > 0.25 && area(e) > 30);
    for (let x = 0; x < vis.length; x++) for (let y = x + 1; y < vis.length; y++) {
      const a = vis[x], b = vis[y], ma = M[a[0]], mb = M[b[0]];
      const ix = Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1])), iy = Math.max(0, Math.min(a[2] + a[4], b[2] + b[4]) - Math.max(a[2], b[2]));
      const inter = ix * iy; if (!inter) continue;
      const pk = a[0] + "-" + b[0];
      if (pre) { before.add(pk); continue; }
      if (before.has(pk)) continue;
      if (ma.sig === mb.sig && inter / Math.min(area(a), area(b)) > 0.3 && !(a[1] === b[1] && a[2] === b[2] && a[7] + b[7] < 1.05)) seen(found.doubles, a[0] + "-" + b[0], "two of " + ma.name + " on top of each other at t+" + S[i].t + "ms");
      else if (ma.text && mb.text && ma.sig !== mb.sig && a[8] === b[8] && a[7] > 0.75 && b[7] > 0.75 && inter / Math.min(area(a), area(b)) > 0.3) seen(found.overlaps, a[0] + "-" + b[0], ma.name + " over " + mb.name + " at t+" + S[i].t + "ms");
    }
    if (!pre && S[i].els.length && !S[i].els.some((e) => e[7] > 0.05 && area(e) > rootW * rootH * 0.002)) seen(found.blanks, "b" + Math.floor(i / 10), "nothing shown at t+" + S[i].t + "ms");
  }
  const notes = [];
  const tail = S.slice(-3), changing = tail.length === 3 && tail.slice(1).some((s, j) => s.els.some((e) => { const p = tail[j].map.get(e[0]); return p && (Math.abs(p[1] - e[1]) > 0.5 || Math.abs(p[2] - e[2]) > 0.5 || Math.abs(p[7] - e[7]) > 0.01); }));
  if (changing) notes.push("still changing at the end: record longer (--duration)");
  const any = S.slice(1).some((s, i) => s.els.length !== S[i].els.length || s.els.some((e) => { const p = S[i].map.get(e[0]); return !p || p[1] !== e[1] || p[2] !== e[2] || p[3] !== e[3] || p[4] !== e[4] || p[7] !== e[7]; }));
  if (!any) notes.push("nothing changed (wrong target, or the action did nothing)");
  S.forEach((s) => delete s.map);
  collapse(found, M);
  return { found, notes };
}
function dir(dx, dy, w) {
  const v = Math.abs(dy) >= Math.abs(dx);
  if (w === "from") return v ? (dy > 0 ? "below" : "above") : (dx > 0 ? "the right" : "the left");
  return v ? (dy > 0 ? "down" : "up") : (dx > 0 ? "right" : "left");
}
/* one line per thing: a part that only follows its parent (same kind of finding) is left out */
function collapse(found, M) {
  for (const k of Object.keys(found)) {
    const keys = new Set(found[k].map((x) => x.key));
    found[k] = found[k].filter((x) => { if (typeof x.key !== "number") return true; for (let p = M[x.key] && M[x.key].parent; p; p = M[p] && M[p].parent) if (keys.has(p)) return false; return true; });
  }
}

/* ---------- pixels, when frames are kept: the sheet and pixel jumps ---------- */
async function sheet(ctx, dir, frames) {
  const s = await ctx.newPage();
  const data = frames.map((f) => ({ ...f, src: "data:image/png;base64," + fs.readFileSync(path.join(dir, f.name)).toString("base64") }));
  await s.setContent("<!doctype html><body style=\"margin:0;background:#111;color:#ddd;font:11px system-ui\"><div id=g style=\"display:grid;grid-template-columns:repeat(10,120px);gap:6px;padding:6px\"></div></body>");
  const stats = await s.evaluate(async ({ data, every }) => {
    const g = document.getElementById("g"), W = 96, res = []; let prev = null;
    for (const f of data) {
      const img = new Image(); img.src = f.src; await img.decode();
      const H = Math.max(1, Math.round(W * img.height / img.width));
      const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"); x.drawImage(img, 0, 0, W, H);
      const px = x.getImageData(0, 0, W, H).data, cnt = px.length / 4, lum = new Float32Array(cnt);
      let sum = 0, sq = 0, diff = 0;
      for (let i = 0; i < px.length; i += 4) { const l = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; lum[i / 4] = l; sum += l; sq += l * l; if (prev && Math.abs(l - prev[i / 4]) > 16) diff++; }
      const mean = sum / cnt, sd = Math.sqrt(Math.max(0, sq / cnt - mean * mean));
      const steps = res.length ? Math.max(1, Math.round((f.t - res[res.length - 1].t) / every)) : 1;
      const d = prev ? diff / cnt * 100 / steps : 0; prev = lum;
      res.push({ name: f.name, t: f.t, change: +d.toFixed(2), sd: +sd.toFixed(1) });
      const cell = document.createElement("div"); cell.innerHTML = "<img src=\"" + f.src + "\" style=\"width:120px;display:block\"><div>" + f.t + "ms &middot; " + d.toFixed(1) + "% changed</div>"; g.appendChild(cell);
    }
    return res;
  }, { data, every: A.every });
  await s.screenshot({ path: path.join(dir, "sheet.png"), fullPage: true });
  await s.close();
  const ch = stats.slice(1).map((x) => x.change).filter((x) => x > 0.05).sort((a, b) => a - b);
  const med = ch.length ? ch[Math.floor(ch.length / 2)] : 0;
  const jumps = stats.filter((x, i) => i > 0 && x.change > (ch.length < 3 ? 0.5 : Math.max(3 * med, 0.5)) && stats[i - 1].change < x.change / 3 && (!stats[i + 1] || stats[i + 1].change < x.change / 3)).map((x) => x.name + " (" + x.change + "%)");
  return { jumps, blanks: stats.filter((x) => x.sd < 2).map((x) => x.name) };
}

(async () => {
  const b = await chromium.launch();
  const mkCtx = async () => { const c = await b.newContext({ viewport: { width: A.width, height: A.height }, deviceScaleFactor: 1 }); if (!A["page-slow"]) await c.addInitScript(shim, k); return c; };
  const load = async (ctx, mode) => {
    const p = await ctx.newPage(); const errs = [];
    p.on("pageerror", (e) => errs.push(String(e.message || e)));
    await p.goto(url);
    await p.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await p.reload();
    await p.evaluate(() => document.fonts && document.fonts.ready);
    await p.waitForTimeout(300);
    if (mode === "still") { const t = p.locator("#t-still"); if (await t.count() && (await t.getAttribute("aria-checked")) !== "true") { await t.click(); await p.waitForTimeout(100); } }
    for (const s of A.before) { const l = p.locator(s).first(); await l.scrollIntoViewIfNeeded(); await l.click(); await p.waitForTimeout(150); }
    return { p, errs };
  };

  // the runs: one per target and mode
  const ctx0 = await mkCtx();
  const first = await load(ctx0, "normal");
  let runs = [];
  if (A.plays) {
    runs = await first.p.evaluate((q) => Array.from(document.querySelectorAll("[data-play][data-f]")).map((e, i) => ({ i, f: e.getAttribute("data-f"), a: e.getAttribute("data-play") })).filter((r) => !q || r.f.startsWith(q)), A.q || "");
    runs = runs.map((r) => ({ name: r.f + "-" + r.a, sel: "[data-play]", nth: r.i, clip: "#f-" + r.f, group: r.f }));
  } else if (A.target) {
    const n = A.each ? await first.p.locator(A.target).count() : 1;
    for (let i = 0; i < n; i++) runs.push({ name: n > 1 ? "t" + (i + 1) : "run", sel: A.target, nth: i, clip: A.clip, group: "t" + i });
  } else runs.push({ name: "run", sel: null, nth: 0, clip: A.clip, group: "run" });
  await first.p.close(); await ctx0.close();
  const modes = A.modes.split(",").map((x) => x.trim()).filter(Boolean);

  // groups (the play buttons of one phone, in one mode) share a page, in order: Open, then Close;
  // groups run in parallel when there are no screenshots (timing is read in page time, so it holds)
  const groups = [];
  for (const mode of modes) for (const r0 of runs) { const last = groups[groups.length - 1]; if (last && last.mode === mode && last.key === r0.group) last.items.push(r0); else groups.push({ mode, key: r0.group, items: [r0] }); }
  const jobs = Math.max(1, Math.min(groups.length, +(A.jobs || (A["no-frames"] ? 3 : 1))));
  const resultsBy = new Map(); let next = 0;
  const worker = async () => {
    const ctx = await mkCtx();
    while (next < groups.length) {
      const gi = next++, G = groups[gi], mode = G.mode; let open = null; const got = [];
      for (const r0 of G.items) {
        const r = { ...r0, mode, name: r0.name + (modes.length > 1 || mode !== "normal" ? "-" + mode : "") };
        if (!open) open = await load(ctx, mode);
        const { p, errs } = open;
        const dir = path.join(out, r.name.replace(/[^\w.-]/g, "_"));
        fs.mkdirSync(dir, { recursive: true });
        const tgt = r.sel ? p.locator(r.sel).nth(r.nth) : null;
        if (tgt) await tgt.scrollIntoViewIfNeeded();
        let clipLoc = r.clip ? p.locator(r.clip).first() : tgt ? tgt.locator("xpath=ancestor-or-self::*[contains(concat(' ',normalize-space(@class),' '),' app ') or self::figure or @data-frame][1]") : null;
        if (!r.clip && tgt) { const f = await tgt.getAttribute("data-f"); if (f && (await p.locator("#f-" + f).count())) clipLoc = p.locator("#f-" + f).first(); }
        if (clipLoc && !(await clipLoc.count())) clipLoc = null;
        let clip = null, rootSel = null;
        if (clipLoc) {
          // the phone to the middle of the screen, clear of sticky bars; its option card into view first (swiped options)
          await clipLoc.evaluate((el) => { const card = el.closest(".opt"); if (card) card.scrollIntoView({ block: "nearest", inline: "start" }); el.scrollIntoView({ block: "center" }); });
          await p.waitForTimeout(250);
          rootSel = await clipLoc.evaluate((el) => { if (!el.id) el.id = "dl-watch-root"; return "#" + el.id; });
          const bx = await clipLoc.boundingBox();
          clip = { x: Math.max(0, bx.x), y: Math.max(0, bx.y), width: Math.min(bx.width, A.width - Math.max(0, bx.x)), height: Math.min(bx.height, A.height - Math.max(0, bx.y)) };
        }
        let cx = 0, cy = 0;
        // a press goes where a finger would; if something else sits on the target there (a sticky bar), a button outside
        // the phone is clicked directly instead, and a control inside the phone is reported as covered
        let direct = false;
        if (tgt) {
          const tb = await tgt.boundingBox(); cx = tb.x + tb.width / 2; cy = tb.y + tb.height / 2;
          const covered = await tgt.evaluate((el, [x, y]) => { const top = document.elementFromPoint(x, y); return !top || (top !== el && !el.contains(top)); }, [cx, cy]);
          if (covered) { const outside = await tgt.evaluate((el) => !el.closest(".app, [data-frame]")); if (outside && A.action === "click") direct = true; else errs.push("the target is covered at its centre (a sticky bar?): the press may miss"); }
        }
        if (!A["page-slow"]) { const cdp = await ctx.newCDPSession(p); await cdp.send("Animation.enable"); await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 / k }); }
        const traced = rootSel ? await p.evaluate(tracer, { sel: rootSel, every: A.every }) : false;

        const frames = [], t0 = Date.now(), total = (A.lead + A.duration) * k;
        const act = (async () => {
          await new Promise((res) => setTimeout(res, A.lead * k));
          if (!tgt) return;
          if (direct) await tgt.evaluate((el) => el.click());
          else if (A.action === "click") { await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.up(); }
          else if (A.action === "hold") { await p.mouse.move(cx, cy); await p.mouse.down(); await new Promise((res) => setTimeout(res, A.hold * k)); await p.mouse.up(); }
        })();
        if (!A["no-frames"]) {
          let n = 0;
          while (Date.now() - t0 < total) {
            const due = t0 + n * A.every * k, wait = due - Date.now(); if (wait > 0) await new Promise((res) => setTimeout(res, wait));
            const tm = Date.now();
            const buf = await p.screenshot({ clip: clip || undefined, animations: "allow", caret: "initial" });
            const t = Math.round((tm - t0) / k - A.lead);
            const name = "f" + String(n + 1).padStart(4, "0") + "_t" + (t < 0 ? "-" : "+") + String(Math.abs(t)).padStart(4, "0") + "ms.png";
            fs.writeFileSync(path.join(dir, name), buf); frames.push({ name, t }); n++;
            while (t0 + n * A.every * k < Date.now() - A.every * k) n++;
          }
        } else await new Promise((res) => setTimeout(res, total));
        await act;
        const tr = traced ? await p.evaluate(() => { const T = window.__dlTrace; T.stop = true; return { samples: T.samples, meta: T.meta }; }) : null;
        const res = { name: r.name, mode, frames: frames.length, errors: errs.slice(0, 3) };
        if (tr) { tr.samples.forEach((s) => { s.t = Math.round(s.t - A.lead); }); Object.assign(res, analyse(tr, mode, clip ? clip.width : A.width, clip ? clip.height : A.height)); res.samples = tr.samples.length; }
        else res.notes = ["no phone found to trace (give --clip)"];
        if (frames.length) Object.assign(res, { pixels: await sheet(ctx, dir, frames) });

        got.push(res);
        errs.length = 0;
        await p.waitForTimeout(300);
      }
      if (open) await open.p.close();
      resultsBy.set(gi, got);
    }
    await ctx.close();
  };
  await Promise.all(Array.from({ length: jobs }, worker));
  await b.close();
  const results = [];
  for (let i = 0; i < groups.length; i++) results.push(...(resultsBy.get(i) || []));

  // the report: issues first, then where things move
  const KINDS = [["snaps", "Snaps"], ["pops", "No fade"], ["resizes", "Resizes"], ["doubles", "Doubles"], ["overlaps", "Text over text"], ["blanks", "Blank"], ["stillMoves", "Moves in still mode"]];
  const lines = ["# Watch report", "", "Page: " + url.replace(/^file:\/\//, ""), "Runs: " + results.length + " at " + k + "x slow, " + A.width + " wide" + (A["no-frames"] ? ", trace only" : ", frames in each run's folder"), ""];
  let flagged = 0;
  for (const r of results) {
    const issues = [];
    if (r.found) for (const [key, label] of KINDS) if (r.found[key].length) issues.push(label + ": " + r.found[key].slice(0, 4).map((x) => x.text).join("; ") + (r.found[key].length > 4 ? "; and " + (r.found[key].length - 4) + " more" : ""));
    if (r.pixels && r.pixels.jumps.length) issues.push("Pixel jumps (look at): " + r.pixels.jumps.slice(0, 4).join(", "));
    if (r.errors.length) issues.push("Page errors: " + r.errors.join(" | "));
    if (issues.length) flagged++;
    lines.push("## " + r.name + (issues.length ? "  (look)" : "  ok"));
    for (const i of issues) lines.push("- " + i);
    if (r.found && r.found.moves.length) lines.push("- Moves: " + r.found.moves.slice(0, 6).map((x) => x.text).join("; "));
    for (const n of r.notes || []) lines.push("- Note: " + n);
    lines.push("");
  }
  lines.splice(4, 0, flagged ? flagged + " of " + results.length + " runs to look at." : "Nothing flagged. Still read the Moves lines against each option's description.", "");
  fs.writeFileSync(path.join(out, "report.md"), lines.join("\n"));
  fs.writeFileSync(path.join(out, "report.json"), JSON.stringify({ page: url, slow: k, width: A.width, results: results.map((r) => ({ ...r, found: r.found && Object.fromEntries(Object.entries(r.found).map(([a, v]) => [a, v.map((x) => x.text)])) })) }, null, 1));
  console.log(lines.join("\n"));
  console.log("(report.md and report.json in " + out + ")");
})().catch((e) => { console.error(e); process.exit(2); });
