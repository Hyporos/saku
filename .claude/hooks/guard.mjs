// PreToolUse guard for Bash and PowerShell (AGENTS.md "Git"). Blocks, before they run:
//   - staging everything: `git add -A` / `--all` / `.` / `-u`, and `git commit -a` / `--all` / `-am`.
//     Other sessions may share this tree, so stage your own files by path;
//   - skipping the hooks: `--no-verify` on commit and push, and `git commit -n`;
//   - force pushes: `--force` / `-f` / `--force-with-lease` / `--force-if-includes`, or a `+refspec`;
//   - pushes to main: `git push origin main`, `HEAD:main`, `--all`, `--mirror`, and a bare
//     `git push` / `git push origin HEAD` while on main. Until Brian picks how main moves,
//     sessions push their own branch only.
// Reads the hook's JSON on stdin and prints a decision only when it has one; any error lets the
// command through.
// Self-test: node .claude/hooks/guard.test.mjs
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const PROTECTED = "main";

export function currentBranch(dir) {
  try {
    return execFileSync("git", ["branch", "--show-current"], {
      cwd: dir || process.cwd(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 5000,
    }).trim();
  } catch {
    return null;
  }
}

const isProtected = (ref) => ref.replace(/^refs\/heads\//, "") === PROTECTED;

function checkPush(args, branchOf) {
  if (args.some((a) => /^--force(-with-lease|-if-includes)?(=|$)/.test(a) || /^-[a-zA-Z]*f[a-zA-Z]*$/.test(a)))
    return "No force push: pushed branches are never rewritten.";
  if (args.includes("--no-verify")) return "No --no-verify: the hooks are the checks. Fix what they report.";
  if (args.some((a) => a === "--all" || a === "--mirror" || a === "--branches"))
    return "No git push --all / --mirror: push your own branch by name (git push -u origin <branch>).";
  const positional = [];
  for (let k = 0; k < args.length; k++) {
    if (["--repo", "-o", "--push-option", "--receive-pack", "--exec"].includes(args[k])) {
      k++;
      continue;
    }
    if (!args[k].startsWith("-")) positional.push(args[k]);
  }
  const refspecs = positional.slice(1);
  if (refspecs.some((r) => r.startsWith("+"))) return "No force push (+refspec): pushed branches are never rewritten.";
  const toMain = "No pushes to main until Brian picks how main moves: push your branch (git push -u origin <branch>).";
  let branch;
  const current = () => {
    if (branch === undefined) branch = branchOf();
    return branch;
  };
  if (refspecs.length === 0) {
    const b = current();
    if (!b) return "Can't tell which branch this push would update: name it (git push -u origin <branch>).";
    return isProtected(b) ? toMain : null;
  }
  for (const spec of refspecs) {
    const [src, dst] = spec.includes(":") ? spec.split(":") : [spec, spec];
    if (isProtected(dst)) return toMain;
    if (!spec.includes(":") && src === "HEAD") {
      const b = current();
      if (!b) return "Can't tell which branch HEAD is: name it (git push -u origin <branch>).";
      if (isProtected(b)) return toMain;
    }
  }
  return null;
}

export function check(command, branchOf = () => currentBranch()) {
  // Heredoc bodies and -m messages are text, not commands.
  const code = command
    .replace(/<<-?\s*['"]?(\w+)['"]?[^\n]*\n[\s\S]*?\n\s*\1(?=\s|$)/g, "")
    .replace(/(\s-m\s*)(["'])(?:\\.|(?!\2)[\s\S])*\2/g, "$1MSG");
  const segments = code
    .split(/&&|\|\||[;|\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  for (const seg of segments) {
    // the command word, past any NAME=value settings: `grep 'git add -A'` is not git
    const words = seg
      .replace(/^(?:[A-Za-z_][A-Za-z0-9_]*=\S*\s+)*/, "")
      .split(/\s+/)
      .map((w) => w.replace(/^["']|["']$/g, ""));
    // PowerShell forms too: `& git`, `. git`, `git.exe`, any path to it, any case.
    if (words[0] === "&" || words[0] === ".") words.shift();
    if (!/(^|[\\/])git(\.exe)?$/i.test(words[0] ?? "")) continue;
    // skip git's own options (-C dir, -c key=value, --no-pager) to find the subcommand
    let i = 1;
    let dir = null;
    while (i < words.length && words[i].startsWith("-")) {
      if (words[i] === "-C") dir = words[i + 1];
      if (words[i] === "-C" || words[i] === "-c") i++;
      i++;
    }
    const sub = words[i];
    const args = words.slice(i + 1);
    if (sub === "add") {
      if (args.some((a) => ["-A", "--all", ".", "-u", "--update", ":/", "*"].includes(a)))
        return "Stage your own files by path (git add -- <paths>), never git add -A / . / -u: other sessions share this tree.";
    }
    if (sub === "commit") {
      if (args.some((a) => a === "--all" || /^-[a-zA-Z]*a[a-zA-Z]*$/.test(a)))
        return "No git commit -a: stage by path, check git diff --cached --name-only, then git commit -- <paths>.";
      if (args.some((a) => a === "--no-verify" || /^-[a-zA-Z]*n[a-zA-Z]*$/.test(a)))
        return "No --no-verify: the hooks are the checks. Fix what they report.";
    }
    if (sub === "push") {
      const reason = checkPush(args, dir ? () => currentBranch(dir) : branchOf);
      if (reason) return reason;
    }
  }
  return null;
}

// Compared as file URLs: on Windows argv[1] has backslashes, so a "/" split never matched and the
// guard silently let everything through.
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  let input = {};
  try {
    input = JSON.parse(readFileSync(0, "utf8") || "{}");
  } catch {
    process.exit(0);
  }
  if (input.tool_name !== "Bash" && input.tool_name !== "PowerShell") process.exit(0);
  let reason = null;
  try {
    reason = check(String(input.tool_input?.command ?? ""), () => currentBranch(input.cwd));
  } catch {
    process.exit(0);
  }
  if (reason) {
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "deny",
          permissionDecisionReason: `[guard] ${reason}`,
        },
      }),
    );
  }
  process.exit(0);
}
