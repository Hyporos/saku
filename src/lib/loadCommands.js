const fs = require("node:fs");
const path = require("node:path");
const { log } = require("./log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const COMMANDS_DIR = path.join(__dirname, "../commands");

/**
 * Every slash command module, read exactly one level deep: commands/<category>/<name>.js. A file
 * without `data` and `execute` is skipped with a warning.
 *
 * @returns {Object[]} The command modules.
 */
function loadCommands() {
  const commands = [];
  for (const folder of fs.readdirSync(COMMANDS_DIR)) {
    const dir = path.join(COMMANDS_DIR, folder);
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".js"))) {
      const filePath = path.join(dir, file);
      const command = require(filePath);
      if ("data" in command && "execute" in command) commands.push(command);
      else log.warn("SERVER", `The command at ${filePath} is missing a required "data" or "execute" property`);
    }
  }
  return commands;
}

module.exports = { loadCommands };
