// Crafting orders (alchemy desk, the orders forum, the archive), start to finish, against a pretend Discord.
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
  assert.ok(board().embeds[0].description.includes('<@kevin>') && board().embeds[0].description.includes('⚪ BogartBingle') && board().embeds[0].description.includes('⚗️ **Alchemy**\n-# '), 'phone-friendly: profession, then people in small text');
  assert.ok(board().embeds[0].description.includes('⚪ <@kevin>'), 'on break until they switch on');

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
  assert.ok(board().embeds[0].fields.some((f) => f.name.startsWith('✅ Ready for pickup (1)')));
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
  assert.ok(board().embeds[0].description.includes('(transmute <t:'));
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

  // ---- the orders forum + archive ----
  prof.setOn(chars.main(G, 'nilly').id, ['Herbalism', 'Alchemy', 'Enchanting']);
  await run('button', 'kevin', { customId: 'co:avail:all' }); // back from break
  i = await run('button', 'nilly', { customId: 'co:avail:all' });
  assert.ok(i.text().includes('taking orders for Alchemy and Enchanting'), 'one switch covers every crafting profession you have');
  const forum = w.forum('orders');
  i = await run('command', 'boss', { command: 'setup', sub: 'commissions', admin: true, opts: { forum: 'orders', archive: 'archive' } });
  assert.ok(i.text().includes('New orders become posts in <#orders>') && i.text().includes('delivered order gets a short record in <#archive>'), i.text());
  const tagNames = forum.availableTags.map((t) => t.name);
  assert.deepStrictEqual(tagNames, ['Alchemy', 'Enchanting', 'Blacksmithing', 'Engineering', 'Leatherworking', 'Tailoring', 'Cooking', 'Fishing', 'Open', 'Being made', 'Ready', 'Delivered', 'Cancelled', 'Wishlist']);
  assert.ok(forum.availableTags.filter((t) => t.moderated).length === 6, 'only the bot sets status tags');
  assert.ok(forum.topic.includes('make a post'));
  await run('command', 'boss', { command: 'setup', sub: 'commissions', admin: true, opts: { forum: 'orders' } });
  assert.strictEqual(forum.availableTags.length, 14, 'running setup again adds nothing twice');
  const tag = (n) => forum.availableTags.find((t) => t.name === n).id;
  const boardPost = forum.posts[0];
  assert.ok(boardPost.name.startsWith('📌') && boardPost.pinned && settings.get(G).orders_board_id === boardPost.id);
  assert.ok(boardPost.sent[0].payload.embeds[0].description.includes('or make a post here: title = what you need, tag the profession'));

  // order from the board → its own forum post
  i = await run('button', 'wind', { customId: 'co:order:any' });
  const deskMenu = i.out[0].components[0].components[0];
  assert.strictEqual(deskMenu.options.length, 8);
  assert.ok(deskMenu.options.find((o) => o.value === 'Enchanting').description.includes('1 taking orders'));
  i = await run('select', 'wind', { customId: 'co:desk', values: ['Enchanting'] });
  assert.strictEqual(i.out[0].via, 'update');
  assert.deepStrictEqual(i.out[0].components.map((r) => r.components[0].placeholder), ['Weapon & off-hand', 'Chest, bracer & gloves', 'Cloak, boots, shield & neck', 'Oils']);
  i = await run('select', 'wind', { customId: 'co:item:Enchanting:1', values: ['0'] });
  assert.strictEqual(i.modal.title, 'Order: Enchant Chest - Greater Stats');
  i = await run('modal', 'wind', { customId: i.modal.custom_id, fields: { qty: '1', need: '', mats: 'have the shards', notes: '' } });
  const post = forum.posts.at(-1);
  assert.ok(i.text().includes('**Enchant Chest - Greater Stats**') && i.text().includes(post.url), i.text());
  assert.strictEqual(post.name, '✨ Enchant Chest - Greater Stats');
  assert.deepStrictEqual(post.appliedTags, [tag('Enchanting'), tag('Open')]);
  assert.strictEqual(post.sent[0].payload.content, '<@nilly> — new order!', 'only enchanters taking orders get pinged');
  assert.ok(post.sent[0].payload.embeds[0].description.includes('+4 to all stats'));
  assert.ok(post.members.list.includes('wind'), 'the customer follows their own post');
  const eid = co.orders.inChannel(post.id)[0].id;
  const press = (u, action, extra = {}) => run('button', u, { customId: `co:${action}:${eid}`, channelId: post.id, message: post.sent[0], ...extra });
  await press('nilly', 'accept');
  assert.deepStrictEqual(post.appliedTags, [tag('Enchanting'), tag('Being made')]);
  assert.ok(post.members.list.includes('nilly'));
  // a quiet week archives the post — buttons still work
  post.archived = true;
  i = await press('nilly', 'ready');
  assert.ok(post.sent[0].payload.embeds[0].description.includes('Ready for pickup'), 'card updated after reopening the post');
  assert.ok(i.out.at(-1).content.startsWith('<@wind> — your **Enchant Chest - Greater Stats** is ready!'));
  assert.deepStrictEqual(post.appliedTags, [tag('Enchanting'), tag('Ready')]);
  await press('wind', 'done');
  assert.ok(post.deleted, 'delivered posts are deleted once they\'re in the archive');
  assert.deepStrictEqual(post.appliedTags, [tag('Enchanting'), tag('Delivered')]);
  const rec = w.channel('archive').sent.at(-1).payload;
  assert.strictEqual(rec.embeds[0].title, '✅ Enchant Chest - Greater Stats');
  assert.ok(rec.embeds[0].description.includes('**For** <@wind> · **made by** <@nilly>') && !rec.embeds[0].description.includes('Order post'), 'no link to a post that\'s gone');
  assert.deepStrictEqual(rec.allowedMentions, { parse: [] }, 'the archive never pings');

  // someone makes their own post with a profession tag → it becomes an order
  const own = await forum.threads.create({ name: 'Major Mana Potion x5', ownerId: 'wind', appliedTags: [tag('Alchemy')], message: { content: 'for MC thursday!' } });
  await co.onThreadCreate(own, true);
  const ownOrder = co.orders.inChannel(own.id)[0];
  assert.ok(ownOrder && ownOrder.item === 'Major Mana Potion' && ownOrder.qty === 5 && ownOrder.requester_id === 'wind' && ownOrder.from_post === 1);
  const ownCard = own.sent.at(-2);
  // …and the second post: what it takes and where to get it
  const ownMats = own.sent.at(-1).payload;
  assert.ok(ownMats.content.startsWith('🧺 **Mats for 5× Major Mana Potion**') && ownMats.content.includes('🌿 **10** Dreamfoil') && ownMats.content.includes('🌿 **5** Icecap — Winterspring') && ownMats.content.includes('🛒 **5** Crystal Vial'), ownMats.content);
  assert.deepStrictEqual(ownMats.allowedMentions, { parse: [] });
  assert.ok(['kevin', 'nilly'].every((u) => ownCard.payload.content.includes(`<@${u}>`)) && ownCard.payload.content.endsWith('— new order!'));
  assert.ok(ownCard.payload.embeds[0].description.includes('Restores 1350–2250 mana') && ownCard.payload.embeds[0].description.includes('details in the post above'));
  assert.deepStrictEqual(own.appliedTags, [tag('Alchemy'), tag('Open')]);
  await co.onThreadCreate(own, true);
  assert.strictEqual(co.orders.inChannel(own.id).length, 1, 'never doubled');
  await co.onThreadCreate(await forum.threads.create({ name: 'raid night?', ownerId: 'bot', message: { content: 'x' } }), true);
  assert.strictEqual(co.orders.inChannel(forum.posts.at(-1).id).length, 0, 'the bot\'s own posts are left alone');

  // …without a tag: the bot asks which crafter
  const bare = await forum.threads.create({ name: '2 Runecloth Bags', ownerId: 'wind', message: { content: 'please' } });
  await co.onThreadCreate(bare, true);
  const picker = bare.sent.at(-1);
  assert.strictEqual(picker.payload.components[0].components[0].custom_id, `co:adopt:${bare.id}`);
  assert.ok((await run('select', 'nilly', { customId: `co:adopt:${bare.id}`, values: ['Tailoring'], channelId: bare.id, message: picker })).text().includes('Only whoever made the post'));
  await run('select', 'wind', { customId: `co:adopt:${bare.id}`, values: ['Tailoring'], channelId: bare.id, message: picker });
  const bagOrder = co.orders.inChannel(bare.id)[0];
  assert.ok(bagOrder.profession === 'Tailoring' && bagOrder.qty === 2 && bagOrder.item === 'Runecloth Bags' && bagOrder.message_id === picker.id);
  assert.ok(picker.payload.embeds[0].author.name.includes('Tailoring order'), 'the menu turned into the order card');
  // deleting the post cancels the order
  await co.onThreadDelete(bare);
  assert.strictEqual(co.orders.get(bagOrder.id).status, 'cancelled');

  // titles people actually type
  assert.deepStrictEqual(co.parseTitle('5x Dense Sharpening Stone'), { item: 'Dense Sharpening Stone', qty: 5 });
  assert.deepStrictEqual(co.parseTitle('Mana pots (10)'), { item: 'Mana pots', qty: 10 });
  assert.deepStrictEqual(co.parseTitle('Enchant 2H Weapon - Major Agility'), { item: 'Enchant 2H Weapon - Major Agility', qty: 1 });
  assert.deepStrictEqual(co.parseTitle('Thorium Grenade × 20'), { item: 'Thorium Grenade', qty: 20 });

  // fish orders: the Fishing desk works like any other
  i = await run('button', 'wind', { customId: 'co:order:Fishing' });
  assert.ok(i.out[0].content.includes('🎣 **Fishing**') && i.out[0].content.includes('no angler is taking orders'));
  assert.ok(i.out[0].components[0].components[0].options.find((o) => o.label === 'Stonescale Eel').description.includes('Stonescale Oil'));
  await run('modal', 'wind', { customId: 'co:new:Fishing:0:0', fields: { qty: '20', need: '', mats: '', notes: 'for Superior Defense' } });
  assert.ok(forum.posts.at(-1).name === '🎣 Stonescale Eel ×20' && forum.posts.at(-1).appliedTags.includes(tag('Fishing')));

  // /craft for any desk lands in the forum too
  i = await run('command', 'wind', { command: 'craft', opts: { item: 'Dense Weightstone', profession: 'Blacksmithing', note: null } });
  assert.ok(i.text().includes('No blacksmith is taking orders right now') && forum.posts.at(-1).name === '⚒️ Dense Weightstone');

  // a forum where the bot can't make tags still takes orders, and setup says what's missing
  const plain = w.forum('orders2');
  plain.botCanManageChannels = false;
  plain.botCanManageThreads = false;
  i = await run('command', 'boss', { command: 'setup', sub: 'commissions', admin: true, opts: { forum: 'orders2' } });
  assert.ok(i.text().includes('couldn\'t add the profession and status tags') && i.text().includes('Manage Channels'));
  await run('modal', 'wind', { customId: 'co:new:Alchemy:2:0', fields: { qty: '1', need: '', mats: '', notes: '' } });
  assert.ok(plain.posts.at(-1).name === '⚗️ Major Mana Potion' && plain.posts.at(-1).appliedTags.length === 0);

  // ---- every card and the board fit Discord's limits ----
  for (let n = 0; n < 40; n++) co.orders.create({ guild_id: G, profession: 'Alchemy', item: `Potion number ${n} with a long-ish name`, qty: 20, requester_id: `u${n}`, need_by_text: 'whenever you have time really' });
  check(co.boardMessage(G), 'busy board');
  console.log('✅ crafting orders work start to finish (desks, forum posts, archive)');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
