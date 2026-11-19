// Buttons, menus and the order form for crafting orders (the order board, order cards and forum posts).
const { ActionRowBuilder, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
const config = require('../config');
const { now } = require('../db');
const co = require('../commissions');
const view = require('../view');
const { parseWhen } = require('../time');
const { EPHEMERAL, say, isOfficer, zoneFor, log } = require('../services');

const setupOf = (p) => config.commissions[p];
const OTHER = '__other__';
const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

// ---------- ordering ----------
// The menus for one desk: one dropdown per category, each with "Something else".
function menusFor(g, profession) {
  const setup = setupOf(profession);
  const rows = Object.entries(setup.menu || {}).slice(0, 5).map(([cat, items], n) => new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder().setCustomId(`co:item:${profession}:${n}`).setPlaceholder(cat)
      .addOptions([...items.slice(0, 24).map((it, k) => ({ label: it.slice(0, 100), value: String(k), ...(co.infoFor(profession, it) ? { description: co.infoFor(profession, it).slice(0, 100) } : {}) })),
        { label: 'Something else…', value: OTHER, description: 'Type it in yourself' }]),
  ));
  const taking = co.available(g, profession);
  const word = co.crafterWord(profession);
  return {
    content: `${setup.emoji} **${profession}** — what do you need?${taking.length ? '' : `\n-# Heads up: no ${word} is taking orders right now — your order still goes in the queue.`}`,
    components: rows,
  };
}

// The order form: how many, by when, mats, anything else (plus "what" when it isn't from the menu).
function orderForm(profession, cat, pick, item) {
  const input = (id, label, style, opts = {}) => {
    const t = new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(style).setRequired(Boolean(opts.required));
    if (opts.placeholder) t.setPlaceholder(opts.placeholder);
    if (opts.value) t.setValue(opts.value);
    if (opts.max) t.setMaxLength(opts.max);
    return new ActionRowBuilder().addComponents(t);
  };
  const modal = new ModalBuilder().setCustomId(`co:new:${profession}:${cat}:${item ? pick : OTHER}`)
    .setTitle(view.cut(item ? `Order: ${item}` : `${profession} order`, 45));
  if (!item) modal.addComponents(input('item', 'What do you need?', TextInputStyle.Short, { required: true, max: 100, placeholder: 'Type the item or enchant name' }));
  modal.addComponents(
    input('qty', 'How many?', TextInputStyle.Short, { required: true, value: '1', max: 3 }),
    input('need', 'Need it by? (optional)', TextInputStyle.Short, { max: 60, placeholder: 'e.g. "thursday", "12/9", "before Ony"' }),
    input('mats', 'Mats? (optional)', TextInputStyle.Short, { max: 120, placeholder: 'e.g. "bringing all mats", "have the herbs, need vials"' }),
    input('notes', 'Anything else? (optional)', TextInputStyle.Paragraph, { max: 300, placeholder: 'Paying 5g each, mail to Wind, etc.' }),
  );
  return modal;
}

// "Order" on the board: pick a profession first (old boards' buttons go straight to their desk).
async function orderButton(i, profession) {
  if (!setupOf(profession)) return i.reply({ ...co.deskPicker(i.guildId), ...EPHEMERAL });
  const m = menusFor(i.guildId, profession);
  if (!m.components.length) return i.showModal(orderForm(profession, 0, OTHER, null));
  return i.reply({ ...m, ...EPHEMERAL });
}

async function deskSelect(i) {
  const profession = i.values[0];
  if (!setupOf(profession)) return say(i, 'That desk isn\'t set up.');
  const m = menusFor(i.guildId, profession);
  if (!m.components.length) return i.showModal(orderForm(profession, 0, OTHER, null));
  return i.update(m);
}

async function itemSelect(i) {
  const [, , profession, cat] = i.customId.split(':');
  const setup = setupOf(profession);
  if (!setup) return say(i, 'That desk isn\'t set up anymore.');
  const items = Object.values(setup.menu || {})[Number(cat)] || [];
  const pick = i.values[0];
  const item = pick === OTHER ? null : items[Number(pick)];
  return i.showModal(orderForm(profession, cat, pick, item));
}

