// Buttons, menus and forms for the guild bank wishlist.
const { ActionRowBuilder, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
const wl = require('../wishlist');
const view = require('../view');
const { chars } = require('../db');
const { EPHEMERAL, say, isOfficer, log } = require('../services');

const input = (id, label, style, opts = {}) => {
  const t = new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(style).setRequired(Boolean(opts.required));
  if (opts.placeholder) t.setPlaceholder(opts.placeholder);
  if (opts.max) t.setMaxLength(opts.max);
  return new ActionRowBuilder().addComponents(t);
};
// "400", "1,000", "2k" → a whole number, or null if it isn't one.
const amount = (text) => {
  const m = String(text).trim().toLowerCase().replace(/[,\s]/g, '').match(/^(\d+(?:\.\d+)?)(k?)$/);
  if (!m) return null;
  const n = Math.round(Number(m[1]) * (m[2] ? 1000 : 1));
  return n >= 1 && n <= 100000 ? n : null;
};
const nameOf = (g, u) => chars.main(g, u)?.name;

// ---------- asking for mats ----------
function addButton(i) {
  return i.showModal(new ModalBuilder().setCustomId('wl:new').setTitle('Add to the wishlist').addComponents(
    input('item', 'What do you need?', TextInputStyle.Short, { required: true, max: 60, placeholder: 'e.g. Runecloth' }),
    input('amount', 'How many? (blank = any amount)', TextInputStyle.Short, { max: 8, placeholder: 'e.g. 400' }),
    input('note', 'What\'s it for? (optional)', TextInputStyle.Short, { max: 80, placeholder: 'e.g. leveling Tailoring 260→300' }),
  ));
}

async function addModal(i) {
  const field = (k) => { try { return i.fields.getTextInputValue(k).trim(); } catch { return ''; } };
  const item = field('item').replace(/\s+/g, ' ');
  if (!item) return say(i, 'Tell me what you need.');
  const raw = field('amount');
  const need = raw ? amount(raw) : null;
  if (raw && !need) return say(i, `"${raw}" isn't an amount I can use — try a number like 400, or leave it blank for "any amount".`);
  const mine = wl.wants.mine(i.guildId, i.user.id);
  if (mine.length >= wl.MAX_PER_PERSON && !mine.some((w) => w.item.toLowerCase() === item.toLowerCase())) {
    return say(i, `You already have ${wl.MAX_PER_PERSON} things on your list — take something off with **My list** first.`);
  }
  const r = wl.wants.add({ g: i.guildId, u: i.user.id, item, need, note: field('note') || null });
  wl.touch(i.guildId);
  await log(i.client, i.guildId, `🧺 <@${i.user.id}> ${r.updated ? 'updated' : 'added'} ${item}${need ? ` (${need})` : ''} on the wishlist`);
  const w = wl.wants.get(r.id);
  return say(i, `🧺 ${r.updated ? 'Updated' : 'Added'} **${view.plain(item, 60)}** — ${wl.progress(w)}. Press **Add to my list** with the same name any time to change it.`);
}

// ---------- dropping mats in the bank ----------
async function giveButton(i) {
  const open = wl.wants.open(i.guildId).filter((w) => w.user_id !== i.user.id);
  if (!open.length) return say(i, 'Nobody else needs anything right now. 🎉');
  const options = open.slice(0, 25).map((w) => ({
    label: `${w.item} — ${nameOf(i.guildId, w.user_id) || 'for a guildie'}`.slice(0, 100),
    value: String(w.id),
    description: (w.need ? `${w.got} of ${w.need} so far` : 'Any amount helps').slice(0, 100),
  }));
  return i.reply({
    content: '🏦 What did you put in the guild bank?',
    components: [new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('wl:pick').setPlaceholder('Pick the request').addOptions(options))],
    ...EPHEMERAL,
  });
}

function pickSelect(i) {
  const w = wl.wants.get(Number(i.values[0]));
  if (!w || w.status !== 'open') return say(i, 'That request is already filled or gone.');
  const left = w.need ? w.need - w.got : null;
  return i.showModal(new ModalBuilder().setCustomId(`wl:gave:${w.id}`).setTitle(view.cut(`Put in: ${w.item}`, 45)).addComponents(
    input('n', 'How many did you put in?', TextInputStyle.Short, { required: true, max: 8, placeholder: left ? `${left} still needed` : 'e.g. 20' }),
  ));
}

async function gaveModal(i) {
  const w = wl.wants.get(Number(i.customId.split(':')[2]));
  if (!w || w.status !== 'open') return say(i, 'That request was filled or taken down in the meantime — thanks anyway!');
  let raw = '';
  try { raw = i.fields.getTextInputValue('n'); } catch { /* empty */ }
  const n = amount(raw);
  if (!n) return say(i, `"${raw}" isn't a number I can use — try something like 20.`);
  const fresh = wl.wants.give(w.id, n);
  wl.touch(i.guildId);
  await say(i, `🏦 Thanks! Logged **${n} ${view.plain(w.item, 60)}** for <@${w.user_id}>${fresh.status === 'done' ? ' — that fills it! ✅' : ` — ${wl.progress(fresh)}`}.`);
  await wl.announce(fresh, i.user.id, n);
  await log(i.client, i.guildId, `🏦 <@${i.user.id}> put ${n} ${w.item} in the bank for <@${w.user_id}>`);
  return undefined;
}

// ---------- your own list ----------
function mineButton(i) {
  const mine = wl.wants.mine(i.guildId, i.user.id);
  if (!mine.length) return say(i, 'Your list is empty. Press **Add to my list** to ask for mats.');
  const lines = mine.map((w) => `• **${view.plain(w.item, 50)}** — ${wl.progress(w)}${w.note ? ` · *${view.plain(w.note, 60)}*` : ''}`);
  return i.reply({
    content: `📝 **Your wishlist**\n${lines.join('\n')}\n-# To change an amount, press **Add to my list** with the same name. Got everything? Take it off below.`,
    components: [new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('wl:rm').setPlaceholder('Take something off your list')
      .addOptions(mine.slice(0, 25).map((w) => ({ label: w.item.slice(0, 100), value: String(w.id), description: wl.progress(w).slice(0, 100) }))))],
    allowedMentions: { parse: [] },
    ...EPHEMERAL,
  });
}

async function removeSelect(i) {
  const w = wl.wants.get(Number(i.values[0]));
  if (!w || w.status !== 'open') return say(i, 'That one is already off the list.');
  if (w.user_id !== i.user.id && !isOfficer(i)) return say(i, 'You can only take things off your own list.');
  wl.wants.remove(w.id);
  wl.touch(i.guildId);
  return i.update({ content: `✅ Took **${view.plain(w.item, 60)}** off your list.`, components: [] });
}

// ---------- routing ----------
function button(i) {
  const action = i.customId.split(':')[1];
  if (action === 'add') return addButton(i);
  if (action === 'give') return giveButton(i);
  if (action === 'mine') return mineButton(i);
  return undefined;
}
function select(i) {
  if (i.customId === 'wl:pick') return pickSelect(i);
  if (i.customId === 'wl:rm') return removeSelect(i);
  return undefined;
}
function modal(i) {
  if (i.customId === 'wl:new') return addModal(i);
  if (i.customId.startsWith('wl:gave:')) return gaveModal(i);
  return undefined;
}

module.exports = { button, select, modal, amount };
