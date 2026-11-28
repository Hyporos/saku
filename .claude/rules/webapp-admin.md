---
paths:
  - "apps/webapp/src/**"
  - "apps/webapp/api/**"
---
# Webapp
Before changing the webapp, read `docs/webapp.md` (admin panel, the auth server and its `/bot/*` proxy, week dates in UTC). Shapes shared by admin tabs belong in `src/features/admin/types.ts`. Finish with `pnpm webapp:lint` (0 warnings) and `pnpm webapp:build`.
