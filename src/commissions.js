// Crafting orders: one order desk per crafting profession (see `commissions` in config.js).
//
// Where things live:
//  • The orders forum (if set): every order is its own post, tagged with its profession and its status
//    (Open → Being made → Ready → Delivered). People can also just make a post themselves — title = what they need,
//    tag = profession — and the bot turns it into an order. A pinned "Order board" post sits at the top.
//  • The commissions channel (if set): the same board, and order cards when there's no forum.
//  • The archive channel (if set): a short record of every delivered order. The finished forum post is closed.
// A new order pings only the crafters of that profession who switched "taking orders" on; "Ready" pings the person who
// ordered. Nothing else ever pings anyone.
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, ChannelType, StringSelectMenuBuilder } = require('discord.js');
const config = require('./config');
const { db, settings, chars, now } = require('./db');
const prof = require('./professions');
const view = require('./view');

db.exec(`
CREATE TABLE IF NOT EXISTS commissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  profession TEXT NOT NULL,
  item TEXT NOT NULL,
  qty INTEGER NOT NULL DEFAULT 1,
  need_by_ts INTEGER,
  need_by_text TEXT,
  mats TEXT,
  notes TEXT,
  requester_id TEXT NOT NULL,
  crafter_id TEXT,
  status TEXT NOT NULL DEFAULT 'requested',
  channel_id TEXT,
  message_id TEXT,
  created_ts INTEGER NOT NULL,
  updated_ts INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS crafter_status (
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  profession TEXT NOT NULL,
  available INTEGER NOT NULL DEFAULT 0,
  cooldown_until INTEGER,
  cooldown_notified INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (guild_id, user_id, profession)
);
`);
// from_post = someone made the forum post themselves (their post has the details; the bot's card is a reply under it).
if (!db.prepare('PRAGMA table_info(commissions)').all().some((c) => c.name === 'from_post')) {
  db.exec('ALTER TABLE commissions ADD COLUMN from_post INTEGER NOT NULL DEFAULT 0');
}

const desks = () => Object.keys(config.commissions);
const desk = (p) => config.commissions[p];
const an = (w) => (/^[aeiou]/i.test(w) ? `an ${w}` : `a ${w}`);
const crafterWord = (p) => desk(p)?.crafter || 'crafter';
const emojiOf = (p) => desk(p)?.emoji || '🔨';
// The one-line "what it does" for an item, if it's on the menu (any capitalisation).
const infoFor = (p, item) => {
  const info = desk(p)?.info || {};
  const key = Object.keys(info).find((k) => k.toLowerCase() === String(item).trim().toLowerCase());
  return key ? info[key] : null;
};

const OPEN = ['requested', 'accepted', 'ready'];
const orders = {
  create: (o) => db.prepare(`INSERT INTO commissions (guild_id,profession,item,qty,need_by_ts,need_by_text,mats,notes,requester_id,channel_id,from_post,created_ts,updated_ts)
                             VALUES (@guild_id,@profession,@item,@qty,@need_by_ts,@need_by_text,@mats,@notes,@requester_id,@channel_id,@from_post,@t,@t)`)
    .run({ need_by_ts: null, need_by_text: null, mats: null, notes: null, channel_id: null, from_post: 0, qty: 1, ...o, t: now() }).lastInsertRowid,
  get: (id) => db.prepare('SELECT * FROM commissions WHERE id=?').get(id),
  update: (id, fields) => {
    const keys = Object.keys(fields).filter((k) => ['status', 'crafter_id', 'message_id', 'channel_id'].includes(k));
    db.prepare(`UPDATE commissions SET ${keys.map((k) => `${k}=@${k}`).join(', ')}, updated_ts=@t WHERE id=@id`).run({ ...fields, id, t: now() });
  },
  // Open orders, soonest "need by" first, then oldest. Without a profession: every desk.
  open: (g, profession) => db.prepare(`SELECT * FROM commissions WHERE guild_id=? AND (? IS NULL OR profession=?) AND status IN ('requested','accepted','ready')
                                       ORDER BY need_by_ts IS NULL, need_by_ts, id`).all(g, profession ?? null, profession ?? null),
  inChannel: (channelId) => db.prepare('SELECT * FROM commissions WHERE channel_id=? ORDER BY id').all(channelId),
  mine: (g, u) => db.prepare(`SELECT * FROM commissions WHERE guild_id=? AND (requester_id=? OR crafter_id=?)
                              ORDER BY status IN ('delivered','cancelled'), id DESC LIMIT 15`).all(g, u, u),
};

