# Saku: Copilot instructions

Read `AGENTS.md` at the repo root: it holds every rule for this repo, and `docs/README.md` lists the docs.

The few that matter most:

- pnpm only, never npm or yarn.
- 2 spaces, LF, double quotes in JS.
- Never put a secret in code, tests, docs or commits; env var names are in each app's `.env.example`.
- Stage files by path; no model names or `Co-Authored-By` lines in commits.
