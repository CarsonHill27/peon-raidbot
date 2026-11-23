// The guild bank wishlist, start to finish, against a pretend Discord.
process.env.DB_PATH = ':memory:';
const assert = require('assert');
const { makeWorld, check } = require('./fake');
const { handle } = require('../src/handlers');
const { chars, settings } = require('../src/db');
const co = require('../src/commissions');
const wl = require('../src/wishlist');
const { amount } = require('../src/handlers/wishlist');

const w = makeWorld();
const run = async (kind, user, spec) => { const i = w.interaction(kind, user, spec); await handle(i); return i; };
const G = 'G1';
const now = () => Math.floor(Date.now() / 1000);

(async () => {
  chars.upsert(G, 'logan', { name: 'Logan', cls: 'Mage', spec: 'Frost', role: 'ranged' });
  co.start(w.client);
  const forum = w.forum('orders');
  await run('command', 'boss', { command: 'setup', sub: 'commissions', admin: true, opts: { forum: 'orders' } });
  const post = forum.posts.find((p) => p.id === settings.get(G).wishlist_post_id);
  assert.ok(post && post.name === '🧺 Guild bank wishlist', 'setting up the forum also makes the wishlist post');
  assert.deepStrictEqual(post.appliedTags, [forum.availableTags.find((t) => t.name === 'Wishlist').id]);
  const board = () => post.sent[0].payload;
  assert.deepStrictEqual(board().components[0].components.map((b) => b.label), ['Add to my list', 'I put some in', 'My list']);
  assert.ok(board().embeds[0].description.includes('Nobody needs anything right now'));
  await co.updateBoard(G);
  const orderBoard = forum.posts.find((p) => p.id === settings.get(G).orders_board_id);
  assert.ok(orderBoard.sent[0].payload.embeds[0].description.includes(`[guild bank wishlist](https://discord.com/channels/G1/${post.id})`), 'the order board links the wishlist');

  // ---- Logan needs runecloth for Tailoring ----
  let i = await run('button', 'logan', { customId: 'wl:add' });
  assert.strictEqual(i.modal.custom_id, 'wl:new');
  i = await run('modal', 'logan', { customId: 'wl:new', fields: { item: 'Runecloth', amount: 'lots', note: '' } });
  assert.ok(i.text().includes("isn't an amount"));
  i = await run('modal', 'logan', { customId: 'wl:new', fields: { item: ' Runecloth ', amount: '400', note: 'leveling Tailoring 260→300' } });
  assert.ok(i.text().includes('Added **Runecloth** — 0/400'));
  await run('modal', 'logan', { customId: 'wl:new', fields: { item: 'Mageweave Cloth', amount: '', note: '' } });
  await wl.update(G);
  let d = board().embeds[0].description;
  assert.ok(d.includes('**Logan** <@logan>') && d.includes('**Runecloth** — 0/400 ▱▱▱▱▱▱▱▱ · *leveling Tailoring 260→300*') && d.includes('**Mageweave Cloth** — any amount helps'), d);
  assert.deepStrictEqual(board().allowedMentions, { parse: [] }, 'the list never pings');
  // same name again = update the amount, not a second line
  await run('modal', 'logan', { customId: 'wl:new', fields: { item: 'runecloth', amount: '300', note: '' } });
  assert.strictEqual(wl.wants.mine(G, 'logan').length, 2);
  assert.strictEqual(wl.wants.mine(G, 'logan')[0].need, 300);
  assert.strictEqual(wl.wants.mine(G, 'logan')[0].note, 'leveling Tailoring 260→300', 'note kept when left blank');

  // ---- Zillux drops some in the bank ----
  assert.ok((await run('button', 'logan', { customId: 'wl:give' })).text().includes('Nobody else needs anything'), 'you can\'t fill your own request');
  i = await run('button', 'zillux', { customId: 'wl:give' });
  const opts = i.out[0].components[0].components[0].options;
  assert.deepStrictEqual(opts.map((o) => o.label), ['Runecloth — Logan', 'Mageweave Cloth — Logan']);
  assert.strictEqual(opts[0].description, '0 of 300 so far');
  const rid = opts[0].value;
  i = await run('select', 'zillux', { customId: 'wl:pick', values: [rid] });
  assert.ok(i.modal.custom_id === `wl:gave:${rid}` && i.modal.components[0].components[0].placeholder === '300 still needed');
  assert.ok((await run('modal', 'zillux', { customId: `wl:gave:${rid}`, fields: { n: 'some' } })).text().includes("isn't a number"));
  i = await run('modal', 'zillux', { customId: `wl:gave:${rid}`, fields: { n: '120' } });
  assert.ok(i.text().includes('Logged **120 Runecloth** for <@logan> — 120/300'));
  const note = post.sent.at(-1).payload;
  assert.strictEqual(note.content, '🏦 <@zillux> put **120 Runecloth** in the guild bank for <@logan> — 120/300.');
  assert.deepStrictEqual(note.allowedMentions, { users: ['logan'] }, 'only the person who asked gets pinged');
  await wl.update(G);
  assert.ok(board().embeds[0].description.includes('120/300 ▰▰▰▱▱▱▱▱'));
  // filling it takes it off the list
  i = await run('modal', 'zillux', { customId: `wl:gave:${rid}`, fields: { n: '200' } });
  assert.ok(i.text().includes('that fills it'));
  assert.ok(post.sent.at(-1).payload.content.endsWith('— 300/300. That\'s all of it! ✅'));
  await wl.update(G);
  assert.ok(!board().embeds[0].description.includes('Runecloth'));
  assert.ok((await run('modal', 'zillux', { customId: `wl:gave:${rid}`, fields: { n: '5' } })).text().includes('filled or taken down'));

  // ---- My list: take things off ----
  i = await run('button', 'logan', { customId: 'wl:mine' });
  assert.ok(i.out[0].content.includes('**Mageweave Cloth** — any amount helps'));
  const mid = i.out[0].components[0].components[0].options[0].value;
  assert.ok((await run('select', 'zillux', { customId: 'wl:rm', values: [mid] })).text().includes('only take things off your own'));
  i = await run('select', 'logan', { customId: 'wl:rm', values: [mid] });
  assert.ok(i.out[0].content.includes('Took **Mageweave Cloth** off'));
  assert.strictEqual(wl.wants.mine(G, 'logan').length, 0);

  // ---- old requests clear themselves; a person can't flood it ----
  await run('modal', 'logan', { customId: 'wl:new', fields: { item: 'Black Lotus', amount: '2', note: '' } });
  wl.tick(now() + 29 * 86400);
  assert.strictEqual(wl.wants.mine(G, 'logan').length, 1);
  wl.tick(now() + 31 * 86400);
  assert.strictEqual(wl.wants.mine(G, 'logan').length, 0, 'gone after 30 days without an update');
  for (let n = 0; n < wl.MAX_PER_PERSON; n++) await run('modal', 'logan', { customId: 'wl:new', fields: { item: `Thing ${n}`, amount: '10', note: '' } });
  assert.ok((await run('modal', 'logan', { customId: 'wl:new', fields: { item: 'One more', amount: '', note: '' } })).text().includes('take something off'));
  assert.ok((await run('modal', 'logan', { customId: 'wl:new', fields: { item: 'Thing 3', amount: '5', note: '' } })).text().includes('Updated'), 'updating still works at the cap');

  // ---- a busy list still fits, and amounts people type ----
  for (let n = 0; n < 30; n++) for (let k = 0; k < 6; k++) wl.wants.add({ g: G, u: `u${n}`, item: `Some rather long material name ${k}`, need: 1000, note: 'leveling something to 300 before the weekend' });
  check(wl.boardMessage(G), 'busy wishlist');
  assert.deepStrictEqual(['400', '1,000', '2k', '0', 'abc', '999999'].map(amount), [400, 1000, 2000, null, null, null]);

  console.log('✅ guild bank wishlist works start to finish');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
