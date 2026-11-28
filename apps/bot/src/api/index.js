const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { requireApiSecret, requireAdminActor } = require("./shared.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Every route lives in a file named after the resource it serves. This was one 1,648 line file.

const router = express.Router({ caseSensitive: true });

// A backstop only: the webapp limits each signed-in user, and all of its traffic arrives from a few
// Vercel addresses (or from localhost when the bot serves the webapp), so this sits well above a bee
// scanning a full week of screenshots.
router.use(rateLimit({ windowMs: 60_000, limit: 600, standardHeaders: "draft-7", legacyHeaders: false }));

// EVERY route needs the shared secret, not just the admin ones, so it is applied once here rather
// than remembered per file. It runs before any body is read, so an anonymous caller cannot make the
// bot buffer and parse a large upload.
router.use(requireApiSecret);

router.use("/admin/scanner/scan", express.json({ limit: "10mb" }));
router.use(express.json({ limit: "100kb" }));

router.use(requireAdminActor);

router.use(require("./public.js"));
router.use(require("./actionLog.js"));
router.use(require("./scheduledTasks.js"));
router.use(require("./users.js"));
router.use(require("./characters.js"));
router.use(require("./scores.js"));
router.use(require("./exceptions.js"));
router.use(require("./scanner.js"));
router.use(require("./weeks.js"));

module.exports = router;
