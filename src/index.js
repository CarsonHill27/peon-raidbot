require('dotenv').config({ quiet: true });
const { Client, GatewayIntentBits, Events, MessageFlags, ActivityType } = require('discord.js');
const config = require('./config');
const { handle } = require('./handlers');
const scheduler = require('./scheduler');

if (!process.env.DISCORD_TOKEN) {
  console.error('Missing DISCORD_TOKEN — copy .env.example to .env and paste your bot token in.');
  process.exit(1);
}

// Only the basic "Guilds" connection is needed — no privileged intents.
const client = new Client({
  intents: [GatewayIntentBits.Guilds],
  allowedMentions: { parse: ['users'] }, // role pings are switched on per message, @everyone never
  presence: { activities: [{ name: `${config.guild.name} raids · /help`, type: ActivityType.Watching }] },
});

client.once(Events.ClientReady, (c) => {
  console.log(`Logged in as ${c.user.tag} — in ${c.guilds.cache.size} server(s). Raid times are read as ${config.timezone}.`);
  scheduler.start(c);
});

client.on(Events.InteractionCreate, async (i) => {
  try {
    await handle(i);
  } catch (err) {
    console.error(err);
    if (i.isRepliable()) {
      const msg = { content: 'Something broke on my end. Try again in a sec — if it keeps happening, tell an officer.', flags: MessageFlags.Ephemeral };
      (i.replied || i.deferred ? i.followUp(msg) : i.reply(msg)).catch(() => {});
    }
  }
});

process.on('unhandledRejection', (e) => console.error('Unhandled error:', e));
client.login(process.env.DISCORD_TOKEN).catch((e) => {
  console.error(`Couldn't log in to Discord: ${e.message}\nCheck that DISCORD_TOKEN in .env is the current bot token.`);
  process.exit(1);
});
