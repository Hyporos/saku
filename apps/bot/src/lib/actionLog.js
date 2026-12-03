const actionLogSchema = require("../schemas/actionLogSchema.js");
const { log } = require("./log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

/**
 * Record what a command did in the action log the webapp shows. Never throws: the change it describes
 * has already happened, and a failed log line must not turn that into a reported failure.
 *
 * @param {{action: string, target: string, details?: string, category: string, actorId: string, snapshot?: Object}} entry
 */
async function logAction(entry) {
  try {
    await actionLogSchema.create({ ...entry, timestamp: new Date() });
  } catch (error) {
    log.error("CULVERT", "Could not record the action", error?.message ?? error);
  }
}

module.exports = { logAction };
