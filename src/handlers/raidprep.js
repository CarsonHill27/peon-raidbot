// Raid prep: the raid guide (entrances, bosses, door, rep, tips) and per-class consumable lists with Wowhead links.
// From the "Raid guide" / "My consumes" buttons on raid posts, and /raidguide and /consumes.
const { ActionRowBuilder, StringSelectMenuBuilder, EmbedBuilder } = require('discord.js');
const config = require('../config');
const { chars, raids, signups, settings } = require('../db');
const info = require('../raidinfo');
const cons = require('../consumes');
const view = require('../view');
const { resetWeek } = require('../time');
const { EPHEMERAL, say } = require('../services');

// ---------- the guide ----------
function guideMessage(kind) {
  const r = info[kind];
  const next = resetWeek(Math.floor(Date.now() / 1000)).end;
  const e = new EmbedBuilder().setColor(0xe74c3c).setTitle(`📖 ${r.name}`)
    .setDescription([
      r.blurb,
      `**${r.size} players** · level ${r.level}\n-# ${r.comp}`,
      r.requirements,
      `-# Resets weekly — next reset <t:${next}:F> (<t:${next}:R>).`,
    ].join('\n\n'))
    .addFields({ name: '🚪 Getting there', value: view.cut([...r.entrances.map((x) => `• ${x}`), r.entranceNote ? `-# ${r.entranceNote}` : null].filter(Boolean).join('\n'), 1024) });
  r.sections.forEach((sec, n) => {
    const last = n === r.sections.length - 1;
    e.addFields({
      name: `⚔️ ${sec.name}`,
      value: view.cut([sec.note ? `-# ${sec.note}` : null, ...sec.bosses.map((b) => `• ${b}`), last && r.orderNote ? `-# ${r.orderNote}` : null].filter(Boolean).join('\n'), 1024),
    });
  });
  if (r.reputation.length) e.addFields({ name: '🏅 Reputation & quests', value: view.cut(r.reputation.map((x) => `• ${x}`).join('\n'), 1024) });
  if (r.tips.length) e.addFields({ name: '💡 Good to know', value: view.cut(r.tips.map((x) => `• ${x}`).join('\n'), 1024) });
  e.addFields({ name: '🔗 Guides', value: r.links.map(([t, u]) => `[${t}](${u})`).join(' · ') });
  e.setFooter({ text: `Launch-week info — boss mechanics weren't public yet · ${view.TAG}` });
  return { embeds: [e] };
}

// ---------- consumables ----------
// "Major Spellstone or Major Firestone (fire)" → each name linked to Wowhead, notes kept as plain text.
function linked(text) {
  const m = text.match(/^(.*?)(\s*\(.*\))?$/);
  const names = m[1].split(/\s+or\s+/);
  return `${names.map((n) => `[${n}](${cons.link(n)})`).join(' or ')}${m[2] || ''}`;
}
const list = (items) => items.map((x) => `• ${linked(x)}`).join('\n');

function consumesMessage(g, key, { who = null, pick = true } = {}) {
  const b = cons.builds[key];
  const s = settings.get(g);
  const order = s.orders_board_id ? `\n⚗️ Need some made? Press **Order** on the [crafting board](https://discord.com/channels/${g}/${s.orders_board_id}).` : '';
  const e = new EmbedBuilder().setColor(0x2ecc71).setTitle(`🧪 ${b.label} — raid consumables`)
    .setDescription(`${who ? `For **${view.plain(who.name, 24)}** · ${who.spec} ${who.class}\n` : ''}-# ${cons.rules.join('\n-# ')}${order}`);
  const field = (name, items, extra) => {
    if (!items?.length && !extra) return;
    e.addFields({ name, value: view.cut([items?.length ? list(items) : null, extra].filter(Boolean).join('\n'), 1024), inline: true });
  };
  field('🧪 Flask', b.flask, b.raidFlask ? `-# In Hyjal & Barrow: ${linked(b.raidFlask)}` : null);
  field('⚗️ Elixirs', b.elixirs);
  field('🍖 Food', b.food);
  field('🗡️ Weapon', b.weapon);
  field('💊 Potions', b.potions);
  field('➕ Extras', b.extras);
  e.setFooter({ text: `Links open Wowhead (Forever) · from Wowhead's guide + swingtimer sims, Dec 2026 · ${view.TAG}` });
  const components = pick ? [new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('cs:pick').setPlaceholder('See another class / spec')
    .addOptions(Object.entries(cons.builds).map(([k, x]) => ({ label: x.label, value: k, emoji: config.classes[x.cls]?.emoji, default: k === key }))))] : [];
  return { embeds: [e], components };
}

// The character to suggest for: the one they signed up with for this raid, else their main.
function charFor(g, u, raid) {
  const s = raid ? signups.get(raid.id, u) : null;
  const c = s?.char_id ? chars.get(s.char_id) : null;
  return c || chars.main(g, u) || null;
}
const keyFor = (c) => (c ? cons.buildFor(c.class, c.spec, c.role) : null);

// ---------- buttons / commands ----------
async function guideButton(i) {
  const raid = raids.get(Number(i.customId.split(':')[1]));
  if (!raid || !info[raid.kind]) return say(i, 'No guide for this one.');
  return i.reply({ ...guideMessage(raid.kind), ...EPHEMERAL });
}

async function consumesButton(i) {
  const raid = raids.get(Number(i.customId.split(':')[1]));
  const c = charFor(i.guildId, i.user.id, raid);
  const key = keyFor(c);
  if (!key) {
    const first = Object.keys(cons.builds)[0];
    return i.reply({ ...consumesMessage(i.guildId, first), content: 'You don\'t have a character on the roster yet — pick your class and spec below.', ...EPHEMERAL });
  }
  return i.reply({ ...consumesMessage(i.guildId, key, { who: c }), ...EPHEMERAL });
}

function pickSelect(i) {
  const key = i.values[0];
  if (!cons.builds[key]) return say(i, 'Pick one from the list.');
  return i.update({ ...consumesMessage(i.guildId, key), content: '' });
}

async function raidGuideCommand(i) {
  const kind = i.options.getString('raid');
  if (!info[kind]) return say(i, 'Pick a raid from the list.');
  const share = i.options.getBoolean('share');
  return i.reply({ ...guideMessage(kind), ...(share ? {} : EPHEMERAL) });
}

async function consumesCommand(i) {
  const share = i.options.getBoolean('share');
  const asked = i.options.getString('build');
  const c = asked ? null : chars.main(i.guildId, i.user.id);
  const key = asked || keyFor(c);
  if (!key) return say(i, 'Pick a class and spec with the `build` option — or add your main on the roster so I can pick it for you.');
  return i.reply({ ...consumesMessage(i.guildId, key, { who: c, pick: !share }), ...(share ? {} : EPHEMERAL) });
}

const button = (i) => (i.customId.startsWith('rg:') ? guideButton(i) : consumesButton(i));
const select = (i) => (i.customId === 'cs:pick' ? pickSelect(i) : undefined);

module.exports = { button, select, raidGuideCommand, consumesCommand, guideMessage, consumesMessage };
