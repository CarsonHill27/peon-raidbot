// Buttons on the roster: add a character (class → spec → name), and edit your own (spec, off-spec, professions, name,
// main, remove).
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

// ---------- editing your characters ----------
// One panel per character: spec, off-spec, professions (saved as soon as you pick), plus rename / make main / remove.
// "off" mode is the quick Off-spec button: just the off-spec menu.
const specOptions = (c, pick) => Object.entries(config.classes[c.class]?.specs || {}).flatMap(([spec, rolesFor]) =>
  rolesFor.map((r) => ({ label: `${spec} — ${config.roles[r].name}`, value: `${spec}|${r}`, emoji: config.roles[r].emoji, default: pick(spec, r) })));
const profsOf = (c) => (c.professions || '').split(',').filter(Boolean);
const PRIMARY_MAX = 2;

function panel(c, mode = 'edit') {
  const offLabel = c.offspec ? `${c.offspec} (${config.roles[c.offspec_role]?.name || c.offspec_role})` : 'none';
  const head = `${view.classEmoji(c.class)} **${view.plain(c.name, 24)}** — ${c.spec} ${c.class}${c.is_main ? ' · ⭐ main' : ''}`;
  const offMenu = new StringSelectMenuBuilder().setCustomId(`rs:ed:off:${c.id}:${mode}`).setPlaceholder('🔁 Off-spec')
    .addOptions([{ label: 'No off-spec', value: 'none', default: !c.offspec },
      ...specOptions(c, (spec, r) => spec === c.offspec && r === c.offspec_role).filter((o) => o.value !== `${c.spec}|${c.role}`)]);
  if (mode === 'off') {
    return { content: `${head}\nOff-spec: **${offLabel}**\n-# Pick the other spec you can play — it shows on the roster.`, components: [row(offMenu)] };
  }
  const specMenu = new StringSelectMenuBuilder().setCustomId(`rs:ed:spec:${c.id}`).setPlaceholder('🎯 Main spec')
    .addOptions(specOptions(c, (spec, r) => spec === c.spec && r === c.role));
  const mine = profsOf(c);
  const profMenu = new StringSelectMenuBuilder().setCustomId(`rs:ed:prof:${c.id}`).setPlaceholder('⚒️ Professions (pick all that apply)')
    .setMinValues(0).setMaxValues(Object.keys(config.professions).length)
    .addOptions(Object.entries(config.professions).map(([p, d]) => ({ label: p, value: p, description: d.primary ? 'Primary' : 'Secondary', default: mine.includes(p) })));
  const btn = (id, label, style, opts = {}) => new ButtonBuilder().setCustomId(`rs:ed:${id}:${c.id}`).setLabel(label).setStyle(style).setDisabled(Boolean(opts.disabled));
  return {
    content: [head, `Off-spec: **${offLabel}** · Professions: **${mine.length ? mine.join(', ') : 'none'}**`,
      '-# Changes save as soon as you pick them. Different class? Add it as a new character.'].join('\n'),
    components: [row(specMenu), row(offMenu), row(profMenu), new ActionRowBuilder().addComponents(
      btn('name', 'Rename', ButtonStyle.Secondary), btn('main', c.is_main ? 'Your main' : 'Make main', ButtonStyle.Secondary, { disabled: c.is_main }),
      btn('rm', 'Remove', ButtonStyle.Danger),
    )],
  };
}

// Your own character from a button/menu id (never someone else's).
const ownChar = (i, id) => {
  const c = chars.get(Number(id));
  return c && c.guild_id === i.guildId && c.user_id === i.user.id ? c : null;
};

// Edit character / Off-spec buttons: straight to the panel with one character, else pick which one first.
function startEdit(i, mode) {
  const list = chars.list(i.guildId, i.user.id);
  if (!list.length) return say(i, 'You\'re not on the roster yet — press **Add a character** first.');
  if (list.length === 1) return i.reply({ ...panel(list[0], mode), ...EPHEMERAL });
  const menu = new StringSelectMenuBuilder().setCustomId(`rs:pick:${mode}`).setPlaceholder('Which character?')
    .addOptions(list.slice(0, 25).map((c) => ({ label: c.name, value: String(c.id), description: `${c.spec} ${c.class}${c.is_main ? ' · main' : ''}`, emoji: config.classes[c.class]?.emoji })));
  return i.reply({ content: mode === 'off' ? '🔁 Off-spec for which character?' : '✏️ Edit which character?', components: [row(menu)], ...EPHEMERAL });
}

function pickSelect(i) {
  const c = ownChar(i, i.values[0]);
  if (!c) return say(i, 'That isn\'t one of your characters.');
  return i.update(panel(c, i.customId.split(':')[2] === 'off' ? 'off' : 'edit'));
}

