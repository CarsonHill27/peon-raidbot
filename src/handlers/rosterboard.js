// Buttons on the roster: add a character (class → spec → name) and manage your own (set main, remove).
const { ActionRowBuilder, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('../config');
const { chars } = require('../db');
const view = require('../view');
const prof = require('../professions');
const { EPHEMERAL, say, log, syncDiscordRoles } = require('../services');
const { resolveRole, tidyName, badName } = require('./char');

const row = (menu) => new ActionRowBuilder().addComponents(menu);

// ---------- add a character ----------
function addButton(i) {
  const menu = new StringSelectMenuBuilder().setCustomId('rs:cls').setPlaceholder('Your class')
    .addOptions(Object.entries(config.classes).map(([cls, c]) => ({ label: cls, value: cls, emoji: c.emoji })));
  return i.reply({ content: '➕ What class is it?', components: [row(menu)], ...EPHEMERAL });
}

function classSelect(i) {
  const cls = i.values[0];
  if (!config.classes[cls]) return say(i, 'Pick a class from the list.');
  const options = Object.entries(config.classes[cls].specs).flatMap(([spec, rolesFor]) =>
    rolesFor.map((r) => ({ label: `${spec} — ${config.roles[r].name}`, value: `${spec}|${r}`, emoji: config.roles[r].emoji })));
  return i.update({ content: `${config.classes[cls].emoji} **${cls}** — and your spec?`, components: [row(new StringSelectMenuBuilder().setCustomId(`rs:spec:${cls}`).setPlaceholder('Your spec').addOptions(options))] });
}

function specSelect(i) {
  const cls = i.customId.split(':')[2];
  const [spec, role] = i.values[0].split('|');
  const input = (id, label, opts) => {
    const t = new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(TextInputStyle.Short).setRequired(Boolean(opts.required)).setMaxLength(opts.max);
    if (opts.min) t.setMinLength(opts.min);
    if (opts.placeholder) t.setPlaceholder(opts.placeholder);
    return new ActionRowBuilder().addComponents(t);
  };
  const modal = new ModalBuilder().setCustomId(`rs:name:${cls}:${spec}:${role}`).setTitle(view.cut(`${spec} ${cls}`, 45)).addComponents(
    input('name', 'Character name', { required: true, min: 2, max: 24 }),
    input('main', 'Is this your main? (yes / no)', { max: 3, placeholder: 'Your first character is your main automatically' }),
  );
  return i.showModal(modal);
}

async function nameModal(i) {
  const [, , cls, spec, role] = i.customId.split(':');
  const done = (content) => (i.isFromMessage?.() ? i.update({ content, components: [] }) : i.reply({ content, ...EPHEMERAL }));
  const r = resolveRole(cls, spec, role);
  if (r.error) return done(r.error);
  const name = tidyName(i.fields.getTextInputValue('name'));
  if (badName(name)) return done(`${badName(name)} Press **Add a character** to try again.`);
  let main = '';
  try { main = i.fields.getTextInputValue('main').trim().toLowerCase(); } catch { /* left blank */ }
  const existed = Boolean(chars.byName(i.guildId, i.user.id, name));
  const c = chars.upsert(i.guildId, i.user.id, { name, cls, spec, role: r.role, makeMain: /^y/.test(main) });
  prof.applyClaims(i.guildId, i.user.id); // professions they posted before having a character
  await syncDiscordRoles(i.member, chars.main(i.guildId, i.user.id));
  await log(i.client, i.guildId, `📜 <@${i.user.id}> ${existed ? 'updated' : 'added'} ${c.name} (${spec} ${cls}) on the roster`);
  const isMain = chars.get(c.id).is_main;
  return done(`${config.classes[cls].emoji} ${existed ? 'Updated' : 'Added'} **${c.name}** — ${spec} ${cls}${isMain ? ', your main' : ', an alt'}. The roster updates in a moment.`);
}

// ---------- your characters ----------
function mineButton(i) {
  const list = chars.list(i.guildId, i.user.id);
  if (!list.length) return say(i, 'You\'re not on the roster yet — press **Add a character**.');
  const lines = list.map((c) => `${view.classEmoji(c.class)} **${view.plain(c.name, 24)}** · ${c.spec} ${c.class}${c.is_main ? ' · ⭐ main' : ''}${c.professions ? `\n-# ${c.professions.split(',').join(' · ')}` : ''}`);
  const opts = list.map((c) => ({ label: c.name, value: String(c.id), description: `${c.spec} ${c.class}${c.is_main ? ' · main' : ''}`, emoji: config.classes[c.class]?.emoji }));
  const components = [];
  if (list.length > 1) components.push(row(new StringSelectMenuBuilder().setCustomId('rs:main').setPlaceholder('⭐ Make one your main').addOptions(opts)));
  components.push(row(new StringSelectMenuBuilder().setCustomId('rs:rm').setPlaceholder('🗑️ Remove a character').addOptions(opts)));
  return i.reply({ content: `📝 **Your characters**\n${lines.join('\n')}\n-# To change a spec, press **Add a character** with the same name.`, components, ...EPHEMERAL });
}

const mineOnly = (i) => {
  const c = chars.get(Number(i.values?.[0] ?? i.customId.split(':')[2]));
  return c && c.guild_id === i.guildId && c.user_id === i.user.id ? c : null;
};

async function mainSelect(i) {
  const c = mineOnly(i);
  if (!c) return say(i, 'That isn\'t one of your characters.');
  chars.setMain(i.guildId, i.user.id, c.id);
  await syncDiscordRoles(i.member, chars.main(i.guildId, i.user.id));
  return i.update({ content: `⭐ **${c.name}** is your main now.`, components: [] });
}

// Removing asks once more — it's gone for good.
function removeSelect(i) {
  const c = mineOnly(i);
  if (!c) return say(i, 'That isn\'t one of your characters.');
  return i.update({
    content: `Remove **${c.name}** (${c.spec} ${c.class}) from the roster for good?`,
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`rs:rmok:${c.id}`).setLabel(`Remove ${c.name}`.slice(0, 80)).setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('rs:keep').setLabel('Keep it').setStyle(ButtonStyle.Secondary),
    )],
  });
}

async function removeConfirm(i) {
  const c = mineOnly(i);
  if (!c) return say(i, 'That isn\'t one of your characters (or it\'s already gone).');
  chars.remove(i.guildId, i.user.id, c.id);
  prof.touch(i.guildId);
  await syncDiscordRoles(i.member, chars.main(i.guildId, i.user.id));
  await log(i.client, i.guildId, `📜 <@${i.user.id}> removed ${c.name} from the roster`);
  return i.update({ content: `🗑️ Removed **${c.name}**.`, components: [] });
}

// ---------- routing ----------
function button(i) {
  const action = i.customId.split(':')[1];
  if (action === 'add') return addButton(i);
  if (action === 'mine') return mineButton(i);
  if (action === 'rmok') return removeConfirm(i);
  if (action === 'keep') return i.update({ content: 'Kept it. 👍', components: [] });
  return undefined;
}
function select(i) {
  const action = i.customId.split(':')[1];
  if (action === 'cls') return classSelect(i);
  if (action === 'spec') return specSelect(i);
  if (action === 'main') return mainSelect(i);
  if (action === 'rm') return removeSelect(i);
  return undefined;
}
const modal = (i) => (i.customId.startsWith('rs:name:') ? nameModal(i) : undefined);

module.exports = { button, select, modal };
