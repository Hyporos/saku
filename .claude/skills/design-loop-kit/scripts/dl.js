#!/usr/bin/env node
/* dl: the design loop's one command.
   dl new <round-dir> [--kind motion|static|names] [--from <earlier-round-dir>] [--title "Two to four words"]
       a round folder from a template (or an earlier round), with the project's settings filled in
   dl build <round-dir> [out.html]          the page (kit/build.js)
   dl check <page.html> [check-page options] widths, overflow, picks, copy, saving (scripts/check-page.js)
   dl watch <page.html> [watch options]      motion glitches in words (scripts/watch-frames.js; default --plays --no-frames)
   dl review <dir-or-pages...> [--out dir]   check and watch every page, one short review.md for the first read
   dl slim <page.html> [out.html]            shrink a hand-built page (scripts/slim.js)
   dl selftest                               build the templates and the glitch fixture, run every check on them
   The project's settings: .claude/design-loop.json, found from the working folder upward (or --config <file>). */
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.resolve(__dirname, "..");
const [cmd, ...rest] = process.argv.slice(2);
const node = (script, args, opt) => cp.spawnSync(process.execPath, [script, ...args], Object.assign({ stdio: "inherit" }, opt || {})).status;

function findConfig(argv) {
  const i = argv.indexOf("--config");
  if (i >= 0) { const f = path.resolve(argv[i + 1]); argv.splice(i, 2); return { file: f, root: path.dirname(path.dirname(f)) }; }
  for (let d = process.cwd(); ; d = path.dirname(d)) {
    const f = path.join(d, ".claude", "design-loop.json");
    if (fs.existsSync(f)) return { file: f, root: d };
    if (path.dirname(d) === d) return null;
  }
}
function flag(argv, name, def) { const i = argv.indexOf(name); if (i < 0) return def; const v = argv[i + 1]; argv.splice(i, 2); return v; }
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "round";

function copyDir(from, to, depth) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (!depth && e.isFile() && /\.html$/.test(e.name)) continue; // an earlier round's built page (snippets live in options/)
    if (e.isDirectory() && /^(shots|frames|w-|review)/.test(e.name)) continue; // check output
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b, (depth || 0) + 1); else fs.copyFileSync(a, b);
  }
}

function cmdNew(argv) {
  const C = findConfig(argv);
  const kind = flag(argv, "--kind", "motion"), from = flag(argv, "--from"), title = flag(argv, "--title");
  const dir = argv[0];
  if (!dir) { console.error("usage: dl new <round-dir> [--kind motion|static|names] [--from <earlier-round-dir>] [--title \"...\"]"); process.exit(2); }
  const out = path.resolve(dir);
  if (fs.existsSync(path.join(out, "page.json"))) { console.error(out + " already has a page.json"); process.exit(1); }
  const src = from ? path.resolve(from) : path.join(ROOT, "kit", "templates", kind);
  if (!fs.existsSync(path.join(src, "page.json"))) { console.error("no round to start from at " + src + " (kinds: motion, static, names)"); process.exit(1); }
  copyDir(src, out);
  const cfg = C ? JSON.parse(fs.readFileSync(C.file, "utf8")) : {};
  const pg = cfg.page || {}, P = JSON.parse(fs.readFileSync(path.join(out, "page.json"), "utf8"));
  if (title) { P.title = title; delete P.h1; }
  const name = slug(P.title);
  P.key = "dl-" + slug(cfg.project || "page") + "-" + name; P.file = name + ".html"; P.picked = {};
  if (!from) P.eyebrow = P.eyebrow ? P.eyebrow.replace(/ · example round$/, "") : "";
  const set = (k, v) => { if (v !== undefined) P[k] = v; };
  set("font", pg.font); set("stillName", pg.stillName); set("stillHint", pg.stillHint); set("stillFade", pg.stillFadeMs); set("slowFactor", pg.slowFactor);
  set("iconStroke", pg.icons && pg.icons.stroke); if (pg.buzzes) P.buzzes = pg.buzzes;
  if (pg.phoneLayout) P.phone = pg.phoneLayout;
  const notes = [];
  if (pg.lib && C) {
    const lib = path.resolve(C.root, pg.lib);
    if (fs.existsSync(lib)) { P.lib = lib; if (!from && fs.existsSync(path.join(out, "tokens.css"))) fs.unlinkSync(path.join(out, "tokens.css")); notes.push("page library: " + lib); }
    else notes.push("config page.lib is set but " + lib + " is not there yet: start it with `cp -r " + path.join(ROOT, "kit", "templates", "lib") + " " + lib + "`");
  } else if (pg.tokens && C && fs.existsSync(path.resolve(C.root, pg.tokens))) { fs.copyFileSync(path.resolve(C.root, pg.tokens), path.join(out, "tokens.css")); notes.push("tokens from " + pg.tokens); }
  fs.writeFileSync(path.join(out, "page.json"), JSON.stringify(P, null, 2) + "\n");
  console.log("round folder: " + out + (from ? " (from " + src + ")" : " (" + kind + " template)"));
  for (const n of notes) console.log("  " + n);
  const taste = C && cfg.docs && cfg.docs.taste ? path.resolve(C.root, cfg.docs.taste) : null;
  if (taste) console.log("  read first: " + taste + (fs.existsSync(taste) ? "" : " (not there yet: start it from " + path.join(ROOT, "skills", "pick-round", "taste-template.md") + ")"));
  if (!C) console.log("  no .claude/design-loop.json found: the template's own settings are kept");
  console.log("next: edit page.json (and options/ or screen.js), then: dl build " + dir + " && dl check <page.html>");
}

