#!/usr/bin/env node
// docs:check fails when a doc points at something that no longer exists, or the env examples and
// the code disagree. Renamed and moved files are how docs rot, and no test notices.
//
//  1. Live docs (root *.md, docs/**, design/**, apps/*/README.md, apps/bot/ARCHITECTURE.md,
//     .claude/agents, .claude/rules): every relative link and #anchor resolves, and every repo
//     path written in `backticks` exists. Case is checked exactly, so a link that only works on
//     Windows fails here.
//  2. Every live doc except the .claude ones has "Last updated: YYYY-MM-DD" near its top.
//  3. Each app's .env.example names every variable its code reads, and nothing the code no
//     longer reads.
//
// Usage: pnpm docs:check (exit 1 on any problem). Plain Node, no dependencies.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "dist-ssr", "storybook-static", ".vercel", "worktrees"]);
const rel = (p) => path.relative(ROOT, p).replaceAll("\\", "/");

function walk(dir, test, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, test, out);
    else if (test(entry.name)) out.push(full);
  }
  return out;
}

const readText = (file) => {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return "";
  }
};

// Git-ignored paths (a local .env, build output) may be absent on a fresh checkout.
function ignoredSet(relPaths) {
  if (relPaths.length === 0) return new Set();
  try {
    const out = execFileSync("git", ["check-ignore", "--no-index", "--stdin"], {
      cwd: ROOT,
      input: relPaths.join("\n"),
      encoding: "utf8",
    });
    return new Set(out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean));
  } catch (error) {
    if (error.status === 1) return new Set();
    throw error;
  }
}

// fs.existsSync ignores case on Windows and macOS; compare each segment with the real listing.
const listings = new Map();
function existsExact(absPath) {
  const relPath = path.relative(ROOT, absPath);
  if (relPath.startsWith("..") || path.isAbsolute(relPath)) return fs.existsSync(absPath);
  let dir = ROOT;
  for (const segment of relPath.split(path.sep).filter(Boolean)) {
    if (!listings.has(dir)) {
      const isDir = fs.existsSync(dir) && fs.statSync(dir).isDirectory();
      listings.set(dir, isDir ? new Set(fs.readdirSync(dir)) : new Set());
    }
    if (!listings.get(dir).has(segment)) return false;
    dir = path.join(dir, segment);
  }
  return true;
}

const stripFences = (text) => text.replace(/```[\s\S]*?```/g, "");

