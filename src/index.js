require('dotenv').config({ quiet: true });
const { Client, GatewayIntentBits, Events, MessageFlags, ActivityType, Partials } = require('discord.js');
const config = require('./config');
const { handle } = require('./handlers');
const scheduler = require('./scheduler');
const { raids } = require('./db');
const { isLive, dropRaid } = require('./services');

if (!process.env.DISCORD_TOKEN) {
  console.error('Missing DISCORD_TOKEN. Copy .env.example to .env and paste your bot token in.');
  process.exit(1);
}

// Only one copy of the bot may run at a time. Two copies both answer every button press, which shows up in Discord as
// "Something broke on my end" and can lose signups. The running bot holds a private local port as its "I'm alive" marker;
// Windows frees it automatically the moment the bot stops, so it can never get stuck.
const LOCK_PORT = Number(process.env.LOCK_PORT) || 47631;
const lock = require('net').createServer();
lock.once('error', (e) => {
  console.error(e.code === 'EADDRINUSE'
    ? 'The bot is already running on this computer, so I am not starting a second copy.\nTo restart it, close the other bot window first (or end "node.exe" in Task Manager).'
    : `Could not start: ${e.message}`);
  process.exit(1);
});
lock.listen(LOCK_PORT, '127.0.0.1', () => {
  lock.unref();
  client.login(process.env.DISCORD_TOKEN).catch((e) => {
    console.error(`Couldn't log in to Discord: ${e.message}\nCheck that DISCORD_TOKEN in .env is the current bot token.`);
    process.exit(1);
  });
});

// Only basic connections are needed — no privileged intents.
const client = new Client({
  // Guilds: also new/deleted forum posts (crafting orders). GuildMessages: notice deleted signup posts. MessageContent: read #professions.
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
  partials: [Partials.Message], // …including posts from before the bot last restarted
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
      const msg = { content: 'Something broke on my end. Try again in a sec, and if it keeps happening, tell an officer.', flags: MessageFlags.Ephemeral };
      (i.replied || i.deferred ? i.followUp(msg) : i.reply(msg)).catch(() => {});
    }
  }
});

// New or edited post in the professions channel → update that person's professions.
const professions = require('./professions');
const onProfessionPost = async (message) => {
  try {
    if (message.partial) message = await message.fetch();
    professions.onPost(message);
  } catch (e) {
    console.error('Reading a professions post failed:', e.message);
  }
};
client.on(Events.MessageCreate, onProfessionPost);
client.on(Events.MessageUpdate, (_old, message) => onProfessionPost(message));

// Crafting orders forum: someone's own post becomes an order; deleting an order post cancels it.
const commissions = require('./commissions');
client.on(Events.ThreadCreate, (thread, newlyCreated) => {
  commissions.onThreadCreate(thread, newlyCreated).catch((e) => console.error('Reading a new order post failed:', e.message));
});
client.on(Events.ThreadDelete, (thread) => {
  commissions.onThreadDelete(thread).catch((e) => console.error('Cleanup after a deleted order post failed:', e.message));
});

// Someone deleted a signup post → cancel that raid and remove its Discord event, instead of leaving a ghost behind.
client.on(Events.MessageDelete, async (message) => {
  try {
    const raid = raids.byMessage(message.id);
    if (raid && isLive(raid)) await dropRaid(client, raid, 'its signup post was deleted');
  } catch (e) {
    console.error('Cleanup after a deleted post failed:', e);
  }
});

process.on('unhandledRejection', (e) => console.error('Unhandled error:', e));