async function orderModal(i) {
  const [, , profession, cat, pick] = i.customId.split(':');
  const setup = setupOf(profession);
  if (!setup) return say(i, 'That desk isn\'t set up anymore.');
  const field = (k) => { try { return i.fields.getTextInputValue(k).trim(); } catch { return ''; } };
  const item = pick === OTHER ? field('item').replace(/\s+/g, ' ') : (Object.values(setup.menu || {})[Number(cat)] || [])[Number(pick)];
  if (!item) return say(i, 'Tell me what you need and try again.');
  const qty = Number(field('qty'));
  if (!Number.isInteger(qty) || qty < 1 || qty > 200) return say(i, `"${field('qty')}" isn't a number I can use — try 1 to 200. Press **Order** again.`);
  const needText = field('need');
  const parsed = needText ? parseWhen(needText, { zone: zoneFor(i), needTime: false, endOfDay: true }) : null;
  await i.deferReply(EPHEMERAL);
  const r = await placeOrder(i, {
    profession, item, qty, need_by_ts: parsed?.ts || null, need_by_text: parsed?.ts ? null : needText || null,
    mats: field('mats') || null, notes: field('notes') || null,
  });
  return i.editReply(r.text);
}

// Saves and posts an order for whoever pressed the button. Also used by /craft.
async function placeOrder(i, fields) {
  const setup = setupOf(fields.profession);
  const r = await co.createOrder({ qty: 1, ...fields, guild_id: i.guildId, requester_id: i.user.id, channel_id: i.channelId });
  if (!r.id) return { id: null, text: `Couldn't post the order — I need to be able to post (and create posts, for a forum) in <#${r.channelId}>. (${r.error})` };
  await log(i.client, i.guildId, `${setup.emoji} <@${i.user.id}> ordered ${fields.item} ×${fields.qty || 1} (#${r.id})`);
  const word = co.crafterWord(fields.profession);
  return {
    id: r.id,
    text: `${setup.emoji} Order #${r.id} is in: **${fields.item}**${(fields.qty || 1) > 1 ? ` ×${fields.qty}` : ''}. ${r.ping.length ? `The ${word}s taking orders were pinged.` : `No ${word} is taking orders right now, but it's in the queue.`} You'll get a ping when it's ready. ${r.url || ''}`.trim(),
  };
}

// Someone's own forum post had no profession tag — they picked one from the menu the bot posted.
async function adoptSelect(i) {
  const thread = i.channel;
  if (!thread || thread.id !== i.customId.split(':')[2]) return say(i, 'Use this menu inside its post.');
  if (i.user.id !== thread.ownerId && !isOfficer(i)) return say(i, 'Only whoever made the post can pick this.');
  if (co.orders.inChannel(thread.id).length) return say(i, 'This post is already an order.');
  const profession = i.values[0];
  if (!setupOf(profession)) return say(i, 'That desk isn\'t set up.');
  const id = await co.adoptPost(thread, profession, async (payload) => { await i.update(payload); return i.message; });
  await log(i.client, i.guildId, `${co.emojiOf(profession)} <@${thread.ownerId}> posted an order: ${co.orders.get(id).item} (#${id})`);
  return undefined;
}

// ---------- order card buttons ----------
async function orderAction(i, action, id) {
  const o = co.orders.get(Number(id));
  if (!o) return say(i, 'That order is gone.');
  const me = i.user.id;
  const crafterOk = co.isCrafter(i.guildId, me, o.profession) || isOfficer(i);
  const ownerOk = me === o.requester_id || isOfficer(i);
  const no = (text) => say(i, text);

  if (action === 'accept') {
    if (o.status !== 'requested') return no('Someone already picked this one up.');
    if (!crafterOk) return no(`Only people with ${o.profession} can take these orders. Set yours in #professions.`);
    co.orders.update(o.id, { status: 'accepted', crafter_id: me });
  } else if (action === 'ready') {
    if (o.status !== 'accepted') return no('This order isn\'t being made right now.');
    if (me !== o.crafter_id && !isOfficer(i)) return no('Only whoever is making it can mark it ready.');
    co.orders.update(o.id, { status: 'ready' });
  } else if (action === 'drop') {
    if (o.status !== 'accepted') return no('Nothing to hand back.');
    if (me !== o.crafter_id && !isOfficer(i)) return no('Only whoever took it can hand it back.');
    co.orders.update(o.id, { status: 'requested', crafter_id: null });
  } else if (action === 'done') {
    if (o.status !== 'ready') return no('It isn\'t marked ready yet.');
    if (me !== o.crafter_id && !ownerOk) return no(`Only the ${co.crafterWord(o.profession)} or whoever ordered it can close it.`);
    co.orders.update(o.id, { status: 'delivered' });
  } else if (action === 'cancel') {
    if (!co.OPEN.includes(o.status)) return no('This order is already closed.');
    if (!ownerOk) return no('Only whoever ordered it can cancel it.');
    co.orders.update(o.id, { status: 'cancelled' });
  } else return undefined;

  const fresh = co.orders.get(o.id);
  const payload = { ...co.orderMessage(fresh), content: i.message?.content || undefined, allowedMentions: { parse: [] } };
  if (i.channel?.isThread?.() && i.channel.archived) {
    // A post that went quiet for a week gets tucked away by Discord — open it back up first.
    await i.deferUpdate();
    await Promise.resolve(i.channel.setArchived(false)).catch(() => {});
    await i.editReply(payload);
  } else {
    await i.update(payload);
  }
  if (action === 'accept') await Promise.resolve(i.channel?.isThread?.() && i.channel.members?.add?.(me)).catch(() => {});
  if (action === 'ready') {
    await i.followUp({
      content: `<@${o.requester_id}> — your **${view.plain(o.item, 80)}**${o.qty > 1 ? ` ×${o.qty}` : ''} is ready! Sort out pickup or mail with <@${me}>.`,
      allowedMentions: { users: [o.requester_id] },
    });
  }
  if (action === 'done') await co.archiveOrder(fresh);
  await co.syncPost(fresh); // forum tags, and closes the post once it's delivered or cancelled
  co.touchBoard(o.guild_id);
  await log(i.client, o.guild_id, `${co.emojiOf(o.profession)} <@${me}> → ${action} on order #${o.id} (${o.item})`);
  return undefined;
}

