const express = require("express");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Cron job status. Times are Toronto wall-clock times (timeZone), daylight saving included.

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
    nextRun:      registry.computeNextRun(def),
  }));

  res.json({ timeZone: registry.timeZone, tasks });
});

module.exports = router;
