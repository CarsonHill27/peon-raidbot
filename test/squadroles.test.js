// Temporary sign-up roles: everyone signed up gets a pingable role, dropping out takes it away, the reminder pings it,
// and it's deleted when the event finishes or is cancelled (or on startup, if it ended while the bot was off).
process.env.DB_PATH = ':memory:';
const assert = require('assert');
const { makeWorld } = require('./fake');
const { handle } = require('../src/handlers');
const { chars, raids, signups } = require('../src/db');
const scheduler = require('../src/scheduler');
const squad = require('../src/raidroles');

const w = makeWorld();
const run = async (kind, user, spec) => { const i = w.interaction(kind, user, spec); await handle(i); return i; };
const cmd = (user, command, sub, opts = {}, extra = {}) => run('command', user, { command, sub, opts, ...extra });
const officer = (command, sub, opts = {}) => cmd('lead', command, sub, opts, { admin: true });
const press = async (user, customId) => {
  const r = raids.get(Number(customId.split(':')[1]));
  const message = r?.message_id ? w.channel(r.channel_id).sent.find((m) => m.id === r.message_id) : undefined;
  const i = await run('button', user, { customId, message });
  await squad.idle();
  return i;
};
const has = (u, roleId) => w.user(u).member.roles.cache.has(roleId);
const card = (raid) => w.channel(raid.channel_id).sent.find((m) => m.id === raid.message_id).payload;
const desc = (raid) => card(raids.get(raid.id)).embeds[0].description;