// ---------- board buttons ----------
async function mineButton(i) {
  const mine = co.orders.mine(i.guildId, i.user.id);
  if (!mine.length) return say(i, 'You have no orders yet. Press **Order** to make one.');
  const STATE = { requested: '🟣 waiting', accepted: '🟡 being made', ready: '🟢 ready', delivered: '✅ delivered', cancelled: '❌ cancelled' };
  const lines = mine.map((o) => {
    const role = o.requester_id === i.user.id ? '' : ` · for <@${o.requester_id}>`;
    const link = o.message_id ? ` · [open](https://discord.com/channels/${o.guild_id}/${o.channel_id}/${o.message_id})` : '';
    return `${co.emojiOf(o.profession)} \`#${o.id}\` **${view.plain(o.item, 50)}**${o.qty > 1 ? ` ×${o.qty}` : ''} — ${STATE[o.status]}${role}${link}`;
  });
  return i.reply({ embeds: [view.panel('🛠️ Your orders').setDescription(view.fitLines(lines))], ...EPHEMERAL });
}

// One switch for all of your crafting professions (old boards had one per profession).
async function availButton(i, which) {
  const g = i.guildId;
  const mine = setupOf(which) ? (co.isCrafter(g, i.user.id, which) ? [which] : []) : co.desksOf(g, i.user.id);
  if (!mine.length) {
    return say(i, setupOf(which)
      ? `This switch is for people with ${which}. Add it to your character in #professions first.`
      : 'This switch is for crafters — add your crafting professions in #professions first.');
  }
  const on = !mine.some((p) => co.crafter.get(g, i.user.id, p).available);
  for (const p of mine) co.crafter.set(g, i.user.id, p, { available: on ? 1 : 0 });
  co.touchBoard(g);
  return say(i, on
    ? `🟢 You're taking orders for ${list(mine)} — you'll get one ping per new order.`
    : `⚪ You're on break for ${list(mine)} — no more pings. Press again when you're back.`);
}

async function cooldownButton(i, profession) {
  const cd = setupOf(profession)?.cooldown;
  if (!cd) return say(i, 'This desk has no cooldown to track.');
  if (!co.isCrafter(i.guildId, i.user.id, profession)) return say(i, `This is for people with ${profession}.`);
  const mine = co.crafter.get(i.guildId, i.user.id, profession);
  const t = now();
  if (mine.cooldown_until && mine.cooldown_until > t) {
    return say(i, `Your ${cd.name.toLowerCase()} is still cooling down — ready <t:${mine.cooldown_until}:R>.`);
  }
  const until = t + cd.hours * 3600;
  co.crafter.set(i.guildId, i.user.id, profession, { cooldown_until: until, cooldown_notified: 0 });
  co.touchBoard(i.guildId);
  return say(i, `⏳ Got it — your ${cd.name.toLowerCase()} is ready again <t:${until}:F> (<t:${until}:R>). I'll DM you when it is.`);
}

// ---------- routing ----------
async function button(i) {
  const [, action, arg] = i.customId.split(':');
  if (action === 'order') return orderButton(i, arg);
  if (action === 'mine') return mineButton(i);
  if (action === 'avail') return availButton(i, arg);
  if (action === 'cd') return cooldownButton(i, arg);
  return orderAction(i, action, arg);
}
function select(i) {
  if (i.customId === 'co:desk') return deskSelect(i);
  if (i.customId.startsWith('co:item:')) return itemSelect(i);
  if (i.customId.startsWith('co:adopt:')) return adoptSelect(i);
  return undefined;
}
const modal = (i) => (i.customId.startsWith('co:new:') ? orderModal(i) : undefined);

module.exports = { button, select, modal, placeOrder };
