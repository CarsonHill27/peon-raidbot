// Guest passes, for pugs filling a spot. A guest gets the "🎟️ Guest" role and a 🎟️ tag on event cards, and their
// characters stay off the official roster (and don't get the Level 60 role). The role is held while they're signed up
// for something live, plus 24 hours after they grab a pass so they have time to sign up. After that it comes off on
// its own. They stay marked as a guest, so they don't land on the roster later. Officers can make them a member with
// /raid guest … member:true.
//
// The server is open to everyone right now, so the role doesn't unlock channels. If the guild ever locks channels
// to members, give "🎟️ Guest" access to the raid/dungeon channels and the Raid voice channel and it's a real pass.
const { guests, signups, raids } = require('./db');

const ROLE_NAME = '🎟️ Guest';
const GRACE = 24 * 3600; // seconds a fresh pass lasts without any sign-up
const LIVE = new Set(['open', 'locked']);

const roleIn = (guild) => guild?.roles?.cache?.find((r) => r.name === ROLE_NAME) || null;
async function ensureRole(guild) {
  const have = roleIn(guild);
  if (have) return have;
  try {
    return await guild.roles.create({ name: ROLE_NAME, colors: { primaryColor: 0x95a5a6 }, mentionable: false, hoist: false,
      reason: 'Guest passes for pugs (raid bot)' });
  } catch (e) {
    console.warn('Couldn\'t create the Guest role:', e.message);
    return null;
  }
}

const isGuest = (g, u) => guests.is(g, u);
const guestIds = (g) => guests.ids(g);

// Signed up (not absent) for anything live in this server?
const onSomething = (g, u) => raids.live().some((r) => r.guild_id === g && signups.get(r.id, u) && signups.get(r.id, u).status !== 'absent');

async function setRole(guild, u, on) {
  const role = on ? await ensureRole(guild) : roleIn(guild);
  if (!role) { if (!on) guests.setRole(guild.id, u, false); return; }
  try {
    const m = await guild.members.fetch(u);
    if (on) await m.roles.add(role, 'Guest pass'); else await m.roles.remove(role, 'Guest pass ended (no events left)');
    guests.setRole(guild.id, u, on);
  } catch { if (!on) guests.setRole(guild.id, u, false); /* left the server */ }
}

// Hands out a pass (button or officer). Returns the role, or null if the bot couldn't make it.
async function give(guild, u, by) {
  guests.add(guild.id, u, by);
  await setRole(guild, u, true);
  require('./rosterboard').touch(guild.id); // their characters drop off the roster board
  return roleIn(guild);
}

// Officer: "they're in the guild after all". Role off, back on the roster.
async function makeMember(guild, u) {
  const was = guests.remove(guild.id, u);
  const role = roleIn(guild);
  if (role) { try { const m = await guild.members.fetch(u); await m.roles.remove(role, 'Now a guild member'); } catch { /* left */ } }
  require('./rosterboard').touch(guild.id);
  try { await require('./level60').grant(guild, u); } catch { /* fine */ }
  return was;
}

// Every minute (and at startup): role on while the pass is in use, off once it isn't. Only calls Discord on a change.
async function sync(client) {
  const t = Math.floor(Date.now() / 1000);
  for (const row of guests.all()) {
    const want = onSomething(row.guild_id, row.user_id) || t - row.since_ts < GRACE;
    if (want === Boolean(row.has_role)) continue;
    let guild;
    try { guild = await client.guilds.fetch(row.guild_id); } catch { continue; }
    await setRole(guild, row.user_id, want);
  }
}

module.exports = { ROLE_NAME, GRACE, roleIn, ensureRole, isGuest, guestIds, give, makeMember, sync, onSomething, LIVE };