(async () => {
  const G = 'G1';
  chars.upsert(G, 'lead', { name: 'Lead', cls: 'Warrior', spec: 'Protection', role: 'tank' });
  chars.upsert(G, 'yumi', { name: 'YumiZumi', cls: 'Shaman', spec: 'Restoration', role: 'healer' });
  chars.upsert(G, 'logan', { name: 'Logan', cls: 'Mage', spec: 'Frost', role: 'ranged' });
  chars.upsert(G, 'boom', { name: 'Boom', cls: 'Rogue', spec: 'Combat', role: 'melee' });

  // ---- a raid: the role appears with the first sign-up ----
  await officer('raid', 'create', { raid: 'barrow', when: 'sunday 8pm' });
  await squad.idle();
  const raid = raids.upcoming(G).find((r) => r.kind === 'barrow');
  assert.strictEqual(raids.get(raid.id).squad_role_id, null, 'no empty role before anyone signs up');
  await press('lead', `su:${raid.id}:confirmed`);
  const before = raids.get(raid.id);
  assert.ok(before.squad_role_id, 'role made with the first sign-up');
  const roleId = before.squad_role_id;
  const role = w.guild.roles.cache.get(roleId);
  assert.ok(role.name.startsWith('📣 Barrow Deeps · Sun '), role.name);
  assert.ok(role.mentionable === true, 'anyone can ping it');
  assert.ok(has('lead', roleId));
  assert.ok(desc(raid).includes(`📣 Ping everyone signed up: <@&${roleId}>`), 'the card shows the role to ping');

  await press('yumi', `su:${raid.id}:confirmed`);
  await press('logan', `su:${raid.id}:tentative`);
  await press('boom', `su:${raid.id}:absent`);
  assert.ok(has('yumi', roleId) && has('logan', roleId), 'roster + tentative get it');
  assert.ok(!has('boom', roleId), 'absent doesn\'t');
  assert.deepStrictEqual(raids.get(raid.id).squad_given.split(',').sort(), ['lead', 'logan', 'yumi']);

  // dropping out takes it away; switching to absent too
  await press('yumi', `leave:${raid.id}`);
  assert.ok(!has('yumi', roleId), 'Remove me → role gone');
  await press('logan', `su:${raid.id}:absent`);
  assert.ok(!has('logan', roleId), 'absent → role gone');
  await press('logan', `su:${raid.id}:confirmed`);
  assert.ok(has('logan', roleId), 'back in → role back');
  assert.strictEqual(w.guild.roles.cache.filter((r) => r.name.startsWith('📣')).size, 1, 'still one role, not a new one each time');

  // an officer adding someone by command (no card redraw from a button) is caught by the timer
  await officer('raid', 'add', { raid: raid.id, user: 'boom', as: 'confirmed' });
  await scheduler.tick(w.client);
  await squad.idle();
  assert.ok(has('boom', roleId), 'the timer catches command changes');

  // someone deletes the role by hand → it's made again and handed back out
  await role.delete();
  await scheduler.tick(w.client);
  await squad.idle();
  const remade = raids.get(raid.id).squad_role_id;
  assert.ok(remade && remade !== roleId && has('lead', remade) && has('logan', remade) && has('boom', remade), 'remade after a manual delete');

  // the 15-min reminder pings the role once instead of every name
  const r2 = raids.get(raid.id);
  raids.update(raid.id, { start_ts: Math.floor(Date.now() / 1000) + 10 * 60 });
  await scheduler.tick(w.client);
  await squad.idle();
  const chat = w.channel(r2.thread_id || r2.channel_id).sent.map((m) => m.payload?.content || m.payload || '').filter((t) => typeof t === 'string' && t.includes('⏰'));
  assert.ok(chat.length && chat.at(-1).includes(`<@&${remade}>`) && !chat.at(-1).includes('<@lead>'), chat.at(-1));
  assert.ok(w.guild.roles.cache.get(remade).name.includes('·'), 'renamed for the new time (still a day label)');

  // ---- finishing deletes it ----
  await officer('raid', 'finish', { raid: raid.id });
  await squad.idle();
  assert.ok(!w.guild.roles.cache.has(remade) && !has('lead', remade), 'role deleted when the raid is over');
  assert.strictEqual(raids.get(raid.id).squad_role_id, null);
  assert.ok(!desc(raid).includes('📣 Ping'), 'finished card drops the ping line');

  // ---- a casual event: going + maybe get it; cancelling deletes it ----
  await officer('event', 'create', { title: 'Fishing derby', when: 'saturday 3pm' }).catch(() => null);
  let ev = raids.upcoming(G).find((r) => r.kind === 'casual');
  if (!ev) { // fall back to /raid create custom if there's no /event command in this build
    await officer('raid', 'create', { raid: 'custom', when: 'saturday 3pm', title: 'Fishing derby' });
    ev = raids.upcoming(G).find((r) => r.title === 'Fishing derby');
  }
  await press('yumi', `su:${ev.id}:confirmed`);
  await press('boom', `su:${ev.id}:tentative`);
  const evRole = raids.get(ev.id).squad_role_id;
  assert.ok(evRole && has('yumi', evRole) && has('boom', evRole));
  assert.ok(w.guild.roles.cache.get(evRole).name.startsWith('📣 Fishing derby · Sat '));
  await officer('raid', 'cancel', { raid: ev.id });
  await squad.idle();
  assert.ok(!w.guild.roles.cache.has(evRole), 'cancelled → role deleted');

  // ---- a role left behind while the bot was off is cleaned up on startup ----
  await officer('raid', 'create', { raid: 'onyxia', when: 'friday 9pm' });
  await squad.idle();
  const ony = raids.upcoming(G).find((r) => r.kind === 'onyxia');
  await press('yumi', `su:${ony.id}:confirmed`);
  const onyRole = raids.get(ony.id).squad_role_id;
  assert.ok(onyRole);
  raids.update(ony.id, { status: 'done' }); // as if it finished while the bot was down
  await squad.start(w.client);
  assert.ok(!w.guild.roles.cache.has(onyRole), 'stale role deleted on startup');

  // names: "whenever" posts and long titles
  assert.strictEqual(squad.roleName({ title: 'Scholomance', flexible: 1, flex_day: null }), '📣 Scholomance · whenever');
  assert.ok(squad.roleName({ title: 'x'.repeat(200), flexible: 0, start_ts: 1766358000 }).length <= 100);

  console.log('✅ sign-up roles work start to finish (give, take, ping, rename, delete)');
})().catch((e) => { console.error(e); process.exit(1); });