async function editSelect(i) {
  const [, , what, id, mode] = i.customId.split(':');
  const c = ownChar(i, id);
  if (!c) return say(i, 'That isn\'t one of your characters (or it was removed).');
  if (what === 'spec') {
    const [spec, wanted] = i.values[0].split('|');
    const r = resolveRole(c.class, spec, wanted);
    if (r.error) return say(i, r.error);
    chars.upsert(i.guildId, i.user.id, { name: c.name, cls: c.class, spec, role: r.role });
    if (c.offspec === spec && c.offspec_role === r.role) chars.setOffspec(i.guildId, i.user.id, c.id, null); // can't be both
    if (c.is_main) await syncDiscordRoles(i.member, chars.main(i.guildId, i.user.id));
  } else if (what === 'off') {
    const [spec, role] = i.values[0] === 'none' ? [null, null] : i.values[0].split('|');
    if (spec && spec === c.spec && role === c.role) return say(i, 'That\'s already the main spec — pick a different one.');
    chars.setOffspec(i.guildId, i.user.id, c.id, spec, role);
  } else if (what === 'prof') {
    const picked = i.values.filter((p) => config.professions[p]);
    const primaries = picked.filter((p) => config.professions[p].primary);
    if (primaries.length > PRIMARY_MAX) return say(i, `A character can only have ${PRIMARY_MAX} primary professions (you picked ${primaries.join(', ')}). Cooking, First Aid and Fishing don't count.`);
    prof.setOn(c.id, picked);
  } else return undefined;
  return i.update(panel(chars.get(c.id), mode === 'off' ? 'off' : 'edit'));
}

async function editButton(i) {
  const [, , what, id] = i.customId.split(':');
  const c = ownChar(i, id);
  if (!c) return say(i, 'That isn\'t one of your characters (or it was removed).');
  if (what === 'name') {
    return i.showModal(new ModalBuilder().setCustomId(`rs:nm:${c.id}`).setTitle(view.cut(`Rename ${c.name}`, 45)).addComponents(new ActionRowBuilder().addComponents(
      new TextInputBuilder().setCustomId('name').setLabel('New name').setStyle(TextInputStyle.Short).setMinLength(2).setMaxLength(24).setRequired(true).setValue(c.name),
    )));
  }
  if (what === 'main') {
    chars.setMain(i.guildId, i.user.id, c.id);
    await syncDiscordRoles(i.member, chars.main(i.guildId, i.user.id));
    return i.update(panel(chars.get(c.id)));
  }
  if (what === 'rm') { // removing asks once more — it's gone for good
    return i.update({
      content: `Remove **${c.name}** (${c.spec} ${c.class}) from the roster for good?`,
      components: [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`rs:rmok:${c.id}`).setLabel(`Remove ${c.name}`.slice(0, 80)).setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId(`rs:ed:back:${c.id}`).setLabel('Keep it').setStyle(ButtonStyle.Secondary),
      )],
    });
  }
  if (what === 'back') return i.update(panel(c));
  return undefined;
}

async function renameModal(i) {
  const c = ownChar(i, i.customId.split(':')[2]);
  if (!c) return say(i, 'That isn\'t one of your characters (or it was removed).');
  const name = tidyName(i.fields.getTextInputValue('name'));
  if (badName(name)) return say(i, `${badName(name)} Try **Rename** again.`);
  if (!chars.rename(i.guildId, i.user.id, c.id, name)) return say(i, `You already have a character called **${name}**.`);
  await log(i.client, i.guildId, `📜 <@${i.user.id}> renamed ${c.name} → ${name}`);
  return i.isFromMessage?.() ? i.update(panel(chars.get(c.id))) : say(i, `Renamed to **${name}**.`);
}

async function removeConfirm(i) {
  const c = ownChar(i, i.customId.split(':')[2]);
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
  if (action === 'edit' || action === 'mine') return startEdit(i, 'edit'); // 'mine' = the older roster's button
  if (action === 'off') return startEdit(i, 'off');
  if (action === 'ed') return editButton(i);
  if (action === 'rmok') return removeConfirm(i);
  return undefined;
}
function select(i) {
  const action = i.customId.split(':')[1];
  if (action === 'cls') return classSelect(i);
  if (action === 'spec') return specSelect(i);
  if (action === 'pick') return pickSelect(i);
  if (action === 'ed') return editSelect(i);
  return undefined;
}
function modal(i) {
  if (i.customId.startsWith('rs:name:')) return nameModal(i);
  if (i.customId.startsWith('rs:nm:')) return renameModal(i);
  return undefined;
}

module.exports = { button, select, modal };
