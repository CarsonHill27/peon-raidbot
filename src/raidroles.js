// Temporary sign-up roles. Everyone signed up for an event gets a pingable role ("📣 Barrow Deeps · Sun 12/21") so
// anyone can reach the whole group with one @mention. People who drop out (or switch to "absent") lose it, and the
// role is deleted once the event is finished or cancelled.
//
// The bot has no Server Members intent, so it can't ask Discord who holds a role. Instead it remembers who it gave the
// role to (raids.squad_given) and works out adds/removals from that. Deleting the role clears it from everyone anyway.
const config = require('./config');
const { raids, signups } = require('./db');

const enabled = () => config.squadRoles?.enabled !== false;
const LIVE = new Set(['open', 'locked']);
const wants = (s) => s.status !== 'absent'; // roster, late, bench, tentative/maybe: all "signed up"
const given = (raid) => (raid.squad_given || '').split(',').filter(Boolean);

// "📣 Barrow Deeps · Sun 12/21" (or "· whenever" for an interest check with no time yet). Discord caps names at 100.
function roleName(raid) {
  let when = 'whenever';
  if (!raid.flexible || raid.flex_day) {
    const ts = raid.flexible ? raid.flex_day : raid.start_ts;
    when = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'numeric', day: 'numeric', timeZone: config.timezone })
      .format(new Date(ts * 1000)).replace(',', '');
  }
  const title = raid.title.length > 70 ? `${raid.title.slice(0, 69)}…` : raid.title;
  return `📣 ${title} · ${when}`;
}

async function guildOf(client, raid) {
  try { return await client.guilds.fetch(raid.guild_id); } catch { return null; }
}
async function findRole(guild, id) {
  if (!id) return null;
  return guild.roles.cache.get(id) || (await guild.roles.fetch?.(id).catch(() => null)) || null;
}

// Deletes the role (finished, cancelled, or the feature was turned off). Safe to call any time.
async function remove(client, raid) {
  if (!raid.squad_role_id) return;
  const guild = await guildOf(client, raid);
  const role = guild && (await findRole(guild, raid.squad_role_id));
  try { await role?.delete?.('Event is over — removing its sign-up role'); } catch (e) { console.warn(`Couldn't delete sign-up role for #${raid.id}:`, e.message); }
  raids.update(raid.id, { squad_role_id: null, squad_given: '' });
}

// Brings the role in line with the sign-ups: creates it on the first sign-up, adds/removes people, renames it if the
// event moved, and deletes it once the event isn't live. Runs after every card refresh, so it's quick when nothing changed.
const running = new Map(); // raid id → promise, so two quick sign-ups don't race each other
function sync(client, raidId) {
  const prev = running.get(raidId) || Promise.resolve();
  const next = prev.then(() => doSync(client, raidId)).catch((e) => console.warn(`Sign-up role sync for #${raidId} failed:`, e.message));
  running.set(raidId, next);
  next.finally(() => { if (running.get(raidId) === next) running.delete(raidId); });
  return next;
}

async function doSync(client, raidId) {
  const raid = raids.get(raidId);
  if (!raid) return;
  if (!enabled() || !LIVE.has(raid.status)) return remove(client, raid);
  const want = [...new Set(signups.forRaid(raid.id).filter(wants).map((s) => s.user_id))];
  const had = given(raid);
  if (!want.length && !raid.squad_role_id) return; // nobody yet: don't make an empty role
  const guild = await guildOf(client, raid);
  if (!guild) return;

  let role = await findRole(guild, raid.squad_role_id);
  let fresh = false;
  if (!role) {
    try {
      role = await guild.roles.create({ name: roleName(raid), colors: { primaryColor: config.squadRoles?.color ?? 0x3498db }, mentionable: true, hoist: false,
        reason: `Sign-up role for event #${raid.id}` });
    } catch (e) {
      console.warn(`Couldn't create a sign-up role for #${raid.id}:`, e.message);
      return;
    }
    fresh = true;
    raids.update(raid.id, { squad_role_id: role.id, squad_given: '' });
    require('./services').refreshRaid(client, raid.id); // redraw the card so it shows the new role to ping
  } else if (role.name !== roleName(raid)) {
    try { await role.setName?.(roleName(raid), 'Event time changed'); } catch { /* keep the old name */ }
  }

  const holding = fresh ? [] : had;
  const keep = new Set(holding);
  for (const u of want.filter((x) => !keep.has(x))) {
    try { const m = await guild.members.fetch(u); await m.roles.add(role, `Signed up for event #${raid.id}`); keep.add(u); } catch { /* left the server */ }
  }
  for (const u of holding.filter((x) => !want.includes(x))) {
    try { const m = await guild.members.fetch(u); await m.roles.remove(role, `Dropped out of event #${raid.id}`); } catch { /* left the server */ }
    keep.delete(u);
  }
  const now = [...keep].sort().join(',');
  if (now !== [...had].sort().join(',') || fresh) raids.update(raid.id, { squad_given: now });
}

// On startup: drop roles left behind by events that ended while the bot was off, then bring live ones up to date.
async function start(client) {
  for (const r of raids.withSquadRole()) if (!LIVE.has(r.status)) await remove(client, r);
  if (enabled()) for (const r of raids.live()) await sync(client, r.id);
}

// "<@&123>" for a live event's role, or null. Used on the card and for the reminder ping.
const mention = (raid) => (enabled() && raid.squad_role_id && LIVE.has(raid.status) ? `<@&${raid.squad_role_id}>` : null);

// Resolves once every pending sync is done (tests, and anything that needs the roles settled first).
const idle = async () => { while (running.size) await Promise.all([...running.values()]); };

module.exports = { sync, remove, start, mention, roleName, wants, idle };