const crafter = {
  get: (g, u, p) => db.prepare('SELECT * FROM crafter_status WHERE guild_id=? AND user_id=? AND profession=?').get(g, u, p)
    || { guild_id: g, user_id: u, profession: p, available: 0, cooldown_until: null, cooldown_notified: 1 },
  set: (g, u, p, fields) => {
    db.prepare('INSERT OR IGNORE INTO crafter_status (guild_id,user_id,profession) VALUES (?,?,?)').run(g, u, p);
    const keys = Object.keys(fields).filter((k) => ['available', 'cooldown_until', 'cooldown_notified'].includes(k));
    db.prepare(`UPDATE crafter_status SET ${keys.map((k) => `${k}=@${k}`).join(', ')} WHERE guild_id=@g AND user_id=@u AND profession=@p`).run({ ...fields, g, u, p });
  },
  cooldownsDue: (t) => db.prepare('SELECT * FROM crafter_status WHERE cooldown_until IS NOT NULL AND cooldown_until <= ? AND cooldown_notified = 0').all(t),
};

// Everyone who has the profession (from /professions), one entry per person, with a character name when we know one.
function craftersOf(g, profession) {
  const row = prof.overview(g).find((r) => r.profession === profession);
  const people = new Map();
  for (const p of row?.people || []) if (!people.has(p.user_id) || (!people.get(p.user_id).name && p.name)) people.set(p.user_id, p);
  return [...people.values()].map((p) => ({ ...p, ...crafter.get(g, p.user_id, profession) }));
}
const isCrafter = (g, u, profession) => craftersOf(g, profession).some((c) => c.user_id === u);
const available = (g, profession) => craftersOf(g, profession).filter((c) => c.available);
const desksOf = (g, u) => desks().filter((p) => isCrafter(g, u, p));

const STATE = (o) => ({
  requested: `🟣 Waiting for ${an(crafterWord(o.profession))}`, accepted: '🟡 Being made', ready: '🟢 Ready for pickup', delivered: '✅ Delivered', cancelled: '❌ Cancelled',
}[o.status]);
const COLOR = { requested: 0x9b59b6, accepted: 0xf1c40f, ready: 0x2ecc71, delivered: 0x7f8c8d, cancelled: 0x4f545c };
const needBy = (o) => (o.need_by_ts ? `<t:${o.need_by_ts}:d> (<t:${o.need_by_ts}:R>)` : o.need_by_text ? view.plain(o.need_by_text, 60) : null);
const who = (c) => (c.name ? `**${view.plain(c.name, 24)}** <@${c.user_id}>` : `<@${c.user_id}>`);
const linkOf = (o) => (o.message_id ? `https://discord.com/channels/${o.guild_id}/${o.channel_id}/${o.message_id}` : null);
const title = (o) => `${view.plain(o.item, 90)}${o.qty > 1 ? ` ×${o.qty}` : ''}`;

