// The registration panel in #professions: "Set my professions", "Find a crafter", "Clear mine".
const { ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');
const config = require('../config');
const { chars } = require('../db');
const prof = require('../professions');
const view = require('../view');
const { EPHEMERAL, say, log } = require('../services');

const MAX = 4;
const menu = (customId, placeholder, options, { min = 1, max = 1 } = {}) => new ActionRowBuilder().addComponents(
  new StringSelectMenuBuilder().setCustomId(customId).setPlaceholder(placeholder).setMinValues(min).setMaxValues(max).addOptions(options),
);

// Professions picker for one character (charId 0 = "no character yet", saved for when they make one).
function picker(charId, current, intro) {
  const options = prof.ALL.map((p) => ({
    label: p, value: p, default: current.includes(p),
    description: config.professions[p].primary ? undefined : 'Secondary — doesn\'t count toward your two',
  }));
  return {
    content: `${intro}\n-# Pick up to two main professions, plus any of Cooking, First Aid and Fishing.`,
    components: [menu(`pp:pick:${charId}`, 'Choose professions', options, { min: 1, max: MAX })],
  };
}

const currentOf = (g, u, charId) => (charId ? prof.list(chars.get(charId)?.professions)
  : prof.list(prof.claims.forUser(g, u).find((c) => !c.name_key)?.professions));

async function setButton(i) {
  const list = chars.list(i.guildId, i.user.id);
  if (!list.length) {
    return i.reply({ ...picker(0, currentOf(i.guildId, i.user.id, 0),
      'You don\'t have a character in the bot yet — no problem. Pick your professions and they\'ll attach to the first character you add (`/char add`, or press Sign Up on any raid).'), ...EPHEMERAL });
  }
  if (list.length === 1) return i.reply({ ...picker(list[0].id, prof.list(list[0].professions), `Professions for **${list[0].name}**:`), ...EPHEMERAL });
  const options = list.slice(0, 25).map((c) => ({
    label: c.name, value: String(c.id), emoji: config.classes[c.class]?.emoji,
    description: `${c.spec} ${c.class}${prof.list(c.professions).length ? ` · ${prof.list(c.professions).join(', ')}` : ''}`.slice(0, 100),
  }));
  return i.reply({ content: 'Which character?', components: [menu('pp:char', 'Choose a character', options)], ...EPHEMERAL });
}

async function charSelect(i) {
  const c = chars.get(Number(i.values[0]));
  if (!c || c.user_id !== i.user.id) return i.update({ content: 'That character isn\'t yours.', components: [] });
  return i.update(picker(c.id, prof.list(c.professions), `Professions for **${c.name}**:`));
}

async function pickSelect(i) {
  const charId = Number(i.customId.split(':')[2]);
  const picked = i.values.filter((p) => config.professions[p]);
  const primaries = picked.filter((p) => config.professions[p].primary);
  if (primaries.length > 2) {
    return i.update(picker(charId, picked.filter((p) => !config.professions[p].primary),
      `⚠️ That's ${primaries.length} main professions (${primaries.join(', ')}) — a character can only have two. Try again:`));
  }
  if (charId) {
    const c = chars.get(charId);
    if (!c || c.user_id !== i.user.id) return i.update({ content: 'That character isn\'t yours.', components: [] });
    prof.setOn(c.id, picked);
    await log(i.client, i.guildId, `⚒️ <@${i.user.id}> set ${c.name}'s professions: ${picked.join(', ')}`);
    return i.update({ content: `⚒️ Saved — **${c.name}**: ${picked.join(', ')}`, components: [] });
  }
  prof.claims.put(i.guildId, i.user.id, '', picked);
  return i.update({ content: `⚒️ Saved: ${picked.join(', ')}. They'll go onto the first character you add.`, components: [] });
}

async function findButton(i) {
  const options = prof.ALL.map((p) => ({ label: p, value: p }));
  return i.reply({ content: 'Which profession are you looking for?', components: [menu('pp:find', 'Choose a profession', options)], ...EPHEMERAL });
}

async function findSelect(i) {
  const p = i.values[0];
  const row = prof.overview(i.guildId).find((r) => r.profession === p);
  if (!row?.people.length) return i.update({ content: `Nobody has registered ${p} yet.`, components: [] });
  const lines = row.people.map((x) => `${x.name ? `**${view.plain(x.name, 40)}**` : '*no character yet*'} · <@${x.user_id}>`);
  return i.update({ content: '', embeds: [view.panel(`⚒️ ${p} — ${row.people.length}`).setDescription(view.fitLines(lines))], components: [] });
}

async function clearButton(i) {
  const g = i.guildId;
  let n = 0;
  for (const c of chars.list(g, i.user.id)) if (prof.list(c.professions).length) { prof.setOn(c.id, []); n++; }
  for (const c of prof.claims.forUser(g, i.user.id)) { prof.claims.drop(g, i.user.id, c.name_key); n++; }
  return say(i, n ? '🧹 Cleared your professions.' : 'You didn\'t have any professions registered.');
}

const BUTTONS = { set: setButton, find: findButton, clear: clearButton };
const SELECTS = { char: charSelect, pick: pickSelect, find: findSelect };
const button = (i) => BUTTONS[i.customId.split(':')[1]]?.(i);
const select = (i) => SELECTS[i.customId.split(':')[1]]?.(i);

module.exports = { button, select };
