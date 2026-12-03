// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// For the tests that write rows. MONGO_URI in the bot's .env is the live database, and these tests
// used to upsert fake users and starboard rows straight into it, where members could see them and
// where they stayed whenever a run crashed before cleaning up.

/**
 * MONGO_URI, but only when it names a database ending in "-test"; otherwise says why and exits.
 *
 * @returns {string} The connection string to use.
 */
function testDbUri() {
  const uri = process.env.MONGO_URI ?? "";
  // The database is the path after the host list. The URI itself is never printed: it holds the password.
  const name = uri.match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]*)/)?.[1] ?? "";
  if (!name.endsWith("-test")) {
    console.log(`Refusing to run: this test writes rows, so MONGO_URI must name a database ending in "-test" (it names "${/^[\w-]+$/.test(name) ? name : "none it can read"}").`);
    process.exit(1);
  }
  return uri;
}

module.exports = { testDbUri };