// The card for one order (a forum post's first message, a reply under someone's own post, or a card in a channel).
function orderMessage(o) {
  const info = infoFor(o.profession, o.item);
  const lines = [
    info ? `-# ${info}` : null,
    `Ordered by <@${o.requester_id}> <t:${o.created_ts}:R>${o.from_post ? ' — details in the post above' : ''}`,
    needBy(o) ? `**Need by:** ${needBy(o)}` : null,
    o.mats ? `**Mats:** ${view.plain(o.mats, 120)}` : null,
    o.notes ? `> ${view.plain(o.notes, 300)}` : null,
    `${STATE(o)}${o.crafter_id && o.status !== 'requested' ? ` — <@${o.crafter_id}>` : ''}`,
  ].filter(Boolean);
  const embed = new EmbedBuilder().setColor(COLOR[o.status])
    .setAuthor({ name: `${emojiOf(o.profession)} ${o.profession} order #${o.id}` })
    .setTitle(title(o))
    .setDescription(lines.join('\n\n'))
    .setFooter({ text: view.TAG });
  const b = (action, label, style) => new ButtonBuilder().setCustomId(`co:${action}:${o.id}`).setLabel(label).setStyle(style);
  const row = {
    requested: [b('accept', 'I\'ll make it', ButtonStyle.Success), b('cancel', 'Cancel order', ButtonStyle.Secondary)],
    accepted: [b('ready', 'Ready', ButtonStyle.Success), b('drop', 'Can\'t after all', ButtonStyle.Secondary), b('cancel', 'Cancel order', ButtonStyle.Secondary)],
    ready: [b('done', 'Delivered', ButtonStyle.Success)],
  }[o.status];
  return { embeds: [embed], components: row ? [new ActionRowBuilder().addComponents(...row)] : [] };
}

// The short record that goes to the archive channel once an order is delivered.
// link: false when the order's post is about to be deleted (forum posts are, once done).
function archiveMessage(o, t = now(), { link = true } = {}) {
  const days = Math.max(0, Math.round((t - o.created_ts) / 86400));
  const lines = [
    `**For** <@${o.requester_id}>${o.crafter_id ? ` · **made by** <@${o.crafter_id}>` : ''}`,
    `Ordered <t:${o.created_ts}:d> · delivered <t:${t}:d>${days ? ` (${days} day${days === 1 ? '' : 's'})` : ' (same day)'}`,
    o.mats ? `**Mats:** ${view.plain(o.mats, 120)}` : null,
    o.notes ? `> ${view.plain(o.notes, 300)}` : null,
    link && linkOf(o) ? `[Order post](${linkOf(o)})` : null,
  ].filter(Boolean);
  const embed = new EmbedBuilder().setColor(0x2ecc71)
    .setAuthor({ name: `${emojiOf(o.profession)} ${o.profession} · order #${o.id}` })
    .setTitle(`✅ ${title(o)}`)
    .setDescription(lines.join('\n'));
  return { embeds: [embed], allowedMentions: { parse: [] } };
}

