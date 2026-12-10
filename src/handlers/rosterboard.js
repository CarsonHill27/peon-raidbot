// Buttons on the roster: add a character (class → spec → name → professions), and edit your own (spec, off-spec,
// professions, levels, name, main, remove). Officers can edit anyone's characters from the same Edit character button. The professions step is also shown after a first raid signup and /char add.
const { ActionRowBuilder, StringSelectMenuBuilder, UserSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('../config');
const { chars } = require('../db');
const board = require('../rosterboard');
const view = require('../view');
const prof = require('../professions');
const { EPHEMERAL, say, log, syncDiscordRoles, isOfficer } = require('../services');
const { resolveRole, tidyName, badName } = require('./char');

const row = (menu) => new ActionRowBuilder().addComponents(menu);

// ---------- add a character ----------
// "Add an alt" is the same flow, minus the "is this your main?" question.
function addButton(i, alt = false) {
  if (alt && !chars.main(i.guildId, i.user.id)) return say(i, 'Add your main first with **Add a character** — then your alts go underneath it.');
  const menu = new StringSelectMenuBuilder().setCustomId(alt ? 'rs:cls:alt' : 'rs:cls').setPlaceholder(alt ? 'Your alt\'s class' : 'Your class')
    .addOptions(Object.entries(config.classes).map(([cls, c]) => ({ label: cls, value: cls, emoji: c.emoji })));
  return i.reply({ content: alt ? `👥 New alt for **${view.plain(chars.main(i.guildId, i.user.id).name, 24)}** — what class?` : '➕ What class is it?', components: [row(menu)], ...EPHEMERAL });
}

function classSelect(i) {
  const cls = i.values[0];
  const alt = i.customId.split(':')[2] === 'alt' ? ':alt' : '';
  if (!config.classes[cls]) return say(i, 'Pick a class from the list.');
  const options = Object.entries(config.classes[cls].specs).flatMap(([spec, rolesFor]) =>
    rolesFor.map((r) => ({ label: `${spec} — ${config.roles[r].name}`, value: `${spec}|${r}`, emoji: config.roles[r].emoji })));
  return i.update({ content: `${config.classes[cls].emoji} **${cls}** — and your spec?`, components: [row(new StringSelectMenuBuilder().setCustomId(`rs:spec:${cls}${alt}`).setPlaceholder('Your spec').addOptions(options))] });
}

function specSelect(i) {
  const [, , cls, mode] = i.customId.split(':');
  const alt = mode === 'alt';
  const [spec, role] = i.values[0].split('|');
  const input = (id, label, opts) => {
    const t = new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(TextInputStyle.Short).setRequired(Boolean(opts.required)).setMaxLength(opts.max);
    if (opts.min) t.setMinLength(opts.min);
    if (opts.placeholder) t.setPlaceholder(opts.placeholder);
    return new ActionRowBuilder().addComponents(t);
  };
  const modal = new ModalBuilder().setCustomId(`rs:name:${cls}:${spec}:${role}${alt ? ':alt' : ''}`).setTitle(view.cut(`${alt ? 'Alt: ' : ''}${spec} ${cls}`, 45)).addComponents(
    input('name', alt ? 'Alt\'s name' : 'Character name', { required: true, min: 2, max: 24 }),
    ...(alt ? [] : [input('main', 'Is this your main? (yes / no)', { max: 3, placeholder: 'Your first character is your main automatically' })]),
    input('level', 'Level (optional)', { max: 2, placeholder: '1–60' }),
  );
  return i.showModal(modal);
}

async function nameModal(i) {
  const [, , cls, spec, role, mode] = i.customId.split(':');
  const alt = mode === 'alt';
  const done = (content) => (i.isFromMessage?.() ? i.update({ content, components: [] }) : i.reply({ content, ...EPHEMERAL }));
  const r = resolveRole(cls, spec, role);
  if (r.error) return done(r.error);
  const name = tidyName(i.fields.getTextInputValue('name'));
  if (badName(name)) return done(`${badName(name)} Press **Add a character** to try again.`);
  const field = (k) => { try { return i.fields.getTextInputValue(k).trim(); } catch { return ''; } };
  const main = field('main').toLowerCase();
  const level = field('level') ? levelFrom(field('level'), MAX_LEVEL) : null;
  if (level === false) return done(`"${field('level')}" isn't a level — use 1 to ${MAX_LEVEL}, or leave it blank. Press **Add a character** to try again.`);
  const existing = chars.byName(i.guildId, i.user.id, name);
  if (alt && existing?.is_main) return done(`**${existing.name}** is your main — give your alt a different name. Press **Add an alt** to try again.`);
  const existed = Boolean(existing);
  const c = chars.upsert(i.guildId, i.user.id, { name, cls, spec, role: r.role, makeMain: !alt && /^y/.test(main) });
  prof.applyClaims(i.guildId, i.user.id); // professions they posted before having a character
  await syncDiscordRoles(i.member, chars.main(i.guildId, i.user.id));
  await log(i.client, i.guildId, `📜 <@${i.user.id}> ${existed ? 'updated' : 'added'} ${c.name} (${spec} ${cls}) on the roster`);
  if (level) chars.setLevels(i.guildId, i.user.id, c.id, { level, skills: board.skillsOf(chars.get(c.id)) });
  if (level >= 60) await require('../level60').grant(i.guild, i.user.id);
  const fresh = chars.get(c.id);
  const lead = `${config.classes[cls].emoji} ${existed ? 'Updated' : 'Added'} **${c.name}** — ${spec} ${cls}${fresh.is_main ? ', your main' : ', an alt'}.`;
  if (!fresh.prof_set) return respond(i, setupPrompt(fresh, lead)); // professions are part of setup
  return done(`${lead} The roster updates in a moment.`);
}

// ---------- the professions step (part of setting up a character) ----------
const NONE = '__none__';
const MAX_LEVEL = 60;
const MAX_SKILL = 300;
// "47" → 47; blank → null; anything else (or out of range) → false.
const levelFrom = (text, max) => {
  const t = String(text ?? '').trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isInteger(n) && n >= 1 && n <= max ? n : false;
};
// Updates the message the button/menu was on, or replies if there isn't one.
const respond = (i, payload) => (i.isFromMessage?.() || i.isMessageComponent?.() ? i.update(payload) : i.reply({ ...payload, ...EPHEMERAL }));

// Every profession plus "None yet", with what they have pre-ticked. Picking is required — "None yet" is an answer.
function profMenu(c, customId, placeholder) {
  const mine = board.profsOf(c);
  return new StringSelectMenuBuilder().setCustomId(customId).setPlaceholder(placeholder).setMinValues(1).setMaxValues(Object.keys(config.professions).length + 1)
    .addOptions([
      { label: 'None yet — just leveling', value: NONE, emoji: '🌱', default: Boolean(c.prof_set && !mine.length) },
      ...Object.entries(config.professions).map(([p, d]) => ({ label: p, value: p, description: d.primary ? 'Primary' : 'Secondary', default: mine.includes(p) })),
    ]);
}
function setupPrompt(c, lead = '') {
  return {
    content: `${lead ? `${lead}
` : ''}**Last step — ${view.plain(c.name, 24)}'s professions?** Pick all that apply, or **None yet** if you're just leveling.`,
    components: [row(profMenu(c, `rs:setup:${c.id}`, '⚒️ Professions — or None yet'))],
  };
}
// Checks a professions pick; returns { picked } or { error }.
function readProfPick(values) {
  const picked = values.filter((p) => config.professions[p]);
  const primaries = picked.filter((p) => config.professions[p].primary);
  if (primaries.length > PRIMARY_MAX) return { error: `A character can only have ${PRIMARY_MAX} primary professions (you picked ${primaries.join(', ')}). Cooking, First Aid and Fishing don't count.` };
  return { picked };
}
async function setupSelect(i) {
  const c = ownChar(i, i.customId.split(':')[2]);
  if (!c) return say(i, 'That isn\'t one of your characters (or it was removed).');
  const r = readProfPick(i.values);
  if (r.error) return say(i, r.error);
  prof.setOn(c.id, r.picked);
  const fresh = chars.get(c.id);
  const btn = (id, label, style, emoji) => new ButtonBuilder().setCustomId(`rs:ed:${id}:${c.id}`).setLabel(label).setStyle(style).setEmoji(emoji);
  return i.update({
    content: `✅ **${view.plain(c.name, 24)}** is all set — ${board.profText(fresh, ', ')}. You're on the roster.
-# Optional: add your level${r.picked.length ? ' and profession skill' : ''} — or change anything later with **Edit character** on the roster.`,
    components: [new ActionRowBuilder().addComponents(btn('lv', 'Levels', ButtonStyle.Primary, '📈'), btn('back', 'More edits', ButtonStyle.Secondary, '✏️'))],
  });
}

// ---------- editing your characters ----------
// One panel per character: spec, off-spec, professions (saved as soon as you pick), plus rename / make main / remove.
// "off" mode is the quick Off-spec button: just the off-spec menu.
const specOptions = (c, pick) => Object.entries(config.classes[c.class]?.specs || {}).flatMap(([spec, rolesFor]) =>
  rolesFor.map((r) => ({ label: `${spec} — ${config.roles[r].name}`, value: `${spec}|${r}`, emoji: config.roles[r].emoji, default: pick(spec, r) })));
const PRIMARY_MAX = 2;

function panel(c, mode = 'edit', viewer = c.user_id) {
  const offLabel = c.offspec ? `${c.offspec} (${config.roles[c.offspec_role]?.name || c.offspec_role})` : 'none';
  const head = `${viewer !== c.user_id ? `🛡️ Editing <@${c.user_id}>'s character\n` : ''}${view.classEmoji(c.class)} **${view.plain(c.name, 24)}** — ${c.spec} ${c.class}${c.is_main ? ' · ⭐ main' : ''}`;
  const offMenu = new StringSelectMenuBuilder().setCustomId(`rs:ed:off:${c.id}:${mode}`).setPlaceholder('🔁 Off-spec')
    .addOptions([{ label: 'No off-spec', value: 'none', default: !c.offspec },
      ...specOptions(c, (spec, r) => spec === c.offspec && r === c.offspec_role).filter((o) => o.value !== `${c.spec}|${c.role}`)]);
  if (mode === 'off') {
    return { content: `${head}\nOff-spec: **${offLabel}**\n-# Pick the other spec you can play — it shows on the roster.`, components: [row(offMenu)] };
  }
  const specMenu = new StringSelectMenuBuilder().setCustomId(`rs:ed:spec:${c.id}`).setPlaceholder('🎯 Main spec')
    .addOptions(specOptions(c, (spec, r) => spec === c.spec && r === c.role));
  const btn = (id, label, style, opts = {}) => new ButtonBuilder().setCustomId(`rs:ed:${id}:${c.id}`).setLabel(label).setStyle(style).setDisabled(Boolean(opts.disabled));
  return {
    content: [head, `Level: **${c.level || '—'}** · Off-spec: **${offLabel}** · Professions: **${board.profText(c, ', ') || 'not set'}**`,
      `-# Changes save as soon as you pick them.${gearFor(c).length ? ' Add your skill level with 📈 Levels to see your total with gear.' : ''} Different class? Add it as a new character.`].join('\n'),
    components: [row(specMenu), row(offMenu), row(profMenu(c, `rs:ed:prof:${c.id}`, '⚒️ Professions — or None yet')), ...gearRow(c), new ActionRowBuilder().addComponents(
      btn('lv', 'Levels', ButtonStyle.Primary), btn('name', 'Rename', ButtonStyle.Secondary), btn('main', c.is_main ? 'Your main' : 'Make main', ButtonStyle.Secondary, { disabled: c.is_main }),
      btn('rm', 'Remove', ButtonStyle.Danger),
    )],
  };
}

// Skill gear for their gathering professions (Skinning / Mining / Herbalism): tick what you have. Only shown when it applies.
const gearFor = (c) => board.profsOf(c).flatMap((p) => (config.skillGear?.[p] || []).map((x) => ({ ...x, profession: p })));
function gearRow(c) {
  const list = gearFor(c);
  if (!list.length) return [];
  const mine = board.gearOf(c);
  return [row(new StringSelectMenuBuilder().setCustomId(`rs:ed:gear:${c.id}`).setPlaceholder('🧰 Skill gear — tick what you have').setMinValues(0).setMaxValues(list.length)
    .addOptions(list.map((x) => ({ label: x.name, value: x.id, description: `+${x.bonus} ${x.profession}${x.note ? ` · ${x.note}` : ''}`.slice(0, 100), default: mine.includes(x.id) }))))];
}

// The character from a button/menu id: your own, or anyone's if you're an officer.
const ownChar = (i, id) => {
  const c = chars.get(Number(id));
  return c && c.guild_id === i.guildId && (c.user_id === i.user.id || isOfficer(i)) ? c : null;
};
const panelFor = (i, c, mode) => panel(c, mode, i.user.id);
// Discord roles follow the owner's main — fetch them if an officer is the one editing.
async function syncOwner(i, userId) {
  const member = userId === i.user.id ? i.member : await i.guild?.members?.fetch?.(userId).catch(() => null);
  if (member) await syncDiscordRoles(member, chars.main(i.guildId, userId));
}

// Edit character / Off-spec buttons: straight to the panel with one character, else pick which one first.
const charMenu = (list, mode, placeholder = 'Which character?') => new StringSelectMenuBuilder().setCustomId(`rs:pick:${mode}`).setPlaceholder(placeholder)
  .addOptions(list.slice(0, 25).map((c) => ({ label: c.name, value: String(c.id), description: `${c.spec} ${c.class}${c.level ? ` · ${c.level}` : ''}${c.is_main ? ' · main' : ''}`, emoji: config.classes[c.class]?.emoji })));
function startEdit(i, mode) {
  const list = chars.list(i.guildId, i.user.id);
  const officer = isOfficer(i);
  if (!list.length && !officer) return say(i, 'You\'re not on the roster yet — press **Add a character** first.');
  if (list.length === 1 && !officer) return i.reply({ ...panelFor(i, list[0], mode), ...EPHEMERAL });
  const rows = list.length ? [row(charMenu(list, mode, 'Your characters'))] : [];
  if (officer) rows.push(row(new UserSelectMenuBuilder().setCustomId(`rs:who:${mode}`).setPlaceholder('🛡️ Officers: edit someone else\'s')));
  return i.reply({ content: mode === 'off' ? '🔁 Off-spec for which character?' : '✏️ Edit which character?', components: rows, ...EPHEMERAL });
}

// Officers picked a person: straight to their character, or pick which one.
function whoSelect(i) {
  if (!isOfficer(i)) return say(i, 'Only officers can edit other people\'s characters.');
  const mode = i.customId.split(':')[2] === 'off' ? 'off' : 'edit';
  const u = i.values[0];
  const list = chars.list(i.guildId, u);
  if (!list.length) return say(i, `<@${u}> isn't on the roster yet — they need to press **Add a character** first.`);
  if (list.length === 1) return i.update(panelFor(i, list[0], mode));
  return i.update({ content: `✏️ Which of <@${u}>'s characters?`, components: [row(charMenu(list, mode))] });
}

function pickSelect(i) {
  const c = ownChar(i, i.values[0]);
  if (!c) return say(i, 'That isn\'t one of your characters.');
  return i.update(panelFor(i, c, i.customId.split(':')[2] === 'off' ? 'off' : 'edit'));
}

async function editSelect(i) {
  const [, , what, id, mode] = i.customId.split(':');
  const c = ownChar(i, id);
  if (!c) return say(i, 'That isn\'t one of your characters (or it was removed).');
  if (what === 'spec') {
    const [spec, wanted] = i.values[0].split('|');
    const r = resolveRole(c.class, spec, wanted);
    if (r.error) return say(i, r.error);
    chars.upsert(i.guildId, c.user_id, { name: c.name, cls: c.class, spec, role: r.role });
    if (c.offspec === spec && c.offspec_role === r.role) chars.setOffspec(i.guildId, c.user_id, c.id, null); // can't be both
    if (c.is_main) await syncOwner(i, c.user_id);
  } else if (what === 'off') {
    const [spec, role] = i.values[0] === 'none' ? [null, null] : i.values[0].split('|');
    if (spec && spec === c.spec && role === c.role) return say(i, 'That\'s already the main spec — pick a different one.');
    chars.setOffspec(i.guildId, c.user_id, c.id, spec, role);
  } else if (what === 'gear') {
    const ok = new Set(gearFor(c).map((x) => x.id));
    chars.setGear(i.guildId, c.user_id, c.id, i.values.filter((v) => ok.has(v)));
  } else if (what === 'prof') {
    const r = readProfPick(i.values);
    if (r.error) return say(i, r.error);
    prof.setOn(c.id, r.picked);
  } else return undefined;
  return i.update(panelFor(i, chars.get(c.id), mode === 'off' ? 'off' : 'edit'));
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
    chars.setMain(i.guildId, c.user_id, c.id);
    await syncOwner(i, c.user_id);
    return i.update(panelFor(i, chars.get(c.id)));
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
  if (what === 'back') return i.update(panelFor(i, c));
  if (what === 'lv') {
    const skills = board.skillsOf(c);
    const input = (id, label, value, max) => {
      const t = new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(max);
      if (value) t.setValue(String(value));
      return new ActionRowBuilder().addComponents(t);
    };
    return i.showModal(new ModalBuilder().setCustomId(`rs:lv:${c.id}`).setTitle(view.cut(`${c.name} — levels`, 45)).addComponents(
      input('level', `Character level (1–${MAX_LEVEL}, optional)`, c.level, 2),
      ...levelProfs(c).map((p) => input(`sk:${p}`, view.cut(`${p} skill (1–${MAX_SKILL}, optional)`, 45), skills[p], 3)),
    ));
  }
  return undefined;
}

// The professions in the Levels form (it holds 5 boxes: character level + 4): their primaries, then Cooking and Fishing
// always (typing a skill there adds the profession), then First Aid if they have it and there's room.
const ALWAYS = ['Cooking', 'Fishing'];
function levelProfs(c) {
  const mine = board.profsOf(c);
  const primaries = mine.filter((p) => config.professions[p]?.primary);
  const rest = mine.filter((p) => !config.professions[p]?.primary && !ALWAYS.includes(p));
  return [...primaries, ...ALWAYS, ...rest].slice(0, 4);
}

// Hitting 60: give the Level 60 role and say so once.
async function ding(i, userId = i.user.id) {
  const l60 = require('../level60');
  if ((await l60.grant(i.guild, userId)) === 'added') {
    const content = userId === i.user.id ? `🎉 Ding! You've got the **${l60.roleName()}** role — new raid posts will ping you.` : `🎉 Gave <@${userId}> the **${l60.roleName()}** role.`;
    await i.followUp({ content, ...EPHEMERAL }).catch(() => {});
  }
}

async function levelsModal(i) {
  const c = ownChar(i, i.customId.split(':')[2]);
  if (!c) return say(i, 'That isn\'t one of your characters (or it was removed).');
  const field = (k) => { try { return i.fields.getTextInputValue(k); } catch { return ''; } };
  const level = levelFrom(field('level'), MAX_LEVEL);
  if (level === false) return say(i, `"${field('level').trim()}" isn't a level — use 1 to ${MAX_LEVEL}, or leave it blank.`);
  const skills = {};
  const inForm = levelProfs(c);
  for (const p of inForm) {
    const v = levelFrom(field(`sk:${p}`), MAX_SKILL);
    if (v === false) return say(i, `"${field(`sk:${p}`).trim()}" isn't a ${p} skill — use 1 to ${MAX_SKILL}, or leave it blank.`);
    if (v) skills[p] = v;
  }
  for (const [p, v] of Object.entries(board.skillsOf(c))) if (!inForm.includes(p)) skills[p] = v; // ones not in the form
  // A Cooking/Fishing skill they typed adds that profession if they didn't have it ticked.
  const mine = board.profsOf(c);
  const added = ALWAYS.filter((p) => skills[p] && !mine.includes(p));
  if (added.length) prof.setOn(c.id, [...mine, ...added]);
  chars.setLevels(i.guildId, c.user_id, c.id, { level, skills: Object.fromEntries(Object.entries(skills).filter(([p]) => mine.includes(p) || added.includes(p))) });
  await respond(i, panelFor(i, chars.get(c.id)));
  return ding(i, c.user_id);
}

async function renameModal(i) {
  const c = ownChar(i, i.customId.split(':')[2]);
  if (!c) return say(i, 'That isn\'t one of your characters (or it was removed).');
  const name = tidyName(i.fields.getTextInputValue('name'));
  if (badName(name)) return say(i, `${badName(name)} Try **Rename** again.`);
  if (!chars.rename(i.guildId, c.user_id, c.id, name)) return say(i, `${c.user_id === i.user.id ? 'You already have' : `<@${c.user_id}> already has`} a character called **${name}**.`);
  await log(i.client, i.guildId, `📜 <@${i.user.id}> renamed ${c.name} → ${name}`);
  return i.isFromMessage?.() ? i.update(panelFor(i, chars.get(c.id))) : say(i, `Renamed to **${name}**.`);
}

async function removeConfirm(i) {
  const c = ownChar(i, i.customId.split(':')[2]);
  if (!c) return say(i, 'That isn\'t one of your characters (or it\'s already gone).');
  chars.remove(i.guildId, c.user_id, c.id);
  prof.touch(i.guildId);
  await syncOwner(i, c.user_id);
  await log(i.client, i.guildId, `📜 <@${i.user.id}> removed ${c.name}${c.user_id === i.user.id ? '' : ` (<@${c.user_id}>'s)`} from the roster`);
  return i.update({ content: `🗑️ Removed **${c.name}**.`, components: [] });
}

// ---------- routing ----------
function button(i) {
  const action = i.customId.split(':')[1];
  if (action === 'add') return addButton(i);
  if (action === 'alt') return addButton(i, true);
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
  if (action === 'who') return whoSelect(i);
  if (action === 'ed') return editSelect(i);
  if (action === 'setup') return setupSelect(i);
  return undefined;
}
function modal(i) {
  if (i.customId.startsWith('rs:name:')) return nameModal(i);
  if (i.customId.startsWith('rs:nm:')) return renameModal(i);
  if (i.customId.startsWith('rs:lv:')) return levelsModal(i);
  return undefined;
}

module.exports = { button, select, modal, setupPrompt };
