// The alchemy commission desk, start to finish, against a pretend Discord.
process.env.DB_PATH = ':memory:';
const assert = require('assert');
const { makeWorld, check } = require('./fake');
const { handle } = require('../src/handlers');
const { chars, settings } = require('../src/db');
const prof = require('../src/professions');
const co = require('../src/commissions');

const w = makeWorld();
const run = async (kind, user, spec) => { const i = w.interaction(kind, user, spec); await handle(i); return i; };
const G = 'G1';
const now = () => Math.floor(Date.now() / 1000);

(async () => {
  // Kevin has Alchemy but no character yet (like the real .crabcakes.); Nilly has it on a character; Wind is a customer.
  prof.claims.put(G, 'kevin', '', ['Herbalism', 'Alchemy']);
  chars.upsert(G, 'nilly', { name: 'BogartBingle', cls: 'Warlock', spec: 'Affliction', role: 'ranged' });
  prof.setOn(chars.main(G, 'nilly').id, ['Herbalism', 'Alchemy']);
  chars.upsert(G, 'wind', { name: 'Wind', cls: 'Druid', spec: 'Feral', role: 'tank' });

  // ---- admin puts the board in #commissions ----
  co.start(w.client);
  assert.ok((await run('command', 'wind', { command: 'setup', sub: 'commissions', opts: { channel: 'commissions' } })).text().includes('Only server admins'));
  let i = await run('command', 'boss', { command: 'setup', sub: 'commissions', admin: true, opts: { channel: 'commissions' } });
  assert.ok(i.text().includes('order board is up'));
  const board = () => w.channel('commissions').sent.find((m) => m.id === settings.get(G).commissions_panel_id).payload;
  const refresh = () => co.updateBoard(G);
  assert.deepStrictEqual(board().components[0].components.map((b) => b.label), ['Order', 'My orders', 'Taking orders on/off', 'Used transmute']);
  assert.ok(board().embeds[0].description.includes('<@kevin>') && board().embeds[0].description.includes('**BogartBingle** <@nilly>'));
  assert.ok(board().embeds[0].description.includes('not taking orders'));

  // ---- Kevin switches on; customers can't ----
  assert.ok((await run('button', 'wind', { customId: 'co:avail:Alchemy' })).text().includes('for people with Alchemy'));
  assert.ok((await run('button', 'kevin', { customId: 'co:avail:Alchemy' })).text().includes("taking orders"));
  await refresh();
  assert.ok(board().embeds[0].description.includes('🟢 <@kevin>'));

  // ---- Wind orders 3 Flasks of the Titans by a date ----
  i = await run('button', 'wind', { customId: 'co:order:Alchemy' });
  assert.strictEqual(i.out[0].components.length, 4, 'one dropdown per category');
  assert.ok(i.out[0].components[0].components[0].options.some((o) => o.label === 'Flask of the Titans' && o.description.includes('1200 max health')), 'menu shows what each item does');
  i = await run('select', 'wind', { customId: 'co:item:Alchemy:0', values: ['0'] });
  assert.ok(i.modal && i.modal.title === 'Order: Flask of the Titans' && i.modal.components.length === 4);
  i = await run('modal', 'wind', { customId: i.modal.custom_id, fields: { qty: 'lots', need: '', mats: '', notes: '' } });
  assert.ok(i.text().includes("isn't a number"));
  i = await run('modal', 'wind', { customId: 'co:new:Alchemy:0:0', fields: { qty: '3', need: '12/9', mats: 'bringing all mats', notes: 'mail to Wind pls' } });
  assert.ok(i.text().includes('Order #1 is in: **Flask of the Titans** ×3'));
  let card = w.channel('commissions').sent.at(-1);
  assert.strictEqual(card.payload.content, '<@kevin> — new order!', 'only alchemists taking orders get pinged');
  assert.deepStrictEqual(card.payload.allowedMentions, { users: ['kevin'] });
  assert.ok(card.payload.embeds[0].description.includes('**Need by:** <t:') && card.payload.embeds[0].description.includes('bringing all mats'));
  await refresh();
  assert.ok(board().embeds[0].fields[0].name === '📋 Queue — 1' && board().embeds[0].fields[0].value.includes('Flask of the Titans'));

  // ---- something not on the menu ----
  i = await run('select', 'wind', { customId: 'co:item:Alchemy:3', values: ['__other__'] });
  assert.strictEqual(i.modal.components.length, 5);
  i = await run('modal', 'wind', { customId: i.modal.custom_id, fields: { item: '  Elixir   of the Sages ', qty: '1', need: 'before Ony', mats: '', notes: '' } });
  assert.ok(i.text().includes('**Elixir of the Sages**'));
  assert.strictEqual(co.orders.get(2).need_by_text, 'before Ony', 'free-text "need by" kept as written');

  // ---- working the order ----
  const act = (u, action, id = 1) => run('button', u, { customId: `co:${action}:${id}`, message: card });
  assert.ok((await act('wind', 'accept')).text().includes('Only people with Alchemy'));
  await act('kevin', 'accept');
  assert.ok(card.payload.embeds[0].description.includes('Being made — <@kevin>'));
  assert.ok((await act('nilly', 'accept')).text().includes('already picked'));
  assert.ok((await act('nilly', 'ready')).text().includes('Only whoever is making it'));
  i = await act('kevin', 'ready');
  assert.ok(i.out[1].content.startsWith('<@wind> — your **Flask of the Titans** ×3 is ready!'), 'customer pinged once it\'s ready');
  await refresh();
  assert.ok(board().embeds[0].fields.some((f) => f.name.startsWith('✅ Ready for pickup — 1')));
  await act('wind', 'done');
  assert.strictEqual(co.orders.get(1).status, 'delivered');
  assert.strictEqual(card.payload.components.length, 0, 'closed cards lose their buttons');
  // cancel rules
  const card2 = w.channel('commissions').sent.at(-1);
  assert.ok((await run('button', 'nilly', { customId: 'co:cancel:2', message: card2 })).text().includes('Only whoever ordered'));
  await run('button', 'wind', { customId: 'co:cancel:2', message: card2 });
  assert.strictEqual(co.orders.get(2).status, 'cancelled');
  i = await run('button', 'wind', { customId: 'co:mine:Alchemy' });
  assert.ok(i.out[0].embeds[0].description.includes('delivered') && i.out[0].embeds[0].description.includes('cancelled'));

  // ---- /craft Alchemy goes into the same queue ----
  i = await run('command', 'wind', { command: 'craft', opts: { item: 'Major Healing Potion', profession: 'Alchemy', note: 'x5' } });
  assert.ok(i.text().includes('Order #3 is in: **Major Healing Potion**'));
  assert.strictEqual(co.orders.get(3).notes, 'x5');

  // ---- transmute cooldown with a private heads-up when it's back ----
  i = await run('button', 'kevin', { customId: 'co:cd:Alchemy' });
  assert.ok(i.text().includes('ready again'));
  assert.ok((await run('button', 'kevin', { customId: 'co:cd:Alchemy' })).text().includes('still cooling down'));
  await refresh();
  assert.ok(board().embeds[0].description.includes('Transmute <t:'));
  const dms = [];
  const dm = async (_c, g, u, text) => { dms.push({ u, text }); return true; };
  await co.tick(w.client, now(), dm);
  assert.strictEqual(dms.length, 0, 'not yet');
  await co.tick(w.client, now() + 48 * 3600 + 5, dm);
  assert.deepStrictEqual(dms.map((d) => d.u), ['kevin']);
  await co.tick(w.client, now() + 49 * 3600, dm);
  assert.strictEqual(dms.length, 1, 'only told once');

  // ---- on break: no pings ----
  await run('button', 'kevin', { customId: 'co:avail:Alchemy' });
  await run('modal', 'wind', { customId: 'co:new:Alchemy:2:0', fields: { qty: '2', need: '', mats: '', notes: '' } });
  assert.strictEqual(w.channel('commissions').sent.at(-1).payload.content, undefined);

  // ---- every card and the board fit Discord's limits ----
  for (let n = 0; n < 40; n++) co.orders.create({ guild_id: G, profession: 'Alchemy', item: `Potion number ${n} with a long-ish name`, qty: 20, requester_id: `u${n}`, need_by_text: 'whenever you have time really' });
  check(co.boardMessage(G), 'busy board');
  console.log('✅ alchemy commission desk works start to finish');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
