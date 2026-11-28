// Self-test for guard.mjs: node .claude/hooks/guard.test.mjs (prints one line and exits 0 when it passes).
import assert from "node:assert/strict";
import { check } from "./guard.mjs";

const blocked = [
  "git add -A",
  "git add .",
  "git add --all",
  "git add -u",
  "cd x && git add -A && git commit -m 'x'",
  "git -C /home/user/saku add .",
  "git commit -a -m 'x'",
  "git commit -am 'x'",
  "git commit --all",
  "git commit --no-verify -m 'x'",
  "git commit -n -m 'x'",
  "git push --no-verify -u origin fix/x",
  "git push --force",
  "git push -f origin fix/x",
  "git push --force-with-lease origin x",
  "git push origin +fix/x",
  "git push --force origin HEAD:main",
  "git push -f origin main",
  "git push -uf origin HEAD:main",
  "git push --force-with-lease origin HEAD:main",
  "git push --force-with-lease=main:abc123 origin HEAD:main",
  "git push --force-if-includes origin HEAD:main",
  "git push origin +HEAD:main",
  "git push origin +main",
  "git push --mirror",
  "git push --mirror origin",
  "git push origin :main",
  "git push origin :refs/heads/main",
  "git push origin --delete main",
  "git push -d origin main",
  "git push --all origin",
  "& git.exe add -A",
];
const allowed = [
  "git add -- docs/README.md apps/bot/src/index.js",
  "git add docs/decisions.md",
  "git commit -m 'git add -A is blocked' -- docs/a.md",
  "git commit -m 'no --no-verify here' -- docs/a.md",
  "git commit -- docs/a.md",
  "git push -u origin fix/docs",
  "git push origin HEAD:fix/docs",
  "git push origin maintenance",
  "git push origin HEAD:main",
  "git push origin main",
  "git push origin fix/x:refs/heads/main",
  "git fetch origin main && git rebase origin/main && pnpm check && git push origin HEAD:main",
  "git push",
  "git push origin HEAD",
  "git status --short",
  "grep -n 'git add -A' AGENTS.md",
  "pnpm check",
];

for (const c of blocked) assert.ok(check(c), `should block: ${c}`);
for (const c of allowed) assert.equal(check(c), null, `should allow: ${c}`);
assert.match(check("git push --force origin HEAD:main"), /fast-forward only/, "the force message says the rule");

console.log(`guard: ${blocked.length + allowed.length + 1} cases pass`);