// The board: who's crafting, the queue, what's ready. Lives in the commissions channel and/or pinned in the forum.
function boardMessage(g) {
  const s = settings.get(g);
  const t = now();
  const withPeople = [];
  const nobody = [];
  for (const p of desks()) {
    const people = craftersOf(g, p).sort((a, b) => b.available - a.available);
    if (!people.length) { nobody.push(`${emojiOf(p)} ${p}`); continue; }
    const cdName = desk(p).cooldown?.name;
    const person = (c) => {
      const cd = !cdName ? '' : c.cooldown_until && c.cooldown_until > t ? ` (${cdName.toLowerCase()} <t:${c.cooldown_until}:R>)` : c.cooldown_until ? ` (${cdName.toLowerCase()} ready)` : '';
      return `${c.available ? '🟢' : '⚪'} ${c.name ? view.plain(c.name, 24) : `<@${c.user_id}>`}${cd}`;
    };
    // Phone-friendly: the profession on its own line, its people in small text underneath (names, no mention pills).
    withPeople.push(`${emojiOf(p)} **${p}**\n-# ${people.map(person).join(' · ')}`);
  }
  const open = orders.open(g);
  // A person by their main's name (shorter than a mention pill on phones), or a mention if they have no character.
  const nameOf = (u) => (chars.main(g, u)?.name ? view.plain(chars.main(g, u).name, 24) : `<@${u}>`);
  const line = (o) => {
    const ref = linkOf(o) ? `[#${o.id}](${linkOf(o)})` : `\`#${o.id}\``;
    const details = [`for ${nameOf(o.requester_id)}`, needBy(o) ? `by ${needBy(o)}` : null, o.crafter_id && o.status === 'accepted' ? `${nameOf(o.crafter_id)} on it` : null].filter(Boolean);
    return `${emojiOf(o.profession)} **${view.plain(o.item, 45)}**${o.qty > 1 ? ` ×${o.qty}` : ''} · ${ref}\n-# ${details.join(' · ')}`;
  };
  const waiting = open.filter((o) => o.status !== 'ready');
  const ready = open.filter((o) => o.status === 'ready');
  const how = [
    `🛒 Press **Order**${s.orders_forum_id ? ', or make a post here: title = what you need, tag the profession' : ''}.`,
    s.wishlist_post_id ? `🧺 Need mats instead? [Guild bank wishlist](https://discord.com/channels/${g}/${s.wishlist_post_id})` : null,
    '-# Only crafters taking orders get pinged, once per order.',
  ].filter(Boolean).join('\n');
  const embed = new EmbedBuilder().setColor(0x9b59b6)
    .setTitle('🛠️ Crafting orders')
    .setDescription(view.cut([
      how,
      `**Crafters**\n-# 🟢 taking orders · ⚪ on break\n${withPeople.length ? withPeople.join('\n') : '*Nobody has registered a crafting profession yet — add yours in #professions.*'}`,
      nobody.length ? `-# Nobody has yet: ${nobody.join(', ')}` : null,
    ].filter(Boolean).join('\n\n'), 4000))
    .addFields(
      { name: `📋 Queue — ${waiting.length}`, value: waiting.length ? view.fitLines(waiting.map(line), { max: 1000 }) : '*Nothing waiting.*' },
      ...(ready.length ? [{ name: `✅ Ready for pickup — ${ready.length}`, value: view.fitLines(ready.map(line), { max: 1000 }) }] : []),
    )
    .setFooter({ text: `Updates by itself · ${view.TAG}` });
  const b = (id, label, style, emoji) => {
    const x = new ButtonBuilder().setCustomId(`co:${id}`).setLabel(label).setStyle(style);
    return emoji ? x.setEmoji(emoji) : x;
  };
  const buttons = [b('order:any', 'Order', ButtonStyle.Primary, '🛒'), b('mine:any', 'My orders', ButtonStyle.Secondary),
    b('avail:all', 'Taking orders on/off', ButtonStyle.Secondary)];
  for (const p of desks().filter((x) => desk(x).cooldown).slice(0, 2)) buttons.push(b(`cd:${p}`, `Used ${desk(p).cooldown.name.toLowerCase()}`, ButtonStyle.Secondary));
  return { embeds: [embed], components: [new ActionRowBuilder().addComponents(...buttons)] };
}

// Step 1 of ordering from a button: which profession?
function deskPicker(g) {
  const options = desks().map((p) => {
    const people = craftersOf(g, p);
    const on = people.filter((c) => c.available).length;
    return { label: p, value: p, emoji: { name: emojiOf(p) }, description: on ? `${on} taking orders` : people.length ? 'Nobody taking orders right now — still goes in the queue' : 'Nobody in the guild has it yet' };
  });
  return { content: '🛒 What kind of crafter do you need?', components: [new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('co:desk').setPlaceholder('Pick a profession').addOptions(options))] };
}

// ---------- the orders forum ----------
const STATUS_TAGS = { requested: ['Open', '🟣'], accepted: ['Being made', '🟡'], ready: ['Ready', '🟢'], delivered: ['Delivered', '✅'], cancelled: ['Cancelled', '❌'] };
const isForum = (ch) => ch?.type === ChannelType.GuildForum;
const inForum = (ch) => Boolean(ch?.isThread?.() && isForum(ch.parent));
const tagId = (forum, name) => (forum?.availableTags || []).find((t) => t.name.toLowerCase() === name.toLowerCase())?.id || null;

