// Put the bot on Sparked Host. The panel clones a branch that holds only the bot (src/ at its root),
// runs `git pull` and `npm install` on every start, then `node src/index.js`. So a deploy is one commit
// on that branch whose files are this repo's apps/bot, parented on the branch so the push is a
// fast-forward, followed by a restart from the panel.
//
//   node scripts/host-deploy.mjs            show what would be deployed
//   node scripts/host-deploy.mjs --push     push it (then: node scripts/panel.mjs power restart)

import { execFileSync } from "node:child_process";

// The branch the panel's "Git Install Branch" names (node scripts/panel.mjs vars).
const HOST_BRANCH = "ccr-08f534f3-bkx3j1";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

if (git("status", "--porcelain", "--", "apps/bot")) {
  console.error("Error - apps/bot has uncommitted changes; commit them first.");
  process.exit(1);
}

git("fetch", "origin", HOST_BRANCH);
const base = git("rev-parse", `origin/${HOST_BRANCH}`);
const tree = git("rev-parse", "HEAD:apps/bot");
const source = git("log", "-1", "--format=%h %s", "HEAD");

if (git("rev-parse", `${base}^{tree}`) === tree) {
  console.log(`The host branch already has apps/bot from ${source}.`);
  process.exit(0);
}

console.log(`Deploy apps/bot from ${source} onto ${HOST_BRANCH} (now ${base.slice(0, 7)}).`);
console.log(git("diff", "--stat", base, tree).split("\n").slice(-1)[0]);

if (!process.argv.includes("--push")) {
  console.log("Dry run. Add --push to deploy.");
  process.exit(0);
}

const commit = git("commit-tree", tree, "-p", base, "-m", `Deploy ${source}`);
git("push", "origin", `${commit}:refs/heads/${HOST_BRANCH}`);
console.log(`Pushed ${commit.slice(0, 7)}. Restart from the panel to pull it: node scripts/panel.mjs power restart`);
