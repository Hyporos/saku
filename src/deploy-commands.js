const { REST, Routes } = require("discord.js");
const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const { loadCommands } = require("./lib/loadCommands.js");
const { log } = require("./lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Grab all of the slash command files
const commands = loadCommands().map((command) => command.data.toJSON());

// Construct and prepare an instance of the REST module
const rest = new REST().setToken(process.env.DISCORD_TOKEN);

// Deploy the slash commands which were succesfully retrieved
(async () => {
  try {
    log.info("SERVER", `Started refreshing ${commands.length} application (/) commands.`);

    // The put method is used to fully refresh all commands in the guild with the current set
    const data = await rest.put(
      Routes.applicationCommands(process.env.CLIENT_ID),
      { body: commands }
    );

    log.info("SERVER", `Successfully reloaded ${data.length} application (/) commands.`);
  } catch (error) {
    log.error("SERVER", "Command deployment failed", error);
  }
})();