// Makes sure the forum has one tag per profession and the status tags (only the bot can set those). Also sets the
// forum's guidelines. Needs Manage Channels on the forum; returns what went wrong if it couldn't.
async function setupForum(forum) {
  const have = forum.availableTags || [];
  const want = [...desks().map((p) => ({ name: p, emoji: { id: null, name: emojiOf(p) }, moderated: false })),
    ...Object.values(STATUS_TAGS).map(([name, emoji]) => ({ name, emoji: { id: null, name: emoji }, moderated: true })),
    { name: 'Wishlist', emoji: { id: null, name: '🧺' }, moderated: true }];
  const missing = want.filter((w) => !have.some((h) => h.name.toLowerCase() === w.name.toLowerCase()));
  const result = { tags: true, added: missing.length };
  if (missing.length) {
    if (have.length + missing.length > 20) return { tags: false, error: 'the forum already has too many tags (Discord allows 20)' };
    try { await forum.setAvailableTags([...have, ...missing]); } catch (e) { return { tags: false, error: e.message }; }
  }
  await Promise.resolve(forum.setTopic?.('Need something crafted? Press Order on the 📌 board post — or make a post: title = what you need (e.g. "Major Mana Potion x5"), tag the profession, add details. A crafter taking orders gets pinged. Need mats for leveling? Add them to the 🧺 Guild bank wishlist post.')).catch(() => {});
  return result;
}

// Puts the bot's tags on a forum post to match the order (profession + status). Once the order is done the post is
// deleted (delivered ones are already copied into the archive channel; cancelled ones just go) — if the bot can't
// delete it, it's closed and locked instead. Quietly does nothing it isn't allowed to do.
async function syncPost(o) {
  if (!client || !o.channel_id) return;
  let th;
  try { th = await client.channels.fetch(o.channel_id); } catch { return; }
  if (!inForum(th)) return;
  const forum = th.parent;
  const statusIds = new Set(Object.values(STATUS_TAGS).map(([n]) => tagId(forum, n)).filter(Boolean));
  const tags = [...new Set([...(th.appliedTags || []).filter((id) => !statusIds.has(id)), tagId(forum, o.profession), tagId(forum, STATUS_TAGS[o.status][0])].filter(Boolean))].slice(0, 5);
  try { if (th.archived) await th.setArchived(false); } catch { /* not allowed */ }
  try { await th.setAppliedTags(tags); } catch { /* not allowed */ }
  if (!OPEN.includes(o.status)) {
    try { await th.delete(`Order #${o.id} ${o.status}`); return; } catch { /* not allowed — close it instead */ }
    try { await th.edit({ archived: true, locked: true }); } catch {
      try { await th.setArchived(true); } catch { /* not allowed */ }
    }
  }
}

// "Major Mana Potion x5", "5x Major Mana Potion", "Need 8 Cerulean Dye", "Mana pots (10) pls" → item + how many.
function parseTitle(name) {
  let item = String(name || '').replace(/\s+/g, ' ').trim()
    .replace(/^(?:i\s+)?(?:need(?:s|ing)?|lf|wtb|looking\s+for|requesting|request|can\s+(?:someone|anyone|i\s+get)(?:\s+make)?(?:\s+me)?)\b[:\s-]*/i, '')
    .replace(/[\s!?.]*$/, '')
    .replace(/\s+(?:pls|plz|please|thanks|thank\s+you|ty)$/i, '')
    .replace(/[\s!?.,]*$/, '');
  let qty = 1;
  let m = item.match(/^(\d{1,3})\s*[x×]?\s+(.+)$/i);
  if (m) [qty, item] = [Number(m[1]), m[2]];
  else if ((m = item.match(/^(.+?)\s*(?:[x×]\s*(\d{1,3})|\((\d{1,3})\))$/i))) [item, qty] = [m[1], Number(m[2] || m[3])];
  return { item: item.slice(0, 100) || 'Something', qty: Math.min(Math.max(qty || 1, 1), 200) };
}

// ---------- placing orders ----------
let client = null;

