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
  assert.ok(bd.fields.find((f) => f.name === '🚪 Getting there').value.includes('/way 49.8 47.2'));
  assert.ok(bd.fields.find((f) => f.name === '⚔️ Behind the Brooch door').value.includes('Ravus and Darlissa') && bd.fields.find((f) => f.name === '⚔️ Open from day one').value.includes('Well of Sorrow'));
  assert.ok(bd.footer.text.startsWith('Updated Dec 26'));
  // the secret 9th boss has his own box, and isn't mixed in with the main 8
  assert.ok(bd.fields.some((f) => f.name.includes('Umbrinoth') && f.name.includes('optional') && f.value.includes('resurrection')));
  assert.strictEqual(info.barrow.sections.slice(0, 2).reduce((n, s) => n + s.bosses.length, 0), config.raids.barrow.bosses, 'the main 8');
  const hj = prep.guideMessage('hyjal').embeds[0].toJSON();
  for (const k of ['barrow', 'hyjal', 'onyxia']) for (const f of prep.guideMessage(k).embeds[0].toJSON().fields) assert.ok(!f.value.endsWith('…'), `${k}: "${f.name}" got cut off`);
  assert.strictEqual(hj.fields.filter((f) => f.name.startsWith('⚔️')).reduce((n, f) => n + f.value.split('\n').filter((l) => l.startsWith('• ')).length, 0), 13, 'all 13 Hyjal bosses');
  assert.deepStrictEqual(hj.fields.filter((f) => f.name.startsWith('⚔️')).map((f) => f.name), ['⚔️ Start — The Rootspire', '⚔️ Verdant Labyrinth (east)', '⚔️ Undergrove (north)', '⚔️ Southern Peaks (south)', '⚔️ Finale — back on The Rootspire']);
  assert.ok(JSON.stringify(hj.fields).includes('no longer comes from disenchanting'));
  // live Natural Flask numbers (+30 Stamina, 2%), not the beta's +60 / 4–5%
  const flaskInfo = Object.entries(config.commissions.Alchemy.info).filter(([k]) => k.startsWith('Flask of Natural'));
  assert.ok(flaskInfo.length === 4 && flaskInfo.every(([, v]) => v.startsWith('+30 Stamina') && v.includes('2%')), JSON.stringify(flaskInfo));
  assert.ok(!/60 Stamina/.test(JSON.stringify(info)));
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
  const lock = prep.consumesMessage(G, 'warlock', { tier: 'full' }).embeds[0].toJSON();
  assert.ok(lock.fields.find((f) => f.name === '🗡️ Weapon').value.includes('[Major Spellstone](https://www.wowhead.com/forever/search?q=Major%20Spellstone) or [Major Firestone]'), 'each "or" item gets its own link');
  assert.ok(prep.consumesMessage(G, 'priest_heal', { tier: 'full' }).embeds[0].toJSON().fields[0].value.includes('-# In Hyjal & Barrow: [Flask of Natural Aggression]'));
  // 🏆 full is the default (since Dec 19); 💰 budget: no flasks, every build has a full budget list, nothing pricey sneaks in
  assert.strictEqual(cons.defaultTier, 'full');
  for (const key of Object.keys(cons.builds)) {
    for (const tier of ['budget', 'full']) check(prep.consumesMessage(G, key, { tier }), `consumes ${key} ${tier}`);
    const bud = cons.listFor(key, 'budget');
    assert.ok(cons.listFor(key).flask.length, `${key}: the default list has a flask`);
    assert.ok(!bud.flask.length && !bud.raidFlask, `${key}: no flask on budget`);
    for (const cat of ['elixirs', 'food', 'potions', 'extras']) assert.ok(cons.budget[key][cat]?.length, `${key} budget ${cat}`);
    const all = JSON.stringify(cons.budget[key]);
    for (const pricey of ['Flask', 'Brilliant', 'Major Mana Potion', 'Greater Arcane', 'Major Spellblasting', 'Major Frenzy', 'Elemental Sharpening']) assert.ok(!all.includes(pricey), `${key} budget has ${pricey}`);
  }
  // grindable-but-free stays on budget; raid must-haves get added for that raid
  assert.ok(JSON.stringify(cons.budget.warrior_dps).includes('Juju Power') && JSON.stringify(cons.budget.rogue).includes('Ground Scorpok') && JSON.stringify(cons.budget.warlock).includes('Elixir of Shadow Power'));
  assert.ok(cons.listFor('mage', 'budget', 'onyxia').potions.some((x) => x.startsWith('Greater Fire Protection Potion')) && !cons.listFor('mage', 'budget', 'barrow').potions.some((x) => x.includes('Fire Protection')));
  assert.ok(cons.shoppingList([{ class: 'Mage', spec: 'Fire', role: 'ranged', name: 'A' }], 'budget', 'onyxia').some((x) => x.name === 'Greater Fire Protection Potion' && x.desk === 'Alchemy'));
  const ony = prep.consumesMessage(G, 'mage', { kind: 'onyxia' });
  assert.ok(JSON.stringify(ony.embeds).includes('Greater Fire Protection Potion') && JSON.stringify(ony.embeds).includes('Flask of Supreme Power') && JSON.stringify(ony.components).includes('cs:tier:budget:mage:onyxia'));
  const onyBudget = await run('button', 'yumi', { customId: 'cs:tier:budget:mage:onyxia' });
  assert.ok(JSON.stringify(onyBudget.out[0].embeds).includes('Greater Fire Protection Potion') && !JSON.stringify(onyBudget.out[0].embeds).includes('Flask of Supreme Power'), 'the switch keeps the raid');
  // nothing on any list fights over the same stacking slot (Wowhead's Forever stacking groups)
  const groups = {
    Strength: ['Juju Power', 'Elixir of Greater Strength', 'Elixir of the Grizzly'],
    Agility: ['Elixir of the Mongoose', 'Elixir of Greater Agility', 'Elixir of Cunning'],
    'Attack power': ['Juju Might', 'Winterfall Firewater', 'Distilled Firewater'],
    'Spell power': ['Greater Arcane Elixir', 'Arcane Elixir'],
    Health: ['Elixir of the Phalanx', 'Elixir of Greater Fortitude', 'Elixir of Fortitude', 'Elixir of Lesser Fortitude'],
    Armor: ['Elixir of the Phalanx', 'Elixir of Greater Defense'],
    'Mana regen': ['Greater Mageblood Elixir', 'Mageblood Elixir'],
    Crit: ['Elixir of the Mongoose', 'Elixir of the Grizzly', 'Elixir of the Owl', 'Elixir of Sages', 'Elixir of the Whale'],
    Fire: ['Elixir of Fire Power', 'Elixir of Holy Power'],
  };
  for (const key of Object.keys(cons.builds)) for (const tier of ['budget', 'full']) {
    const l = cons.listFor(key, tier);
    const names = [...l.elixirs, ...l.extras].map((x) => x.replace(/\s*\(.*\)$/, ''));
    for (const [g, members] of Object.entries(groups)) assert.ok(names.filter((n) => members.includes(n)).length <= 1, `${key} ${tier}: two ${g} items`);
  }
  // crit elixir on healers + casters (its own slot); one crit elixir max; no Brilliant oils anywhere (Zandalar rep is locked)
  for (const key of ['priest_heal', 'druid_resto', 'paladin_holy', 'shaman_resto', 'mage']) assert.ok(cons.listFor(key).elixirs.some((x) => x.startsWith('Elixir of the Owl')), `${key}: Owl`);
  for (const key of Object.keys(cons.builds)) for (const tier of ['budget', 'full']) assert.ok(!JSON.stringify(cons.listFor(key, tier)).includes('Brilliant'), `${key} ${tier}: Brilliant oil`);
  assert.ok(!JSON.stringify(config.commissions.Enchanting.menu).includes('Brilliant') && config.commissions.Alchemy.info['Elixir of the Owl']);
  // the "these all stack" note sits at the top of every Elixirs box, both tiers
  for (const key of Object.keys(cons.builds)) for (const tier of ['budget', 'full']) {
    const f = prep.consumesMessage(G, key, { tier }).embeds[0].toJSON().fields.find((x) => x.name === '⚗️ Elixirs');
    assert.ok(f.value.startsWith('✅ **These all stack**'), `${key} ${tier}: stack note`);
  }
  assert.ok(cons.listFor('priest_heal', 'budget').elixirs.some((x) => x.startsWith('Greater Cleric')) && cons.rules[0].includes('stack if they give different stats'));
  assert.ok(prep.consumesMessage(G, 'priest_heal').embeds[0].toJSON().title.includes('🏆 Full'), 'full is the default');
  const bh = prep.consumesMessage(G, 'priest_heal', { tier: 'budget' }).embeds[0].toJSON();
  assert.ok(bh.title.includes('💰 Budget') && bh.description.includes('**No flask**') && bh.fields[0].value.includes('Skip it tonight'));
  assert.ok(bh.fields.find((f) => f.name === '🗡️ Weapon').value.includes('[Lesser Mana Oil]'));

  // buttons on a raid post
  chars.upsert(G, 'yumi', { name: 'YumiZumi', cls: 'Shaman', spec: 'Restoration', role: 'healer' });
  let i = await run('command', 'boss', { command: 'raid', sub: 'create', admin: true, opts: { raid: 'barrow', when: 'sunday whenever' } });
  const r = raids.upcoming(G).find((x) => x.kind === 'barrow');
  i = await run('button', 'yumi', { customId: `rg:${r.id}` });
  assert.ok(i.out[0].embeds[0].title === '📖 Barrow Deeps' && i.out[0].ephemeral !== false);
  i = await run('button', 'yumi', { customId: `cs:${r.id}` });
  assert.ok(i.out[0].embeds[0].title.startsWith('🧪 Shaman — Restoration') && i.out[0].embeds[0].description.includes('For **YumiZumi**'), 'their own class/spec');
  i = await run('select', 'yumi', { customId: 'cs:pick', values: ['warrior_tank'] });
  assert.ok(i.out[0].embeds[0].title.startsWith('🧪 Warrior — Protection') && i.out[0].embeds[0].title.includes('🏆 Full'));
  // the 🏆 / 💰 switch, and the class menu remembers which one you're on
  const sw = i.out[0].components[1].components[0];
  assert.strictEqual(sw.custom_id || sw.customId || sw.data?.custom_id, 'cs:tier:budget:warrior_tank');
  i = await run('button', 'yumi', { customId: 'cs:tier:full:warrior_tank' });
  assert.ok(i.out[0].via === 'update' && i.out[0].embeds[0].title.includes('🏆 Full') && JSON.stringify(i.out[0].embeds).includes('Flask of the Titans'));
  i = await run('select', 'yumi', { customId: 'cs:pick:full', values: ['mage'] });
  assert.ok(i.out[0].embeds[0].title.includes('🏆 Full') && JSON.stringify(i.out[0].embeds).includes('Flask of Supreme Power'));
  i = await run('button', 'yumi', { customId: 'cs:tier:budget:mage' });
  assert.ok(i.out[0].embeds[0].title.includes('💰 Budget') && JSON.stringify(i.out[0].embeds).includes('Arcane Elixir'));
  i = await run('button', 'nochar', { customId: `cs:${r.id}` });
  assert.ok(i.out[0].content.includes('Pick your class and spec'));

  // commands
  i = await run('command', 'yumi', { command: 'consumes', opts: {} });
  assert.ok(i.out[0].embeds[0].title.startsWith('🧪 Shaman — Restoration'));
  assert.ok(i.out[0].embeds[0].title.includes('🏆 Full'), '/consumes opens on full');
  i = await run('command', 'yumi', { command: 'consumes', opts: { build: 'mage', budget: true } });
  assert.ok(i.out[0].embeds[0].title.includes('💰 Budget'));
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
  assert.ok(post.content === `<@&${role.id}> New signup is up!` && post.allowedMentions.roles[0] === role.id, JSON.stringify(post.content));
  await run('command', 'boss', { command: 'lfg', opts: { dungeon: 'Stratholme', when: 'whenever' } });
  assert.ok(!raids.upcoming(G).find((x) => x.title === 'Stratholme').mention_role_id);
  await run('command', 'boss', { command: 'raid', sub: 'create', admin: true, opts: { raid: 'onyxia', when: 'friday whenever', mention: 'R_OTHER' } });
  assert.strictEqual(raids.upcoming(G).find((x) => x.kind === 'onyxia').mention_role_id, 'R_OTHER');

  // ---- the officer shopping list ----
  const co = require('../src/commissions');
  const prof = require('../src/professions');
  co.start(w.client);
  await run('command', 'boss', { command: 'setup', sub: 'commissions', admin: true, opts: { channel: 'commissions' } });
  prof.claims.put(G, 'kevin', '', ['Alchemy']);
  co.crafter.set(G, 'kevin', 'Alchemy', { available: 1 });
  chars.upsert(G, 'tanky', { name: 'Tanky', cls: 'Warrior', spec: 'Protection', role: 'tank' });
  chars.upsert(G, 'magey', { name: 'Magey', cls: 'Mage', spec: 'Fire', role: 'ranged' });
  for (const u of ['yumi', 'tanky', 'magey']) await run('button', u, { customId: `su:${r.id}:confirmed` });
  // the math: grouped, counted, sourced
  const list = cons.shoppingList([{ class: 'Mage', spec: 'Fire', role: 'ranged' }, { class: 'Mage', spec: 'Frost', role: 'ranged', name: 'B' }], 'full');
  const mana = list.find((x) => x.name === 'Major Mana Potion');
  assert.ok(mana && mana.people === 2 && mana.qty === 2 * cons.perNight.potions && mana.desk === 'Alchemy', JSON.stringify(mana));
  assert.ok(list.every((x) => cons.categories.some(([c]) => c === x.cat)));
  assert.ok(list.filter((x) => x.cat === 'flask').length >= 1);
  const cheap = cons.shoppingList([{ class: 'Mage', spec: 'Fire', role: 'ranged', name: 'A' }], 'budget');
  assert.ok(!cheap.some((x) => x.cat === 'flask') && cheap.find((x) => x.name === 'Superior Mana Potion').desk === 'Alchemy' && cheap.find((x) => x.name === 'Wizard Oil').desk === 'Enchanting');
  // the card has the button; only officers can open it
  const card = w.channel(r.channel_id).sent.find((m) => m.id === raids.get(r.id).message_id).payload;
  // Raid-Helper style: Tanks | Healers | DPS side by side (inline), caps in the headings
  const cf = (card.embeds[0].toJSON?.() || card.embeds[0]).fields;
  assert.deepStrictEqual(cf.slice(0, 3).map((f) => [f.name.replace(/ \d+\/\d+$/, ''), f.inline]), [['🛡️ Tanks', true], ['💚 Healers', true], ['⚔️ DPS', true]]);
  assert.ok(/ \d+\/2$/.test(cf[0].name), cf[0].name);
  assert.ok(JSON.stringify(card.components).includes(`"sh:${r.id}"`));
  i = await run('button', 'magey', { customId: `sh:${r.id}` });
  assert.ok(i.text().includes('for officers'), i.text());
  i = await run('button', 'boss', { customId: `sh:${r.id}`, admin: true });
  check(i.out[0], 'shopping list');
  const sl = i.out[0].embeds[0].toJSON?.() || i.out[0].embeds[0];
  assert.ok(sl.title.includes('🏆 Full shopping list') && sl.description.includes('**3** on the roster'), sl.description);
  assert.ok(sl.fields.some((f) => f.name === '🧪 Flasks'), 'the default list has flasks');
  const shopBtns = i.out[0].components[0].components.map((b) => b.custom_id || b.customId || b.data?.custom_id);
  assert.deepStrictEqual(shopBtns, [`sh:post:full:${r.id}`, `sh:order:full:${r.id}`, `sh:mats:full:${r.id}`, `sh:show:budget:${r.id}`]);
  i = await run('button', 'boss', { customId: `sh:show:budget:${r.id}`, admin: true });
  const bl = i.out[0].embeds[0].toJSON?.() || i.out[0].embeds[0];
  assert.ok(i.out[0].via === 'update' && bl.title.includes('💰 Budget') && !bl.fields.some((f) => f.name === '🧪 Flasks'), 'no flasks on budget');
  // 🧺 mats to gather: grouped by gatherer, with where
  i = await run('button', 'boss', { customId: `sh:mats:budget:${r.id}`, admin: true });
  check(i.out[0], 'gather list');
  const gl = i.out[0].embeds[0].toJSON?.() || i.out[0].embeds[0];
  assert.ok(gl.title.startsWith('🧺 Mats to gather') && gl.fields.some((f) => f.name === '🌿 Herbalism') && gl.fields.some((f) => f.name === '🛒 Vendor'), gl.fields.map((f) => f.name).join('|'));
  assert.ok(gl.fields.find((f) => f.name === '🎣 Fishing').value.includes('Stonescale Eel — Azshara, Tanaris and Feralas coasts'), 'the tank\'s Greater Defense needs eels');
  i = await run('button', 'magey', { customId: `sh:mats:budget:${r.id}` });
  assert.ok(i.text().includes('for officers'));
  i = await run('button', 'boss', { customId: `sh:show:full:${r.id}`, admin: true });
  const fl = i.out[0].embeds[0].toJSON?.() || i.out[0].embeds[0];
  assert.ok(i.out[0].via === 'update' && fl.title.includes('🏆 Full') && fl.fields.some((f) => f.name === '🧪 Flasks'));
  assert.ok(sl.fields.some((f) => f.name === '🍖 Food') && sl.fields.some((f) => f.name === '💊 Potions'), sl.fields.map((f) => f.name).join('|'));
  // post it in the channel (no buttons on the public copy)
  i = await run('button', 'boss', { customId: `sh:post:budget:${r.id}`, admin: true });
  const pub = w.channel(i.channelId).sent.at(-1).payload;
  assert.ok((pub.embeds[0].toJSON?.() || pub.embeds[0]).title.includes('Budget shopping list') && !pub.components.length);
  // put it all on the order board: one order per item, no per-order ping, one ping for Kevin
  const before = co.orders.open(G).length;
  i = await run('button', 'boss', { customId: `sh:order:budget:${r.id}`, admin: true });
  const made = co.orders.open(G).filter((o) => (o.notes || '').startsWith(`🧾 Raid #${r.id}`));
  assert.ok(made.length > 3 && co.orders.open(G).length === before + made.length, String(made.length));
  assert.ok(made.every((o) => config.commissions[o.profession]));
  assert.ok(!made.some((o) => /Flask|Brilliant/.test(o.item)), 'budget orders only');
  const sent = w.channel('commissions').sent.map((m) => m.payload);
  assert.strictEqual(sent.filter((p) => (p.content || '').includes('new order')).length, 0, 'no ping per order');
  const heads = sent.filter((p) => (p.content || '').includes('Raid orders for'));
  assert.ok(sent.some((p) => p.embeds?.[0] && (p.embeds[0].toJSON?.() || p.embeds[0]).title?.startsWith('🧺 Mats to gather')), 'gather list posted with the orders');
  assert.ok(heads.length === 1 && heads[0].content.includes('<@kevin>') && heads[0].allowedMentions.users.includes('kevin'), JSON.stringify(heads));
  assert.ok(i.out.at(-1).content.includes(`**${made.length} orders**`), JSON.stringify(i.out.at(-1)));
  i = await run('button', 'boss', { customId: `sh:order:budget:${r.id}`, admin: true });
  assert.ok(i.text().includes('already on the board') && co.orders.open(G).length === before + made.length, 'no doubles');

  // worst case: one of every class/spec signed up — still fits in one message, nothing cut off
  let n = 0;
  for (const [cls, c] of Object.entries(config.classes)) for (const [spec, roles] of Object.entries(c.specs)) {
    const u = `p${n++}`;
    chars.upsert(G, u, { name: `P${n}`, cls, spec, role: roles[0] });
    await run('button', u, { customId: `su:${r.id}:confirmed` });
  }
  for (const tier of ['budget', 'full']) {
    check(prep.shoppingMessage(raids.get(r.id), { tier }), `shopping list ${tier}, every spec`);
    check(prep.gatherMessage(raids.get(r.id), tier), `gather list ${tier}, every spec`);
  }
  // every craftable item on any list has a recipe on file
  const mats = require('../src/mats');
  const allItems = new Set();
  for (const key of Object.keys(cons.builds)) for (const tier of ['budget', 'full']) for (const [cat] of cons.categories) for (const x of cons.listFor(key, tier, 'onyxia')[cat] || []) allItems.add(x.replace(/\s*\(.*\)$/, ''));
  const noRecipe = [...allItems].filter((n) => cons.sourceOf(n).desk && !mats.recipeFor(n));
  assert.deepStrictEqual(noRecipe, [], 'everything on a list has its recipe on file');
  // every item on every order desk that a guild crafter makes has its mats on file
  const deskItems = Object.entries(config.commissions).filter(([d]) => !['Enchanting', 'Fishing'].includes(d)).flatMap(([, d]) => Object.values(d.menu).flat());
  const noDeskRecipe = deskItems.filter((n) => !mats.recipeFor(n) && !n.startsWith('Transmute:'));
  assert.deepStrictEqual(noDeskRecipe, ['Philosopher\'s Stone', 'Goblin Jumper Cables XL', 'Bottomless Bag'], 'desk items without mats on file');
  // natural flask orders get a mats post, and oils count 2 per craft (6 Stonescale Oil for a Titans = 3 eels, not 6)
  assert.ok(mats.orderMatsText('Flask of Natural Precision', 1).includes('Marefoil'));
  assert.strictEqual(mats.matsFor('Flask of the Titans', 1).get('Stonescale Eel'), 3);
  // Dec 22: chili, Shadow Oil and Frost Oil stopped scaling with spell power
  for (const key of Object.keys(cons.builds)) for (const tier of ['budget', 'full']) {
    const l = JSON.stringify(cons.listFor(key, tier));
    assert.ok(!/Shadow Oil|Frost Oil|scales with spell power/.test(l), `${key} ${tier}: old spell power pick`);
    if (['caster', 'healer'].includes(cons.builds[key].role)) assert.ok(!l.includes('Dragonbreath'), `${key} ${tier}: chili`);
  }
  for (const [, [, ms]] of Object.entries(mats.recipes)) for (const [m] of ms) assert.ok(mats.sources[m] || mats.recipes[m], `${m} has a source`);
  const big = prep.shoppingMessage(raids.get(r.id));
  const bigE = big.embeds[0].toJSON?.() || big.embeds[0];
  assert.ok(!JSON.stringify(bigE).includes('more'), 'nothing cut off');
  const items = cons.shoppingList(require('../src/db').signups.forRaid(r.id).filter((x) => x.class && require('../src/roster').isIn(x))).length;
  assert.strictEqual(bigE.fields.reduce((k, f) => k + f.value.split('\n').length, 0), items, `all ${items} items shown`);

  console.log('✅ raid guides and consumable lists work');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
