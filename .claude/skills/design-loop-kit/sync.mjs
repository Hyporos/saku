#!/usr/bin/env node
/*
 * Keeps the repo copy of the design-loop plugin in step with its master copy.
 *
 * The master copy is the plugin on Brian's PC:
 *   ~/.claude/local-plugins/plugins/design-loop   (version in .claude-plugin/plugin.json)
 * This repo carries a copy so cloud sessions (which have no local plugins) can run
 * pick rounds, design passes, audits, name rounds and the hub (owner, 2026-11-17).
 *
 *   node .claude/skills/design-loop-kit/sync.mjs            copy master -> repo
 *   node .claude/skills/design-loop-kit/sync.mjs --check    exit 1 if the repo copy differs
 *   node .claude/skills/design-loop-kit/sync.mjs --from <plugin dir>
 *
 * What goes where:
 *   skills/<name>/*                      -> .claude/skills/<name>/*
 *   kit/, scripts/, tests/, README.md,
 *   config.example.json, plugin.json     -> .claude/skills/design-loop-kit/
 * In the copied Markdown, `${CLAUDE_PLUGIN_ROOT}` (only set for an installed plugin)
 * becomes `.claude/skills/design-loop-kit`, the path from the repo root. Scripts are
 * copied byte for byte: dl.js finds kit/ and scripts/ from its own folder.
 *
 * Change the master first, then run this; never edit the repo copy by hand (the next
 * sync would undo it). A change made in a cloud session goes back to the master too.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const skillsDir = path.dirname(here)
const args = process.argv.slice(2)
const check = args.includes('--check')
const fromIdx = args.indexOf('--from')
const master =
  fromIdx >= 0
    ? path.resolve(args[fromIdx + 1])
    : path.join(os.homedir(), '.claude', 'local-plugins', 'plugins', 'design-loop')

if (!fs.existsSync(path.join(master, '.claude-plugin', 'plugin.json'))) {
  console.error(`No design-loop plugin at ${master} (pass --from <plugin dir>).`)
  process.exit(check ? 0 : 1)
}

const KIT = '.claude/skills/design-loop-kit'
const rewrite = (file, text) =>
  /\.md$/.test(file)
    ? text
        .replaceAll('${CLAUDE_PLUGIN_ROOT}', KIT)
        .replaceAll('(fields in the plugin README)', `(fields in \`${KIT}/README.md\`)`)
    : text

/** [source, target] pairs for every file the copy holds. */
function plan() {
  const pairs = []
  const walk = (src, dst) => {
    for (const e of fs.readdirSync(src, { withFileTypes: true })) {
      const a = path.join(src, e.name)
      const b = path.join(dst, e.name)
      if (e.isDirectory()) walk(a, b)
      else pairs.push([a, b])
    }
  }
  for (const s of fs.readdirSync(path.join(master, 'skills'))) {
    walk(path.join(master, 'skills', s), path.join(skillsDir, s))
  }
  for (const d of ['kit', 'scripts', 'tests']) walk(path.join(master, d), path.join(here, d))
  for (const f of ['README.md', 'config.example.json']) {
    pairs.push([path.join(master, f), path.join(here, f)])
  }
  pairs.push([path.join(master, '.claude-plugin', 'plugin.json'), path.join(here, 'plugin.json')])
  return pairs
}

const isText = (f) => /\.(md|js|mjs|json|css|html|sh|txt)$/.test(f)
let differs = 0
for (const [src, dst] of plan()) {
  const raw = fs.readFileSync(src)
  const want = isText(src) ? Buffer.from(rewrite(src, raw.toString('utf8')), 'utf8') : raw
  const have = fs.existsSync(dst) ? fs.readFileSync(dst) : null
  if (have && have.equals(want)) continue
  differs++
  const rel = path.relative(path.resolve(skillsDir, '..', '..'), dst).replaceAll('\\', '/')
  if (check) console.log(`differs: ${rel}`)
  else {
    fs.mkdirSync(path.dirname(dst), { recursive: true })
    fs.writeFileSync(dst, want)
    console.log(`copied: ${rel}`)
  }
}
const version = JSON.parse(fs.readFileSync(path.join(master, '.claude-plugin', 'plugin.json'), 'utf8')).version
console.log(
  check
    ? differs
      ? `${differs} file(s) differ from design-loop ${version}: run sync.mjs`
      : `in step with design-loop ${version}`
    : `synced with design-loop ${version} (${differs} file(s) written)`,
)
process.exit(check && differs ? 1 : 0)