// Saves an order and posts it: a new forum post if there's an orders forum, otherwise a card in the commissions channel.
// fields: guild_id, requester_id, profession, item, qty, need_by_ts, need_by_text, mats, notes, channel_id (fallback).
async function createOrder({ quiet = false, ...fields }) {
  const g = fields.guild_id;
  const s = settings.get(g);
  // quiet: no ping on this order (the raid shopping list sends one ping per desk instead).
  const ping = quiet ? [] : available(g, fields.profession).map((c) => c.user_id).filter((u) => u !== fields.requester_id);
  const target = s.orders_forum_id || s.commissions_channel_id || fields.channel_id;
  const id = orders.create({ ...fields, channel_id: target });
  const content = ping.length ? `${ping.map((u) => `<@${u}>`).join(' ')} — new order!` : undefined;
  try {
    const ch = await client.channels.fetch(target);
    let url;
    if (isForum(ch)) {
      const o = orders.get(id);
      const th = await ch.threads.create({
        name: view.cut(`${emojiOf(o.profession)} ${title(o)}`, 100),
        autoArchiveDuration: 10080,
        appliedTags: [tagId(ch, o.profession), tagId(ch, STATUS_TAGS.requested[0])].filter(Boolean),
        message: { ...orderMessage(o), content, allowedMentions: { users: ping } },
      });
      orders.update(id, { channel_id: th.id, message_id: th.id });
      await sendMats(th, o);
      await Promise.resolve(th.members?.add?.(fields.requester_id)).catch(() => {}); // they follow their own order
      url = th.url || linkOf(orders.get(id));
    } else {
      const msg = await ch.send({ ...orderMessage(orders.get(id)), content, allowedMentions: { users: ping } });
      orders.update(id, { message_id: msg.id });
      url = msg.url;
    }
    touchBoard(g);
    return { id, ping, url };
  } catch (e) {
    orders.update(id, { status: 'cancelled' });
    return { id: null, ping, error: e.message, channelId: target };
  }
}

// Someone made their own post in the orders forum → it becomes an order. The bot answers under it with the order card.
// `respond` lets a menu press turn its own message into the card (for posts made without a profession tag).
// The second post under an order: what it takes to make and where each material comes from (when we know the recipe).
async function sendMats(thread, o) {
  const text = require('./mats').orderMatsText(o.item, o.qty || 1);
  if (!text) return;
  await Promise.resolve(thread.send({ content: view.cut(text, 2000), allowedMentions: { parse: [] } })).catch(() => {});
}

async function adoptPost(thread, profession, respond) {
  const g = thread.guildId;
  const { item, qty } = parseTitle(thread.name);
  const ping = available(g, profession).map((c) => c.user_id).filter((u) => u !== thread.ownerId);
  const id = orders.create({ guild_id: g, profession, item, qty, requester_id: thread.ownerId, channel_id: thread.id, from_post: 1 });
  const payload = { ...orderMessage(orders.get(id)), content: ping.length ? `${ping.map((u) => `<@${u}>`).join(' ')} — new order!` : undefined, allowedMentions: { users: ping } };
  const msg = respond ? await respond(payload) : await thread.send(payload);
  orders.update(id, { message_id: msg.id });
  await sendMats(thread, orders.get(id));
  await syncPost(orders.get(id));
  touchBoard(g);
  return id;
}

async function onThreadCreate(thread, newlyCreated) {
  if (!client || !newlyCreated || !thread?.guildId) return;
  const s = settings.get(thread.guildId);
  if (!s.orders_forum_id || thread.parentId !== s.orders_forum_id || thread.ownerId === client.user?.id) return;
  if (orders.inChannel(thread.id).length) return;
  const forum = thread.parent;
  const tagNames = (thread.appliedTags || []).map((id) => (forum?.availableTags || []).find((t) => t.id === id)?.name).filter(Boolean);
  const profession = desks().find((p) => tagNames.some((n) => n.toLowerCase() === p.toLowerCase()));
  if (profession) return adoptPost(thread, profession);
  // No profession tag — ask which one (only the person who posted, or an officer, can answer).
  const picker = deskPicker(thread.guildId);
  picker.components[0].components[0].setCustomId(`co:adopt:${thread.id}`);
  await thread.send({ content: `<@${thread.ownerId}> which crafter is this for? Pick one and I'll turn it into an order.`, components: picker.components, allowedMentions: { users: [thread.ownerId] } });
  return undefined;
}

// A deleted order post cancels its order.
async function onThreadDelete(thread) {
  let changed = false;
  for (const o of orders.inChannel(thread.id)) if (OPEN.includes(o.status)) { orders.update(o.id, { status: 'cancelled' }); changed = true; }
  if (changed) touchBoard(thread.guildId);
}

