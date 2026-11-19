// Buttons, menus and the order form for the commissions channel.
const { ActionRowBuilder, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
const config = require('../config');
const { settings, now } = require('../db');
const co = require('../commissions');
const view = require('../view');
const { parseWhen } = require('../time');
const { EPHEMERAL, say, isOfficer, zoneFor, log } = require('../services');

const setupOf = (p) => config.commissions[p];
const OTHER = '__other__';

// ---------- ordering ----------
// Step 1: one dropdown per category (Flasks / Elixirs / Potions / Transmutes & other), each with "Something else".
async function orderButton(i, profession) {
  const setup = setupOf(profession);
  if (!setup) return say(i, 'That desk isn\'t set up.');
  const rows = Object.entries(setup.menu).slice(0, 5).map(([cat, items], n) => new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder().setCustomId(`co:item:${profession}:${n}`).setPlaceholder(cat)
      .addOptions([...items.slice(0, 24).map((it, k) => ({ label: it.slice(0, 100), value: String(k), ...(setup.info?.[it] ? { description: setup.info[it].slice(0, 100) } : {}) })),
        { label: 'Something else…', value: OTHER, description: 'Type it in yourself' }]),
  ));
  const taking = co.available(i.guildId, profession);
  return i.reply({
    content: `${setup.emoji} What do you need?${taking.length ? '' : '\n-# Heads up: no alchemist is taking orders right now — your order still goes in the queue.'}`,
    components: rows, ...EPHEMERAL,
  });
}

// Step 2: the form — how many, by when, mats, anything else.
async function itemSelect(i) {
  const [, , profession, cat] = i.customId.split(':');
  const setup = setupOf(profession);
  const items = Object.values(setup.menu)[Number(cat)] || [];
  const pick = i.values[0];
  const item = pick === OTHER ? null : items[Number(pick)];
  const input = (id, label, style, opts = {}) => {
    const t = new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(style).setRequired(Boolean(opts.required));
    if (opts.placeholder) t.setPlaceholder(opts.placeholder);
    if (opts.value) t.setValue(opts.value);
    if (opts.max) t.setMaxLength(opts.max);
    return new ActionRowBuilder().addComponents(t);
  };
  const modal = new ModalBuilder().setCustomId(`co:new:${profession}:${cat}:${item ? pick : OTHER}`)
    .setTitle(view.cut(item ? `Order: ${item}` : `${profession} order`, 45));
  if (!item) modal.addComponents(input('item', 'What do you need?', TextInputStyle.Short, { required: true, max: 100, placeholder: 'e.g. Elixir of the Sages' }));
  modal.addComponents(
    input('qty', 'How many?', TextInputStyle.Short, { required: true, value: '1', max: 3 }),
    input('need', 'Need it by? (optional)', TextInputStyle.Short, { max: 60, placeholder: 'e.g. "thursday", "12/9", "before Ony"' }),
    input('mats', 'Mats? (optional)', TextInputStyle.Short, { max: 120, placeholder: 'e.g. "bringing all mats", "have the herbs, need vials"' }),
    input('notes', 'Anything else? (optional)', TextInputStyle.Paragraph, { max: 300, placeholder: 'Paying 5g each, mail to Wind, etc.' }),
  );
  return i.showModal(modal);
}

