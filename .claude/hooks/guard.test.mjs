// Self-test for guard.mjs: node .claude/hooks/guard.test.mjs (prints one line and exits 0 when it passes).
import assert from "node:assert/strict";
import { check } from "./guard.mjs";

const onBranch = (name) => () => name;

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
  "git push origin main",
  "git push origin HEAD:main",
  "git push origin fix/x:refs/heads/main",
  "git push --all origin",
  "git push --mirror",
  "& git.exe add -A",
];
const blockedOnMain = ["git push", "git push origin", "git push origin HEAD", "git push -u origin HEAD"];
const allowed = [
  "git add -- docs/README.md apps/bot/src/index.js",
  "git add docs/decisions.md",
  "git commit -m 'git add -A is blocked' -- docs/a.md",
  "git commit -m 'no --no-verify here' -- docs/a.md",
  "git commit -- docs/a.md",
  "git push -u origin fix/docs",
  "git push origin HEAD:fix/docs",
  "git push origin maintenance",
  "git status --short",
  "grep -n 'git add -A' AGENTS.md",
  "pnpm check",
];

for (const c of blocked) assert.ok(check(c, onBranch("fix/docs")), `should block: ${c}`);
for (const c of blockedOnMain) assert.ok(check(c, onBranch("main")), `should block on main: ${c}`);
for (const c of blockedOnMain) assert.equal(check(c, onBranch("fix/docs")), null, `should allow off main: ${c}`);
for (const c of allowed) assert.equal(check(c, onBranch("fix/docs")), null, `should allow: ${c}`);
assert.ok(check("git push", onBranch(null)), "an unknown branch is blocked");

console.log(`guard: ${blocked.length + blockedOnMain.length * 2 + allowed.length + 1} cases pass`);
