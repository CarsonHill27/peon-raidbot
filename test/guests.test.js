// Guest passes: a pug grabs a pass from the card, shows with 🎟️, stays off the roster and the Level 60 role, and the
// Guest role comes off once their last event is over (or 24h with no sign-up). Officers can hand one out or make a
// guest a full member.
process.env.DB_PATH = ':memory:';
const assert = require('assert');
const { makeWorld } = require('./fake');
const { handle } = require('../src/handlers');
const { chars, raids, guests, db } = require('../src/db');
const scheduler = require('../src/scheduler');
const squad = require('../src/raidroles');
const gp = require('../src/guests');
const rosterboard = require('../src/rosterboard');
const level60 = require('../src/level60');

const w = makeWorld();
const run = async (kind, user, spec) => { const i = w.interaction(kind, user, spec); await handle(i); await squad.idle(); return i; };
const officer = (command, sub, opts = {}) => run('command', 'lead', { command, sub, opts, admin: true });
const cardOf = (id) => { const r = raids.get(id); return w.channel(r.channel_id).sent.find((m) => m.id === r.message_id); };
const press = (user, customId) => run('button', user, { customId, message: cardOf(Number(customId.split(':')[1])) });
const role = () => gp.roleIn(w.guild);
const hasPass = (u) => Boolean(role() && w.user(u).member.roles.cache.has(role().id));
const buttons = (p) => p.components.flatMap((r) => (r.toJSON ? r.toJSON() : r).components.map((c) => c.custom_id));

(async () => {
  const G = 'G1';
  chars.upsert(G, 'lead', { name: 'Lead', cls: 'Warrior', spec: 'Protection', role: 'tank' });
  chars.upsert(G, 'yumi', { name: 'YumiZumi', cls: 'Shaman', spec: 'Restoration', role: 'healer' });

  const sixty = (u) => { const c = chars.list(G, u)[0]; chars.setLevels(G, u, c.id, { level: 60 }); };
  sixty('lead'); sixty('yumi');
  await officer('raid', 'create', { raid: 'barrow', when: 'sunday 8pm' });
  await officer('raid', 'create', { raid: 'custom', when: 'saturday 3pm', title: 'Strat run' });
  const raid = raids.upcoming(G).find((r) => r.kind === 'barrow');
  const dungeon = raids.upcoming(G).find((r) => r.title === 'Strat run');

  // the button is on raid cards (guide row) and dungeon cards
  assert.ok(buttons(cardOf(raid.id).payload).includes(`gp:${raid.id}`), 'raid card has Guest pass');
  assert.ok(buttons(cardOf(dungeon.id).payload).includes(`gp:${dungeon.id}`), 'dungeon card has Guest pass');
  for (const p of [cardOf(raid.id).payload, cardOf(dungeon.id).payload]) for (const r of p.components) assert.ok((r.toJSON ? r.toJSON() : r).components.length <= 5);

  // ---- a brand-new pug: pass straight away ----
  let i = await press('pug', `gp:${raid.id}`);
  assert.ok(/Welcome! You've got a guest pass/.test(i.text()) && /Sign Up/.test(i.text()), i.text());
  assert.ok(role() && role().name === '🎟️ Guest' && hasPass('pug'), 'role made and given');
  assert.ok(gp.isGuest(G, 'pug'));

  // they make a character and sign up: 🎟️ on the card, off the roster board, no Level 60 role
  chars.upsert(G, 'pug', { name: 'Randompally', cls: 'Paladin', spec: 'Holy', role: 'healer' });
  sixty('pug');
  await press('pug', `su:${raid.id}:confirmed`);
  const heal = (e => (e.toJSON ? e.toJSON() : e))(cardOf(raid.id).payload.embeds[0]).fields.find((f) => f.name.startsWith('💚') || /Healers/.test(f.name));
  assert.ok(/Randompally 🎟️/.test(heal.value), heal.value);
  const board = JSON.stringify(rosterboard.boardMessage(G));
  assert.ok(!board.includes('Randompally') && board.includes('YumiZumi'), 'guest kept off the roster board');
  assert.strictEqual(await level60.grant(w.guild, 'pug'), false, 'guests don\'t get the Level 60 raid-ping role');
  assert.ok(['added', 'had'].includes(await level60.grant(w.guild, 'yumi')));

  // ---- a guild member pressing it gets asked first ----
  i = await press('yumi', `gp:${raid.id}`);
  assert.ok(/already on the \*\*<peon>\*\* roster/.test(i.text()) && !gp.isGuest(G, 'yumi'), 'members are asked first');
  assert.ok(JSON.stringify(i.out[0].components).includes(`gpy:${raid.id}`));

  // ---- the role stays while they're signed up, even after 24h ----
  db.prepare('UPDATE guests SET since_ts = since_ts - 90000').run();
  await scheduler.tick(w.client);
  assert.ok(hasPass('pug'), 'still signed up → keeps the pass');

  // raid finishes → nothing live left → role comes off; still a guest (stays off the roster)
  await officer('raid', 'finish', { raid: raid.id });
  await scheduler.tick(w.client);
  assert.ok(!hasPass('pug'), 'role off once their last event is over');
  assert.ok(gp.isGuest(G, 'pug') && !JSON.stringify(rosterboard.boardMessage(G)).includes('Randompally'), 'still kept off the roster');

  // next time: press again → role back, and signed up for the dungeon it stays
  await press('pug', `gp:${dungeon.id}`);
  assert.ok(hasPass('pug'), 'pass renewed');
  await press('pug', `su:${dungeon.id}:confirmed`);
  db.prepare('UPDATE guests SET since_ts = since_ts - 90000').run();
  await scheduler.tick(w.client);
  assert.ok(hasPass('pug'));
  await press('pug', `leave:${dungeon.id}`);
  await scheduler.tick(w.client);
  assert.ok(!hasPass('pug'), 'dropping out of the last event (and the 24h ran out) → role off');

  // ---- a pass with no sign-up lasts 24 hours ----
  await press('drifter', `gp:${dungeon.id}`);
  assert.ok(hasPass('drifter'));
  await scheduler.tick(w.client);
  assert.ok(hasPass('drifter'), 'fresh pass kept without a sign-up');
  db.prepare("UPDATE guests SET since_ts = since_ts - 90000 WHERE user_id='drifter'").run();
  await scheduler.tick(w.client);
  assert.ok(!hasPass('drifter'), '24h with no sign-up → role off');

  // ---- officers ----
  i = await run('command', 'yumi', { command: 'raid', sub: 'guest', opts: { user: 'friend' } });
  assert.ok(/Only officers/.test(i.text()));
  i = await officer('raid', 'guest', { user: 'friend' });
  assert.ok(/has a guest pass/.test(i.text()) && hasPass('friend') && gp.isGuest(G, 'friend'));
  i = await officer('raid', 'guest', { user: 'pug', member: true });
  assert.ok(/guild member now/.test(i.text()) && !gp.isGuest(G, 'pug'));
  assert.ok(JSON.stringify(rosterboard.boardMessage(G)).includes('Randompally'), 'member → back on the roster');
  assert.ok(['added', 'had'].includes(await level60.grant(w.guild, 'pug')), 'member → Level 60 role allowed');
  i = await officer('raid', 'guest', { user: 'yumi', member: true });
  assert.ok(/wasn't a guest/.test(i.text()));
  assert.strictEqual(guests.ids(G).size, 2); // drifter + friend

  console.log('✅ guest passes work start to finish (button, 🎟️ tag, roster, role on/off, officers)');
})().catch((e) => { console.error(e); process.exit(1); });
