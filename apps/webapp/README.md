# Saku webapp

Last updated: 2026-11-28

The admin panel for Saku's bees: users and characters, scores, OCR exceptions, the screenshot scanner, the action log and scheduled tasks. People sign in with Discord and the server checks their roles in the Saku guild. Bees get the panel; every member gets a dashboard with their own characters and scores.

- How it is built and its rules: [docs/webapp.md](../../docs/webapp.md). The repo's rules: [AGENTS.md](../../AGENTS.md).
- Env vars: `.env.example` next to this file (copy it to `.env`); what each is for: [docs/deploy.md](../../docs/deploy.md#environment-variables).

## Running it

```
pnpm webapp            # from the repo root: Vite on 5173 and the auth server (src/server.js) on 8000
pnpm webapp:lint       # ESLint, 0 warnings allowed
pnpm webapp:build      # type check and production build
pnpm webapp:test       # the panel's tests
```

Locally, sign-in goes through `http://localhost:8000/auth/login`, and the auth server forwards `/bot/*` to the bot (`LOCAL_BOT_API_URL`). On Vercel, `vercel.json` sends `/auth/*` and `/bot/*` to `api/index.js`, which serves the same server.
