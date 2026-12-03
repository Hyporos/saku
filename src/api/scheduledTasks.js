const express = require("express");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Cron job status. Each task's hour is the wall-clock time in its own timeZone (an IANA name), daylight
// saving included; the top-level timeZone is the zone every task without its own uses (Toronto).

const router = express.Router({ caseSensitive: true });

// Scheduled Tasks

router.get("/admin/scheduled-tasks", (req, res) => {
  const registry = req.app.get("cronRegistry");
  if (!registry) return res.status(503).json({ error: "Cron registry not available" });

  const tasks = registry.getDefinitions().map((def) => ({
    id:           def.id,
    name:         def.name,
    channelName:  def.channelName,
    category:     def.category,
    description:  def.description,
    baseHour:     def.baseHour,
    baseMinute:   def.baseMinute ?? 0,
    days:         def.days,
    effectiveHour: def.baseHour,
    effectiveMinute: def.baseMinute ?? 0,
    timeZone:     def.timeZone ?? registry.timeZone,
    nextRun:      registry.computeNextRun(def),
  }));

  res.json({ timeZone: registry.timeZone, tasks });
});

module.exports = router;