// Copies a delivered order into the archive channel.
async function archiveOrder(o) {
  const id = settings.get(o.guild_id).archive_channel_id;
  if (!client || !id) return false;
  try {
    let post = null;
    try { post = await client.channels.fetch(o.channel_id); } catch { /* gone already */ }
    await (await client.channels.fetch(id)).send(archiveMessage(o, now(), { link: !inForum(post) }));
    return true;
  } catch (e) {
    console.warn('Archiving an order failed:', e.message);
    return false;
  }
}

// ---------- keeping the boards current ----------
const timers = new Map();
async function boardInChannel(g, s, payload) {
  try {
    const ch = await client.channels.fetch(s.commissions_channel_id);
    if (s.commissions_panel_id) {
      try { await (await ch.messages.fetch(s.commissions_panel_id)).edit(payload); return; } catch { /* deleted — post a new one */ }
    }
    const msg = await ch.send(payload);
    settings.set(g, { commissions_panel_id: msg.id });
    await Promise.resolve(msg.pin?.()).catch(() => {});
  } catch (e) {
    if (e.code === 10003) settings.set(g, { commissions_channel_id: null, commissions_panel_id: null }); // channel was deleted
    console.warn('Commissions board update failed:', e.message);
  }
}
async function boardInForum(g, s, payload) {
  try {
    const forum = await client.channels.fetch(s.orders_forum_id);
    if (s.orders_board_id) {
      try {
        const th = await client.channels.fetch(s.orders_board_id);
        if (th.archived) await th.setArchived(false);
        await (await th.messages.fetch(th.id)).edit(payload);
        return;
      } catch { /* deleted — post a new one */ }
    }
    const th = await forum.threads.create({ name: '📌 Order board — start here', autoArchiveDuration: 10080, message: payload });
    settings.set(g, { orders_board_id: th.id });
    await Promise.resolve(th.pin?.()).catch(() => {});
  } catch (e) {
    if (e.code === 10003) settings.set(g, { orders_forum_id: null, orders_board_id: null }); // forum was deleted
    console.warn('Orders forum board update failed:', e.message);
  }
}
async function updateBoard(g) {
  if (!client) return;
  const s = settings.get(g);
  const payload = boardMessage(g);
  if (s.commissions_channel_id) await boardInChannel(g, s, payload);
  if (s.orders_forum_id) await boardInForum(g, s, payload);
  await require('./wishlist').update(g);
}
function touchBoard(g) {
  const s = settings.get(g);
  if (!client || (!s.commissions_channel_id && !s.orders_forum_id)) return;
  clearTimeout(timers.get(g));
  const t = setTimeout(() => { timers.delete(g); updateBoard(g); }, 2500);
  t.unref?.();
  timers.set(g, t);
}
function start(c) {
  client = c;
  require('./wishlist').start(c);
  prof.onChange((g) => touchBoard(g)); // a new crafter registering shows up on the board
  for (const s of settings.withCommissions()) {
    updateBoard(s.guild_id);
    // A desk added to the config (like Fishing) gets its forum tag without re-running /setup.
    if (s.orders_forum_id) c.channels.fetch(s.orders_forum_id).then((f) => setupForum(f)).catch((e) => console.warn('Forum tag check failed:', e.message));
  }
}

// Once a minute: tell crafters (privately) when a cooldown is ready again, and refresh the board's timer.
async function tick(c, t = now(), dm) {
  require('./wishlist').tick(t);
  for (const row of crafter.cooldownsDue(t)) {
    crafter.set(row.guild_id, row.user_id, row.profession, { cooldown_notified: 1 });
    const name = desk(row.profession)?.cooldown?.name || 'Cooldown';
    if (dm) await dm(c, row.guild_id, row.user_id, `${emojiOf(row.profession)} Your **${name.toLowerCase()}** is ready again.\n-# Turn these off with /me dms in the server.`);
    touchBoard(row.guild_id);
  }
}

module.exports = {
  orders, crafter, craftersOf, isCrafter, available, desksOf, desks, emojiOf, crafterWord, infoFor, parseTitle,
  orderMessage, archiveMessage, boardMessage, deskPicker, tagId, updateBoard, touchBoard, start, tick, OPEN,
  createOrder, adoptPost, sendMats, onThreadCreate, onThreadDelete, archiveOrder, syncPost, setupForum, inForum,
};
