---
paths:
  - "apps/bot/src/api/**"
---
# Bot API
Before changing a route, read `apps/bot/ARCHITECTURE.md` section "The API". Validate input with the helpers in `api/shared.js`, log admin writes with `writeActionLog`, and invalidate `scanCache` when characters or exceptions change. Adding or renaming a route updates `tests/api.js` in the same change.