// Step 3: save it, post the card (pinging only alchemists who are taking orders), update the board.
async function orderModal(i) {
  const [, , profession, cat, pick] = i.customId.split(':');
  const setup = setupOf(profession);
  const field = (k) => { try { return i.fields.getTextInputValue(k).trim(); } catch { return ''; } };
  const item = pick === OTHER ? field('item').replace(/\s+/g, ' ') : (Object.values(setup.menu)[Number(cat)] || [])[Number(pick)];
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

// Saves an order, posts its card (pinging only alchemists taking orders) and refreshes the board. Also used by /craft.
async function placeOrder(i, fields) {
  const setup = setupOf(fields.profession);
  const channelId = settings.get(i.guildId).commissions_channel_id || i.channelId;
  const id = co.orders.create({ guild_id: i.guildId, requester_id: i.user.id, channel_id: channelId, ...fields });
  const ping = co.available(i.guildId, fields.profession).map((c) => c.user_id).filter((u) => u !== i.user.id);
  try {
    const ch = await i.client.channels.fetch(channelId);
    const msg = await ch.send({
      ...co.orderMessage(co.orders.get(id)),
      content: ping.length ? `${ping.map((u) => `<@${u}>`).join(' ')} — new order!` : undefined,
      allowedMentions: { users: ping },
    });
    co.orders.update(id, { message_id: msg.id });
    co.touchBoard(i.guildId);
    await log(i.client, i.guildId, `${setup.emoji} <@${i.user.id}> ordered ${fields.item} ×${fields.qty} (#${id})`);
    return { id, text: `${setup.emoji} Order #${id} is in: **${fields.item}**${fields.qty > 1 ? ` ×${fields.qty}` : ''}. ${ping.length ? 'The alchemists taking orders were pinged.' : 'No alchemist is taking orders right now, but it\'s in the queue.'} You'll get a ping when it's ready. ${msg.url}` };
  } catch (e) {
    co.orders.update(id, { status: 'cancelled' });
    return { id: null, text: `Couldn't post the order — I need Send Messages and Embed Links in <#${channelId}>. (${e.message})` };
  }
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
    if (!crafterOk) return no(`Only people with ${o.profession} can take orders. Set yours in #professions.`);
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
    if (me !== o.crafter_id && !ownerOk) return no('Only the alchemist or whoever ordered it can close it.');
    co.orders.update(o.id, { status: 'delivered' });
  } else if (action === 'cancel') {
    if (!co.OPEN.includes(o.status)) return no('This order is already closed.');
    if (!ownerOk) return no('Only whoever ordered it can cancel it.');
    co.orders.update(o.id, { status: 'cancelled' });
  } else return undefined;

  const fresh = co.orders.get(o.id);
  await i.update({ ...co.orderMessage(fresh), content: i.message?.content || undefined, allowedMentions: { parse: [] } });
  co.touchBoard(o.guild_id);
  if (action === 'ready') {
    await i.followUp({
      content: `<@${o.requester_id}> — your **${view.plain(o.item, 80)}**${o.qty > 1 ? ` ×${o.qty}` : ''} is ready! Sort out pickup or mail with <@${me}>.`,
      allowedMentions: { users: [o.requester_id] },
    });
  }
  await log(i.client, o.guild_id, `⚗️ <@${me}> → ${action} on order #${o.id} (${o.item})`);
  return undefined;
}

// ---------- board buttons ----------
async function mineButton(i) {
  const list = co.orders.mine(i.guildId, i.user.id);
  if (!list.length) return say(i, 'You have no orders yet. Press **Order** to make one.');
  const STATE = { requested: '🟣 waiting', accepted: '🟡 being made', ready: '🟢 ready', delivered: '✅ delivered', cancelled: '❌ cancelled' };
  const lines = list.map((o) => {
    const role = o.requester_id === i.user.id ? '' : ` · for <@${o.requester_id}>`;
    const link = o.message_id ? ` · [card](https://discord.com/channels/${o.guild_id}/${o.channel_id}/${o.message_id})` : '';
    return `\`#${o.id}\` **${view.plain(o.item, 50)}**${o.qty > 1 ? ` ×${o.qty}` : ''} — ${STATE[o.status]}${role}${link}`;
  });
  return i.reply({ embeds: [view.panel('⚗️ Your orders').setDescription(view.fitLines(lines))], ...EPHEMERAL });
}

async function availButton(i, profession) {
  if (!co.isCrafter(i.guildId, i.user.id, profession)) return say(i, `This switch is for people with ${profession}. Add it to your character in #professions first.`);
  const on = !co.crafter.get(i.guildId, i.user.id, profession).available;
  co.crafter.set(i.guildId, i.user.id, profession, { available: on ? 1 : 0 });
  co.touchBoard(i.guildId);
  return say(i, on ? '🟢 You\'re taking orders — you\'ll get one ping per new order.' : '⚪ You\'re on break — no more pings. Press again when you\'re back.');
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
const select = (i) => (i.customId.startsWith('co:item:') ? itemSelect(i) : undefined);
const modal = (i) => (i.customId.startsWith('co:new:') ? orderModal(i) : undefined);

module.exports = { button, select, modal, placeOrder };
