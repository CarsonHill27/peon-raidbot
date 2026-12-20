// The "Level 60" role: the bot creates it, gives it to anyone with a level-60 character on the roster, and raid posts
// ping it. It only ever adds the role (never takes it away), so admins can also hand it out by hand.
const config = require('./config');
const { chars, guests } = require('./db');

const roleName = () => config.level60RoleName || 'Level 60';
const MAX = 60;
const isSixty = (g, u) => chars.list(g, u).some((c) => (c.level || 0) >= MAX);
const roleIn = (guild) => guild?.roles?.cache?.find((r) => r.name === roleName()) || null;

// Finds the role, creating it if it doesn't exist yet (needs Manage Roles).
async function ensureRole(guild) {
  try { await guild.roles.fetch?.(); } catch { /* use the cache */ }
  const have = roleIn(guild);
  if (have) return have;
  try {
    return await guild.roles.create({ name: roleName(), color: 0xf1c40f, mentionable: true, reason: 'Level 60 role: raid posts ping it' });
  } catch (e) {
    console.warn('Couldn\'t create the Level 60 role:', e.message);
    return null;
  }
}

// Gives the role to someone who has a level-60 character. Returns 'added', 'had', or false.
async function grant(guild, userId) {
  if (!guild || !isSixty(guild.id, userId) || guests.is(guild.id, userId)) return false; // guests don't get raid pings
  const role = await ensureRole(guild);
  if (!role) return false;
  try {
    const member = await guild.members.fetch(userId);
    if (member.roles.cache.has(role.id)) return 'had';
    await member.roles.add(role, 'Has a level-60 character on the roster');
    return 'added';
  } catch {
    return false; // left the server, or the role sits above the bot's own role
  }
}

// On startup: make sure the role exists and everyone already at 60 has it.
async function start(client) {
  for (const guild of client.guilds?.cache?.values?.() || []) {
    if (!(await ensureRole(guild))) continue;
    const users = [...new Set(chars.all(guild.id).filter((c) => (c.level || 0) >= MAX).map((c) => c.user_id))];
    for (const u of users) await grant(guild, u);
  }
}

module.exports = { roleName, roleIn, ensureRole, grant, start, MAX };
