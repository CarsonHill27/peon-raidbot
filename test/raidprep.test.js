// Raid guide and consumables: every raid and every class/spec renders within Discord's limits, links are right,
// and the buttons pick the right list for your character.
process.env.DB_PATH = ':memory:';
const assert = require('assert');
const { makeWorld, check } = require('./fake');
const { handle } = require('../src/handlers');
const { chars, raids } = require('../src/db');
const config = require('../src/config');
const info = require('../src/raidinfo');
const cons = require('../src/consumes');
const prep = require('../src/handlers/raidprep');

const w = makeWorld();
const run = async (kind, user, spec) => { const i = w.interaction(kind, user, spec); await handle(i); return i; };
const G = 'G1';

(async () => {
  // every raid guide fits, and covers what we know
  for (const kind of Object.keys(info)) check(prep.guideMessage(kind), `guide ${kind}`);
  const bd = prep.guideMessage('barrow').embeds[0].toJSON();
  assert.ok(bd.description.includes('**10 players**') && bd.description.includes('Brooch of the Wardens'));
  assert.ok(bd.fields.some((f) => f.name === '⚔️ Behind the Brooch door' && f.value.includes('Sonya Darkhallow')));
  assert.ok(bd.fields.find((f) => f.name === '🚪 Getting there').value.includes('/way 51.0 47.0'));
  const hj = prep.guideMessage('hyjal').embeds[0].toJSON();
  assert.strictEqual(hj.fields.filter((f) => f.name.startsWith('⚔️')).reduce((n, f) => n + f.value.split('\n').filter((l) => l.startsWith('• ')).length, 0), 13, 'all 13 Hyjal bosses');
  // every raid preset has a guide
  for (const k of Object.keys(config.raids)) assert.ok(info[k], `guide for ${k}`);

  // every build: each item has a link, it fits, and every class/spec maps to a list
  for (const key of Object.keys(cons.builds)) {
    const m = prep.consumesMessage(G, key);
    check(m, `consumes ${key}`);
    const e = m.embeds[0].toJSON();
    assert.ok(e.fields.length >= 4, key);
    for (const f of e.fields) for (const line of f.value.split('\n').filter((l) => l.startsWith('• '))) assert.ok(line.includes('](https://www.wowhead.com/forever/search?q='), `${key}: ${line}`);
  }
  for (const [cls, c] of Object.entries(config.classes)) for (const [spec, roles] of Object.entries(c.specs)) for (const role of roles) {
    assert.ok(cons.builds[cons.buildFor(cls, spec, role)], `${spec} ${cls} (${role}) has a list`);
  }
  assert.strictEqual(cons.buildFor('Druid', 'Feral', 'tank'), 'druid_bear');
  assert.strictEqual(cons.buildFor('Shaman', 'Enhancement', 'melee'), 'shaman_enh');
  const lock = prep.consumesMessage(G, 'warlock').embeds[0].toJSON();
  assert.ok(lock.fields.find((f) => f.name === '🗡️ Weapon').value.includes('[Major Spellstone](https://www.wowhead.com/forever/search?q=Major%20Spellstone) or [Major Firestone]'), 'each "or" item gets its own link');
  assert.ok(prep.consumesMessage(G, 'priest_heal').embeds[0].toJSON().fields[0].value.includes('-# In Hyjal & Barrow: [Natural Flask of Aggression]'));

  // buttons on a raid post
  chars.upsert(G, 'yumi', { name: 'YumiZumi', cls: 'Shaman', spec: 'Restoration', role: 'healer' });
  let i = await run('command', 'boss', { command: 'raid', sub: 'create', admin: true, opts: { raid: 'barrow', when: 'sunday whenever' } });
  const r = raids.upcoming(G).find((x) => x.kind === 'barrow');
  i = await run('button', 'yumi', { customId: `rg:${r.id}` });
  assert.ok(i.out[0].embeds[0].title === '📖 Barrow Deeps' && i.out[0].ephemeral !== false);
  i = await run('button', 'yumi', { customId: `cs:${r.id}` });
  assert.ok(i.out[0].embeds[0].title.startsWith('🧪 Shaman — Restoration') && i.out[0].embeds[0].description.includes('For **YumiZumi**'), 'their own class/spec');
  i = await run('select', 'yumi', { customId: 'cs:pick', values: ['warrior_tank'] });
  assert.ok(i.out[0].embeds[0].title.startsWith('🧪 Warrior — Protection'));
  i = await run('button', 'nochar', { customId: `cs:${r.id}` });
  assert.ok(i.out[0].content.includes('pick your class and spec'));

  // commands
  i = await run('command', 'yumi', { command: 'consumes', opts: {} });
  assert.ok(i.out[0].embeds[0].title.startsWith('🧪 Shaman — Restoration'));
  i = await run('command', 'yumi', { command: 'consumes', opts: { build: 'mage', share: true } });
  assert.ok(i.out[0].embeds[0].title.startsWith('🧪 Mage') && !i.out[0].components?.length, 'shared posts have no menu');
  i = await run('command', 'nochar', { command: 'consumes', opts: {} });
  assert.ok(i.text().includes('Pick a class and spec'));
  i = await run('command', 'yumi', { command: 'raidguide', opts: { raid: 'hyjal' } });
  assert.strictEqual(i.out[0].embeds[0].title, '📖 Hyjal Summit');

  // ---- the Level 60 role ----
  const l60 = require('../src/level60');
  chars.upsert(G, 'carson', { name: 'Carsonchills', cls: 'Shaman', spec: 'Restoration', role: 'healer' });
  chars.upsert(G, 'lowbie', { name: 'Lowbie', cls: 'Mage', spec: 'Frost', role: 'ranged' });
  chars.setLevels(G, 'carson', chars.main(G, 'carson').id, { level: 60, skills: {} });
  w.client.guilds = { cache: new Map([[G, w.guild]]) };
  await l60.start(w.client);
  const role = l60.roleIn(w.guild);
  assert.ok(role && role.name === 'Level 60', 'created on startup');
  const has = (u) => w.interaction('button', u, { customId: 'x' }).member.roles.cache.has(role.id);
  assert.ok(has('carson') && !has('lowbie'), 'everyone already at 60 gets it');
  // reaching 60 through the roster's Levels form gives it, with a ding
  const lowId = chars.main(G, 'lowbie').id;
  i = await run('modal', 'lowbie', { customId: `rs:lv:${lowId}`, fields: { level: '59' } });
  assert.ok(!has('lowbie'));
  i = await run('modal', 'lowbie', { customId: `rs:lv:${lowId}`, fields: { level: '60' } });
  assert.ok(has('lowbie') && i.out.at(-1).content.includes('Ding! You\'ve got the **Level 60** role'), JSON.stringify(i.out.at(-1)));
  i = await run('modal', 'lowbie', { customId: `rs:lv:${lowId}`, fields: { level: '60' } });
  assert.ok(!JSON.stringify(i.out).includes('Ding'), 'only dings once');
  await run('modal', 'lowbie', { customId: `rs:lv:${lowId}`, fields: { level: '' } });
  assert.ok(has('lowbie'), 'never taken away — admins can hand it out by hand too');
  // raid posts ping it by default; dungeon runs don't; an explicit role wins
  await run('command', 'boss', { command: 'raid', sub: 'create', admin: true, opts: { raid: 'hyjal', when: 'saturday whenever' } });
  const hj2 = raids.upcoming(G).find((x) => x.kind === 'hyjal');
  assert.strictEqual(hj2.mention_role_id, role.id);
  const post = w.channel(hj2.channel_id).sent.find((m) => m.id === hj2.message_id).payload;
  assert.ok(post.content === `<@&${role.id}> — new signup is up!` && post.allowedMentions.roles[0] === role.id, JSON.stringify(post.content));
  await run('command', 'boss', { command: 'lfg', opts: { dungeon: 'Stratholme', when: 'whenever' } });
  assert.ok(!raids.upcoming(G).find((x) => x.title === 'Stratholme').mention_role_id);
  await run('command', 'boss', { command: 'raid', sub: 'create', admin: true, opts: { raid: 'onyxia', when: 'friday whenever', mention: 'R_OTHER' } });
  assert.strictEqual(raids.upcoming(G).find((x) => x.kind === 'onyxia').mention_role_id, 'R_OTHER');

  console.log('✅ raid guides and consumable lists work');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