// GitHub's heading anchors: lowercase, punctuation dropped, spaces to hyphens, repeats numbered.
const anchorCache = new Map();
function anchorsOf(file) {
  if (anchorCache.has(file)) return anchorCache.get(file);
  const seen = new Map();
  const anchors = new Set();
  for (const [, heading] of stripFences(readText(file)).matchAll(/^#{1,6}\s+(.+?)\s*#*\s*$/gm)) {
    const base = heading
      .replace(/`/g, "")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, "")
      .trim()
      .replace(/\s/g, "-");
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    anchors.add(count ? `${base}-${count}` : base);
  }
  for (const [, id] of readText(file).matchAll(/<a\s+(?:id|name)="([^"]+)"/g)) anchors.add(id);
  anchorCache.set(file, anchors);
  return anchors;
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const isMd = (n) => /\.md$/.test(n);
const datedDocs = [
  ...fs.readdirSync(ROOT).filter(isMd).map((n) => path.join(ROOT, n)),
  ...walk(path.join(ROOT, "docs"), isMd),
  ...walk(path.join(ROOT, "design"), isMd),
  ...["bot", "webapp"].map((a) => path.join(ROOT, "apps", a, "README.md")),
  path.join(ROOT, "apps", "bot", "ARCHITECTURE.md"),
].filter((f) => fs.existsSync(f));
const claudeDocs = ["agents", "rules"].flatMap((d) => walk(path.join(ROOT, ".claude", d), isMd));
const docs = [...datedDocs, ...claudeDocs];

const problems = [];
const REPO_PREFIX = /^(apps|docs|scripts|design|src|tests|\.claude|\.github)\//;
const pathMisses = [];

for (const file of docs) {
  const prose = stripFences(readText(file)).replace(/<!--[\s\S]*?-->/g, "");

  for (const m of prose.matchAll(/\]\(([^)\s]+)\)/g)) {
    const target = m[1].replace(/^<|>$/g, "");
    if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
    const [linkPath, anchor] = decodeURI(target).split("#");
    const resolved = linkPath ? path.resolve(path.dirname(file), linkPath) : file;
    if (!existsExact(resolved)) problems.push(`${rel(file)}: broken link -> ${target}`);
    else if (anchor && isMd(resolved) && !anchorsOf(resolved).has(anchor.toLowerCase()))
      problems.push(`${rel(file)}: missing anchor -> ${target}`);
  }

  for (const m of prose.matchAll(/`([^`\s]+)`/g)) {
    const token = m[1].replace(/^\.\//, "").replace(/[:#].*$/, "").replace(/[.,;]$/, "");
    if (!REPO_PREFIX.test(token) || /[*<>{}$…|]|\.\.\./.test(token)) continue;
    // A path in a doc may be written from the repo root, from the doc's folder, or from an app
    // ("src/api/" in apps/bot/ARCHITECTURE.md).
    const bases = [ROOT, path.dirname(file), path.join(ROOT, "apps", "bot"), path.join(ROOT, "apps", "webapp")];
    if (bases.some((b) => existsExact(path.join(b, token)))) continue;
    pathMisses.push({ message: `${rel(file)}: missing path -> \`${m[1]}\``, candidates: bases.flatMap((b) => [rel(path.join(b, token)), `${rel(path.join(b, token))}/`]) });
  }
}

const ignored = ignoredSet([...new Set(pathMisses.flatMap((p) => p.candidates))]);
for (const miss of pathMisses) if (!miss.candidates.some((c) => ignored.has(c))) problems.push(miss.message);

for (const file of datedDocs) {
  const head = readText(file).split(/\r?\n/).slice(0, 8).join("\n");
  if (!/^Last updated: \d{4}-\d{2}-\d{2}$/m.test(head)) problems.push(`${rel(file)}: no "Last updated: YYYY-MM-DD" under the title`);
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Read by a library rather than by name in our code, or set by the platform.
const READ_BY_LIBRARY = new Set(["ANTHROPIC_API_KEY"]);
const PLATFORM = new Set(["NODE_ENV", "VERCEL"]);
const ENV_SOURCES = { bot: ["src", "scripts"], webapp: ["src", "api"] };
const CODE = /\.(js|mjs|cjs|ts|tsx)$/;

for (const [app, dirs] of Object.entries(ENV_SOURCES)) {
  const appDir = path.join(ROOT, "apps", app);
  const read = new Set();
  for (const file of dirs.flatMap((d) => walk(path.join(appDir, d), (n) => CODE.test(n)))) {
    const text = readText(file);
    for (const [, name] of text.matchAll(/(?:process\.env|import\.meta\.env)\.([A-Z_][A-Z0-9_]*)/g)) read.add(name);
    for (const [, name] of text.matchAll(/process\.env\[["']([A-Z_][A-Z0-9_]*)["']\]/g)) read.add(name);
  }
  const exampleFile = path.join(appDir, ".env.example");
  if (!fs.existsSync(exampleFile)) {
    problems.push(`apps/${app}/.env.example is missing`);
    continue;
  }
  const listed = new Set(
    readText(exampleFile)
      .split(/\r?\n/)
      .map((l) => l.match(/^([A-Z_][A-Z0-9_]*)=/)?.[1])
      .filter(Boolean),
  );
  for (const name of read)
    if (!listed.has(name) && !PLATFORM.has(name)) problems.push(`apps/${app}/.env.example: missing ${name}, which the code reads`);
  for (const name of listed)
    if (!read.has(name) && !READ_BY_LIBRARY.has(name)) problems.push(`apps/${app}/.env.example: lists ${name}, which no code reads`);
}

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\ndocs:check: ${problems.length} problem(s) in ${docs.length} docs and the env examples.`);
  process.exit(1);
}
console.log(`docs:check: ${docs.length} docs and both env examples are in step.`);
