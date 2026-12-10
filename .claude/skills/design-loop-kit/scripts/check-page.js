#!/usr/bin/env node
/* check-page.js: check one pick page before it is published (screen-reader-only text is skipped).
   node check-page.js <page.html | url> [options]
     --widths 320,390,1280   viewport widths (height: 640 under 360, 844 up to 900, else 850)
     --pick <selector>       what to pick (default: the first of .pick input, input[type=radio], [data-pick])
     --copy <selector>       the copy button (default #copy)
     --summary <selector>    the picks text (default #ptxt, #sum, .pbar .txt, .picks .txt)
     --notes <selector>      where the copy line lands if the clipboard is refused (default #notes)
     --boxes <selector>      cards and phones nothing may spill out of (default .opt, .app)
     --ignore <selector>     parts allowed past their box (decorative strips); also [data-dl-ignore]
     --frames <selector>     phone frames that must be visible (default .app)
     --shots <dir>           save a screenshot per width (top of the page, then after the pick)
     --no-em-dash            fail on an em dash in the visible text
     --keep-storage          keep localStorage (default: cleared, so the page starts fresh)
     --no-mock-db            skip the stand-in for the hub's db (by default the page gets one, and a pick must be saved to it)
     --budget <KB>           warn above this page size (default 120)
   Also: every question must mark exactly one option Recommended (a [data-rec] tag in its card), every phone must show something, each option tab on a phone must bring its option into view,
   the still-mode switch must not throw, and page controls smaller than 44px are listed as warnings.
   Exit code 1 when a check fails. Warnings do not fail. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
let chromium;
try { ({ chromium } = require("playwright")); } catch (e) {
  console.error("Playwright is not installed: npm i -D playwright && npx playwright install chromium (or set NODE_PATH to a folder that has it)");
  process.exit(2);
}
const argv = process.argv.slice(2), A = { widths: "320,390,1280", copy: "#copy", notes: "#notes", boxes: ".opt, .app", frames: ".app" };
const flags = new Set(["no-em-dash", "keep-storage", "no-mock-db"]);
let target;
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith("--")) { const k = a.slice(2); if (flags.has(k)) A[k] = true; else A[k] = argv[++i]; }
  else target = a;
}
if (!target) { console.error("usage: check-page.js <page.html | url> [--widths 320,390,1280] [--pick sel] [--copy sel] [--summary sel] [--shots dir]"); process.exit(2); }
const isUrl = /^(https?|file):/.test(target);
const url = isUrl ? target : "file://" + path.resolve(target);
const fails = [], warns = [];
let sizeKb = 0;

/* static checks on the file: closing script tags inside a script, scripts that do not parse */
if (!isUrl) {
  const html = fs.readFileSync(path.resolve(target), "utf8");
  sizeKb = Buffer.byteLength(html) / 1024;
  if (sizeKb > +(A.budget || 120)) warns.push("page is " + sizeKb.toFixed(1) + " KB, over the " + (A.budget || 120) + " KB budget");
  const opens = (html.match(/<script\b/gi) || []).length, closes = (html.match(/<\/script>/gi) || []).length;
  if (opens !== closes) fails.push("static: " + opens + " script tags open but " + closes + " close (a literal closing script tag inside a script?)");
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi; let m, n = 0;
  while ((m = re.exec(html))) {
    n++; if (/\bsrc=/.test(m[1]) || /type=["'](?!text\/javascript|module)/.test(m[1]) || !m[2].trim()) continue;
    try { new vm.Script(m[2], { filename: "script-" + n }); } catch (e) { fails.push("static: script " + n + " does not parse: " + e.message); }
  }
}

(async () => {
  const b = await chromium.launch();
  const out = [];
  for (const W of A.widths.split(",").map(Number)) {
    const H = W > 900 ? 850 : W < 360 ? 640 : 844;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    await ctx.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
    /* a stand-in for the artifact runtime's db, so the "saved for Claude" path runs here too */
    if (!A["no-mock-db"]) await ctx.addInitScript(() => {
      const store = {}; window.__dlDb = store;
      const doc = (p) => ({ get: async () => ({ exists: p in store, data: () => store[p] }), set: async (d) => { store[p] = JSON.parse(JSON.stringify(d)); } });
      window.claude = { use: (n) => Promise.resolve(n === "db" ? Object.freeze({ doc }) : null) };
    });
    const p = await ctx.newPage();
    const errs = [];
    p.on("pageerror", (e) => errs.push(String(e.message || e)));
    p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
    await p.goto(url);
    if (!A["keep-storage"]) { await p.evaluate(() => { try { localStorage.clear(); } catch (e) {} }); await p.reload(); }
    await p.evaluate(() => document.fonts && document.fonts.ready);
    await p.waitForTimeout(500);
    const r = { W };
    if (A.shots) { fs.mkdirSync(A.shots, { recursive: true }); await p.screenshot({ path: path.join(A.shots, "top-" + W + ".png") }); }

    const layout = await p.evaluate(({ boxes, ignore, frames, noDash }) => {
      const res = { sideways: document.documentElement.scrollWidth - window.innerWidth, outside: [], spill: [], cut: [], scrollers: [], frames: [0, 0], dashes: 0 };
      const name = (e) => (e.id ? "#" + e.id : e.tagName.toLowerCase() + (typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/).slice(0, 2).join(".") : ""));
      const where = (e) => { const box = e.closest("[id]"); return name(e) + (box && box !== e ? " in #" + box.id : ""); };
      const hidden = (e) => { for (let x = e; x && x !== document.body; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === "none" || s.visibility === "hidden" || +s.opacity < 0.02 || (s.clip && s.clip !== "auto") || /inset\(50%|circle\(0/.test(s.clipPath) || x.hasAttribute("data-off") || x.hasAttribute("data-dl-ignore") || (ignore && x.matches(ignore))) return true; } return false; };
      const clips = (s) => s.overflowX !== "visible" || s.overflowY !== "visible";
      const scrolls = (s) => /auto|scroll/.test(s.overflowX + s.overflowY);
      const all = Array.from(document.body.querySelectorAll("*")).filter((e) => !(e.closest("svg") && e.tagName.toLowerCase() !== "svg"));
      for (const e of all) {
        const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
        const s = getComputedStyle(e);
        // past the page's edge with nothing clipping or scrolling it
        if ((r.right > window.innerWidth + 1 || r.left < -1) && s.position !== "fixed") {
          let c = e.parentElement, ok = false; for (; c && c !== document.body; c = c.parentElement) if (clips(getComputedStyle(c))) { ok = true; break; }
          if (!ok && !hidden(e)) res.outside.push(where(e));
        }
        // scroll areas inside the page
        if (e.tagName !== "TEXTAREA" && /auto|scroll/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1) res.scrollers.push(where(e));
        // text cut off without an ellipsis
        if (e.children.length === 0 && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1 && s.overflowX !== "visible" && s.textOverflow !== "ellipsis" && !scrolls(s) && !hidden(e)) res.cut.push(where(e) + ": " + e.textContent.trim().slice(0, 30));
      }
      // nothing spills out of a card or a phone, or out of a clipping part inside one
      for (const box of document.querySelectorAll(boxes)) {
        if (hidden(box)) continue;
        for (const e of box.querySelectorAll("*")) {
          if (e.closest("svg") && e.tagName.toLowerCase() !== "svg") continue;
          const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
          let c = e.parentElement; for (; c && c !== box; c = c.parentElement) if (clips(getComputedStyle(c))) break;
          if (c && c !== box && scrolls(getComputedStyle(c))) continue;
          const C = (c || box).getBoundingClientRect();
          if (r.left < C.left - 1 || r.right > C.right + 1 || r.top < C.top - 1 || r.bottom > C.bottom + 1) { if (!hidden(e)) res.spill.push(where(e) + (c && c !== box ? " past " + name(c) : " past " + name(box))); }
        }
      }
      const fr = document.querySelectorAll(frames); res.frames = [Array.from(fr).filter((f) => { const r = f.getBoundingClientRect(); return r.width > 40 && r.height > 40; }).length, fr.length];
      // a phone with nothing drawn in it (a screen that never built)
      res.empty = Array.from(fr).filter((f) => !Array.from(f.querySelectorAll("*")).some((e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && !(e.classList.contains("ui")); })).map((f) => "#" + f.id);
      // page controls under 44px (inside the phones the product's own sizes apply)
      res.small = Array.from(document.querySelectorAll("button, a[href], input, select, textarea, [role=switch], label")).filter((e) => !e.closest(".app, [data-frame]") && !(e.tagName === "INPUT" && e.closest("label"))).filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.height < 43.5 || r.width < 43.5) && !hidden(e) && getComputedStyle(e).display !== "inline"; }).map((e) => where(e) + " " + Math.round(e.getBoundingClientRect().width) + "x" + Math.round(e.getBoundingClientRect().height));
      res.small = Array.from(new Set(res.small));
      if (noDash) res.dashes = (document.body.innerText.match(/\u2014/g) || []).length;
      for (const k of ["outside", "spill", "cut", "scrollers"]) res[k] = Array.from(new Set(res[k]));
      return res;
    }, { boxes: A.boxes, ignore: A.ignore || "", frames: A.frames, noDash: !!A["no-em-dash"] });
    Object.assign(r, layout);
    // each question (a section.q with option cards; "Built like this" has none to pick) recommends exactly one option
    r.recs = await p.evaluate(() => Array.from(document.querySelectorAll("section.q")).filter((s) => s.id !== "built" && s.querySelector(".opt")).map((s, i) => {
      const n = s.querySelectorAll(".opt [data-rec]").length;
      return n === 1 ? "" : (s.id ? "#" + s.id : "question " + (i + 1)) + " has " + (n ? n : "none");
    }).filter(Boolean));

    // a pick, pressed by its own locator after scrolling it into view; nothing fixed may sit over it
    const sumSel = A.summary || "#ptxt, #sum, .pbar .txt, .picks .txt";
    const sumText = async () => (await p.locator(sumSel).count()) ? (await p.locator(sumSel).first().innerText()).trim() : null;
    const before = await sumText();
    const pickSel = A.pick || ".pick input, input[type=radio], [data-pick]";
    const pick = p.locator(pickSel).first();
    if (await pick.count()) {
      // to the middle of the screen: scrolling only "into view" can leave it under a fixed bar
      await pick.evaluate((el) => (el.closest("label") || el).scrollIntoView({ block: "center" }));
      await p.waitForTimeout(150);
      const cover = await pick.evaluate((el) => {
        const t = el.closest("label") || el, r = t.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        const top = document.elementFromPoint(x, y); if (!top || t.contains(top) || top.contains(t) || el.contains(top)) return "";
        return (top.id ? "#" + top.id : top.tagName.toLowerCase() + "." + String(top.className).split(" ")[0]) + (top.closest(".pbar,.picks,[style*=fixed]") ? " (fixed bar)" : "");
      });
      if (cover) r.pick = "covered by " + cover;
      else { try { await pick.click({ timeout: 3000 }); await p.waitForTimeout(250); const after = await sumText(); r.pick = "ok" + (before !== null ? (after !== before ? ", picks text changed" : ", picks text did NOT change") : ""); r.summary = after; } catch (e) { r.pick = "click failed: " + e.message.split("\n")[0]; } }
    } else r.pick = "none found (" + pickSel + ")";

    const copy = p.locator(A.copy).first();
    if (await copy.count()) {
      await copy.scrollIntoViewIfNeeded().catch(() => {});
      try {
        await copy.click({ timeout: 3000 }); await p.waitForTimeout(300);
        let line = await p.evaluate(() => navigator.clipboard.readText().catch(() => "")).catch(() => "");
        if (!line && (await p.locator(A.notes).count())) { const v = await p.locator(A.notes).first().inputValue().catch(() => ""); if (v) line = v + " (from the notes box)"; }
        r.copy = line ? "ok: " + line.replace(/\s+/g, " ").slice(0, 140) : "nothing copied";
      } catch (e) { r.copy = "click failed: " + e.message.split("\n")[0]; }
    } else r.copy = "no copy button (" + A.copy + ")";
    // tabs over swiped options: each tab brings its option into view
    r.tabs = await p.evaluate(async () => {
      const bad = [];
      for (const t of Array.from(document.querySelectorAll(".otabs .ot"))) {
        if (!t.offsetParent) continue;
        t.click(); await new Promise((res) => setTimeout(res, 700));
        const card = document.getElementById(t.getAttribute("aria-controls")), box = card && card.parentElement;
        if (!card || !box) { bad.push(t.textContent.trim() + ": no option"); continue; }
        const c = card.getBoundingClientRect(), b = box.getBoundingClientRect();
        const others = Array.from(box.children).filter((x) => x !== card && x.classList.contains("opt")).filter((x) => { const o = x.getBoundingClientRect(); return o.right > b.left + 2 && o.left < b.right - 2; });
        if (Math.abs(c.left - b.left) > 4 || t.getAttribute("aria-current") !== "true") bad.push(t.textContent.trim() + ": option not in view");
        else if (others.length) bad.push(t.textContent.trim() + ": other options show beside it (not one at a time)");
      }
      const first = document.querySelector(".otabs .ot"); if (first && first.offsetParent) first.click();
      return bad;
    });
    // the still-mode switch (and back) must not throw; then the db stand-in must hold the pick
    const still = p.locator("#t-still");
    if (await still.count()) { await still.scrollIntoViewIfNeeded().catch(() => {}); await still.click().catch(() => {}); await p.waitForTimeout(200); await still.click().catch(() => {}); }
    if (!A["no-mock-db"] && /^ok/.test(r.pick || "")) {
      await p.waitForTimeout(1100);
      r.db = await p.evaluate(() => { const s = window.__dlDb || {}; const k = Object.keys(s); if (!k.length) return "nothing saved"; const d = s[k[0]]; return d && d.picks && Object.keys(d.picks).length ? "ok: " + k[0] + " " + JSON.stringify(d.picks) : "saved without the pick"; });
      r.saveLine = await p.evaluate(() => { const e = document.getElementById("psave"); return e && !e.hidden ? e.textContent : ""; });
      if (r.db === "nothing saved" && !(await p.locator("#psave").count())) r.db = "ok: page has no db saving";
    }
    r.sidewaysAfter = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (A.shots) await p.screenshot({ path: path.join(A.shots, "picked-" + W + ".png") });
    r.errors = errs;
    out.push(r);
    await ctx.close();
  }
  await b.close();

  for (const r of out) {
    const bad = (k, v) => fails.push(r.W + ": " + k + " " + v);
    if (r.sideways > 0 || r.sidewaysAfter > 0) bad("sideways scroll", Math.max(r.sideways, r.sidewaysAfter) + "px");
    if (r.outside.length) bad("past the page edge", r.outside.slice(0, 6).join(", "));
    if (r.spill.length) bad("spills out of its box", r.spill.length + ": " + r.spill.slice(0, 6).join(", "));
    if (r.cut.length) bad("text cut off", r.cut.slice(0, 4).join(" | "));
    if (r.frames[1] && r.frames[0] < r.frames[1]) bad("phones not visible", (r.frames[1] - r.frames[0]) + " of " + r.frames[1]);
    if (r.empty && r.empty.length) bad("phones with nothing in them", r.empty.length + ": " + r.empty.slice(0, 6).join(", "));
    if (r.tabs && r.tabs.length) bad("option tabs", r.tabs.slice(0, 4).join(" | "));
    if (r.W === out[0].W && r.recs && r.recs.length) bad("recommended options (exactly one per question)", r.recs.slice(0, 6).join(", "));
    if (r.db && !/^ok/.test(r.db)) bad("picks not saved to the db stand-in", r.db);
    if (r.small && r.small.length) warns.push(r.W + ": page controls under 44px: " + r.small.slice(0, 5).join(", "));
    if (r.errors.length) bad("console errors", r.errors.length + ": " + r.errors.slice(0, 3).join(" | "));
    if (!/^ok/.test(r.pick) || /did NOT/.test(r.pick)) bad("pick", r.pick);
    if (!/^ok/.test(r.copy)) bad("copy", r.copy);
    if (r.dashes) bad("em dashes in the text", r.dashes);
    if (r.scrollers.length) warns.push(r.W + ": scroll areas inside the page (fine only if the content cannot fit): " + r.scrollers.slice(0, 5).join(", "));
    if (r.W === out[0].W && sizeKb) console.log("page " + sizeKb.toFixed(1) + " KB" + (sizeKb > +(A.budget || 120) ? "  (over the " + (A.budget || 120) + " KB budget)" : ""));
    console.log(String(r.W).padStart(5) + "  sideways " + Math.max(r.sideways, r.sidewaysAfter) + "  spill " + r.spill.length + "  cut " + r.cut.length + "  phones " + r.frames[0] + "/" + r.frames[1] + "  errors " + r.errors.length + "  pick " + r.pick + "  copy " + (r.copy.startsWith("ok") ? "ok" : r.copy));
  }
  const last = out.find((r) => r.copy.startsWith("ok"));
  const dbr = out.find((r) => r.db);
  if (dbr) console.log("db: " + dbr.db.slice(0, 120) + (dbr.saveLine ? "  (bar says: " + dbr.saveLine + ")" : ""));
  if (last) console.log("copy line: " + last.copy.slice(4));
  for (const w of warns) console.log("warn  " + w);
  for (const f of fails) console.log("FAIL  " + f);
  console.log(fails.length ? "FAILED: " + fails.length + " problem(s)" : "passed");
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