function pagesIn(args) {
  const out = [];
  for (const a of args) {
    const p = path.resolve(a);
    if (fs.statSync(p).isDirectory()) fs.readdirSync(p).filter((f) => /\.html$/.test(f) && f !== "index.html").sort().forEach((f) => out.push(path.join(p, f)));
    else out.push(p);
  }
  return out;
}

function cmdReview(argv) {
  const outDir = path.resolve(flag(argv, "--out", "review-" + new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")));
  const noWatch = argv.includes("--no-watch"); if (noWatch) argv.splice(argv.indexOf("--no-watch"), 1);
  const pages = pagesIn(argv);
  if (!pages.length) { console.error("usage: dl review <dir-or-pages...> [--out dir] [--no-watch]"); process.exit(2); }
  fs.mkdirSync(outDir, { recursive: true });
  const md = ["# Review", "", pages.length + " pages, " + new Date().toISOString().slice(0, 16).replace("T", " ") + ". Checked at 320, 390 and 1280; motion traced at 390 (normal and still mode).", ""];
  const tally = [];
  for (const pg of pages) {
    const name = path.basename(pg, ".html"), wdir = path.join(outDir, name);
    const c = cp.spawnSync(process.execPath, [path.join(ROOT, "scripts", "check-page.js"), pg, "--no-em-dash"], { encoding: "utf8" });
    const cl = (c.stdout || "") + (c.stderr || "");
    const fails = cl.split("\n").filter((l) => /^FAIL|^warn/.test(l));
    let look = [];
    const html = fs.readFileSync(pg, "utf8");
    const hasPlays = /var DL=/.test(html) ? /"play":\[/.test(html) : /data-play/.test(html); // kit pages: a question or row with play buttons
    if (!noWatch && hasPlays) {
      const w = cp.spawnSync(process.execPath, [path.join(ROOT, "scripts", "watch-frames.js"), pg, "--plays", "--no-frames", "--modes", "normal,still", "--out", wdir], { encoding: "utf8" });
      const rep = path.join(wdir, "report.md");
      if (fs.existsSync(rep)) {
        const lines = fs.readFileSync(rep, "utf8").split("\n");
        let cur = null;
        for (const l of lines) { if (l.startsWith("## ")) cur = l.slice(3).replace(/  \((look)\)$|  ok$/, ""); else if (cur && /^- (?!Moves:|Note:)/.test(l)) look.push(cur + ": " + l.slice(2)); }
      } else look.push("watch failed: " + ((w.stderr || "") + (w.stdout || "")).trim().split("\n").slice(-1)[0]);
    }
    const passed = /\npassed\s*$/.test(cl) || /^passed$/m.test(cl);
    tally.push({ name, passed, look: look.length });
    md.push("## " + name + "  " + (passed && !look.length ? "ok" : "look"));
    md.push("- Checks: " + (passed ? "passed" : "failed") + (fails.length ? "" : ""));
    for (const f of fails.slice(0, 8)) md.push("  - " + f.replace(/^FAIL\s+/, "").replace(/^warn\s+/, "warn: "));
    if (!noWatch) md.push("- Motion: " + (!hasPlays ? "no play buttons" : look.length ? look.length + " to look at (" + path.join(name, "report.md") + ")" : "nothing flagged"));
    for (const l of look.slice(0, 10)) md.push("  - " + l);
    if (look.length > 10) md.push("  - and " + (look.length - 10) + " more in the report");
    md.push("");
  }
  md.splice(3, 0, "To look at: " + (tally.filter((t) => !t.passed || t.look).map((t) => t.name).join(", ") || "nothing") + ".", "");
  fs.writeFileSync(path.join(outDir, "review.md"), md.join("\n"));
  console.log(md.slice(0, 5).join("\n") + "\n(review.md in " + outDir + ")");
}

function cmdSelftest() {
  const os = require("os");
  const tmp = fs.mkdtempSync(path.join(process.env.CLAUDE_SCRATCH || os.tmpdir(), "dl-selftest-"));
  const ok = [], bad = [];
  const step = (name, fn) => { try { const r = fn(); (r === false ? bad : ok).push(name); console.log((r === false ? "FAIL  " : "ok    ") + name); } catch (e) { bad.push(name); console.log("FAIL  " + name + ": " + e.message.split("\n")[0]); } };
  const { build } = require(path.join(ROOT, "kit", "build.js"));
  const run = (args) => cp.spawnSync(process.execPath, args, { encoding: "utf8" });
  for (const t of ["motion", "static", "names"]) step("build " + t, () => { build(path.join(ROOT, "kit", "templates", t), path.join(tmp, t + ".html")); });
  step("build with the page library", () => { build(path.join(ROOT, "kit", "templates", "static"), path.join(tmp, "static-lib.html"), { lib: path.join(ROOT, "kit", "templates", "lib") }); });
  step("build refuses a broken page", () => {
    const d = path.join(tmp, "broken"); copyDir(path.join(ROOT, "kit", "templates", "motion"), d);
    fs.appendFileSync(path.join(d, "screen.js"), "\nvar X='don't';\n");
    try { build(d, path.join(tmp, "broken.html")); return false; } catch (e) { return /does not parse/.test(e.message); }
  });
  step("build refuses a question with no recommended option, or two", () => {
    const d = path.join(tmp, "norec"); copyDir(path.join(ROOT, "kit", "templates", "static"), d);
    const pj = path.join(d, "page.json"), P = JSON.parse(fs.readFileSync(pj, "utf8"));
    const refused = (re) => { fs.writeFileSync(pj, JSON.stringify(P)); try { build(d, path.join(tmp, "norec.html")); return false; } catch (e) { return re.test(e.message); } };
    P.questions[0].opts.forEach((o) => delete o.recommended);
    const none = refused(/no option marked recommended/);
    P.questions[0].opts.forEach((o) => { o.recommended = "Reads best."; });
    return none && refused(/2 options marked recommended/);
  });
  for (const t of ["motion", "static", "names"]) step("check " + t + " at 320, 390, 1280", () => /\npassed\n?$/.test(run([path.join(ROOT, "scripts", "check-page.js"), path.join(tmp, t + ".html"), "--no-em-dash"]).stdout));
  step("check catches a question with no recommended option, or two", () => {
    const html = fs.readFileSync(path.join(tmp, "static.html"), "utf8");
    const none = html.replace(/"recommended":"/g, "\"_was\":\""), two = html.replace("{\"id\":\"A\",", "{\"id\":\"A\",\"recommended\":\"Also good.\",");
    if (none === html || two === html) throw new Error("could not edit the built page");
    fs.writeFileSync(path.join(tmp, "rec-none.html"), none); fs.writeFileSync(path.join(tmp, "rec-two.html"), two);
    const caught = (f, re) => re.test(run([path.join(ROOT, "scripts", "check-page.js"), path.join(tmp, f), "--widths", "390"]).stdout);
    return caught("rec-none.html", /recommended options .*#q1 has none/) && caught("rec-two.html", /recommended options .*#q1 has 2/);
  });
  step("check catches an empty phone", () => {
    const d = path.join(tmp, "empty"); copyDir(path.join(ROOT, "kit", "templates", "motion"), d);
    fs.appendFileSync(path.join(d, "screen.js"), "\nSCREEN.build=function(){return \"\";};\n");
    build(d, path.join(tmp, "empty.html"));
    return /phones with nothing in them/.test(run([path.join(ROOT, "scripts", "check-page.js"), path.join(tmp, "empty.html"), "--widths", "390"]).stdout);
  });
  step("check catches options that are not one at a time on a phone", () => {
    const d = path.join(tmp, "tabs"); copyDir(path.join(ROOT, "kit", "templates", "motion"), d);
    fs.appendFileSync(path.join(d, "own.css"), "\n.opts.sw{display:block!important}\n");
    build(d, path.join(tmp, "tabs.html"));
    return /option tabs/.test(run([path.join(ROOT, "scripts", "check-page.js"), path.join(tmp, "tabs.html"), "--widths", "390"]).stdout);
  });
  step("watch names every glitch in the fixture, and nothing on the clean fade", () => {
    build(path.join(ROOT, "tests", "glitch-round"), path.join(tmp, "glitch.html"));
    const o = run([path.join(ROOT, "scripts", "watch-frames.js"), path.join(tmp, "glitch.html"), "--plays", "--no-frames", "--out", path.join(tmp, "w-glitch")]).stdout;
    const sec = (n) => (o.split("## q1A-" + n)[1] || "").split("\n## ")[0];
    const want = { snap: /Snaps:/, pop: /No fade:/, resize: /Resizes:/, double: /Doubles:/, clash: /Text over text:/, slide: /enters from the left/ };
    const miss = Object.keys(want).filter((k) => !want[k].test(sec(k)));
    if (/Snaps|No fade|Resizes|Doubles|Text over/.test(sec("clean"))) miss.push("clean fade flagged");
    if (miss.length) throw new Error("missed: " + miss.join(", "));
  });
  step("watch with frames writes a sheet", () => {
    const o = run([path.join(ROOT, "scripts", "watch-frames.js"), path.join(tmp, "motion.html"), "--target", "#f-q1B [data-open]", "--duration", "400", "--out", path.join(tmp, "w-frames")]).stdout;
    return fs.existsSync(path.join(tmp, "w-frames", "run", "sheet.png")) && /enters from below/.test(o);
  });
  step("slim keeps a built page working", () => /\npassed\n?$/.test((run([path.join(ROOT, "scripts", "slim.js"), path.join(tmp, "motion.html"), path.join(tmp, "motion-slim.html")]), run([path.join(ROOT, "scripts", "check-page.js"), path.join(tmp, "motion-slim.html"), "--widths", "390"]).stdout)));
  console.log((bad.length ? "FAILED " + bad.length + " of " + (ok.length + bad.length) : "passed " + ok.length + " of " + ok.length) + "  (files in " + tmp + ")");
  process.exit(bad.length ? 1 : 0);
}

const S = (f) => path.join(ROOT, "scripts", f);
switch (cmd) {
  case "new": cmdNew(rest); break;
  case "build": process.exit(node(path.join(ROOT, "kit", "build.js"), rest));
  case "check": process.exit(node(S("check-page.js"), rest));
  case "watch": process.exit(node(S("watch-frames.js"), rest.some((a) => a === "--target" || a === "--plays") ? rest : [...rest, "--plays", "--no-frames"]));
  case "review": cmdReview(rest); break;
  case "slim": process.exit(node(S("slim.js"), rest));
  case "selftest": cmdSelftest(); break;
  default:
    console.log(fs.readFileSync(__filename, "utf8").split("*/")[0].replace(/^#!.*\n\/\* ?/, "").replace(/^ {3}/gm, ""));
    process.exit(cmd ? 2 : 0);
}
