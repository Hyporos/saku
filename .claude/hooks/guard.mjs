// PreToolUse guard for Bash and PowerShell (AGENTS.md "Git"). Blocks, before they run:
//   - staging everything: `git add -A` / `--all` / `.` / `-u`, and `git commit -a` / `--all` / `-am`.
//     Other sessions may share this tree, so stage your own files by path;
//   - skipping the hooks: `--no-verify` on commit and push, and `git commit -n`;
//   - force pushes: `--force` / `-f` / `--force-with-lease` / `--force-if-includes`, a `+refspec`,
//     `--mirror`, and deleting main (`:main`, `--delete main`). Main moves by fast-forward only, so a
//     plain `git push origin HEAD:main` goes through and the server refuses one that is not;
//   - `git push --all` / `--branches`: push your own branch, or main, by name.
// Reads the hook's JSON on stdin and prints a decision only when it has one; any error lets the
// command through.
// Self-test: node .claude/hooks/guard.test.mjs
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const isMain = (ref) => ref.replace(/^refs\/heads\//, "") === "main";
const FORCE = "No force push: main moves by fast-forward only and pushed branches are never rewritten.";

function checkPush(args) {
  if (args.some((a) => /^--force(-with-lease|-if-includes)?(=|$)/.test(a) || /^-[a-zA-Z]*f[a-zA-Z]*$/.test(a)))
    return FORCE;
  if (args.includes("--mirror")) return FORCE;
  if (args.includes("--no-verify")) return "No --no-verify: the hooks are the checks. Fix what they report.";
  if (args.some((a) => a === "--all" || a === "--branches"))
    return "No git push --all: push your branch by name (git push -u origin <branch>), and main only as HEAD:main.";
  const deleting = args.some((a) => a === "--delete" || /^-[a-zA-Z]*d[a-zA-Z]*$/.test(a));
  const positional = [];
  for (let k = 0; k < args.length; k++) {
    if (["--repo", "-o", "--push-option", "--receive-pack", "--exec"].includes(args[k])) {
      k++;
      continue;
    }
    if (!args[k].startsWith("-")) positional.push(args[k]);
  }
  for (const spec of positional.slice(1)) {
    if (spec.startsWith("+")) return FORCE;
    if (isMain(spec.slice(spec.indexOf(":") + 1)) && (deleting || spec.startsWith(":"))) return FORCE;
  }
  return null;
}

export function check(command) {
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
    while (i < words.length && words[i].startsWith("-")) {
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
      const reason = checkPush(args);
      if (reason) return reason;
    }
  }
  return null;
}

// Compared as file URLs: on Windows argv[1] has backslashes, so a "/" split never matched and the
// guard silently let everything through.
const isEntry = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntry) {
  let input = {};
  try {
    input = JSON.parse(readFileSync(0, "utf8") || "{}");
  } catch {
    process.exit(0);
  }
  if (input.tool_name !== "Bash" && input.tool_name !== "PowerShell") process.exit(0);
  let reason = null;
  try {
    reason = check(String(input.tool_input?.command ?? ""));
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
