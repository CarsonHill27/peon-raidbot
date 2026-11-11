// Sends the slash command list to Discord. Run once, and again after changing commands.js or the raid list in config.js.
require('dotenv').config({ quiet: true });
const { REST, Routes } = require('discord.js');
const commands = require('./commands');

const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;
if (!DISCORD_TOKEN || !CLIENT_ID) {
  console.error('Need DISCORD_TOKEN and CLIENT_ID in .env');
  process.exit(1);
}

(async () => {
  const rest = new REST().setToken(DISCORD_TOKEN);
  // GUILD_ID = instant updates in one server. Leave it blank to register everywhere (can take up to an hour).
  const route = GUILD_ID ? Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID) : Routes.applicationCommands(CLIENT_ID);
  await rest.put(route, { body: commands });
  console.log(`Registered ${commands.length} commands ${GUILD_ID ? `in server ${GUILD_ID}` : 'globally'}.`);
})().catch((e) => {
  console.error(e.code === 50001 ? 'Discord says "Missing Access" — the bot isn\'t in that server yet (or GUILD_ID is wrong). Invite it first (invite-link.bat), then run this again.' : e);
  process.exitCode = 1;
});
