// Raid prep: the raid guide (entrances, bosses, door, rep, tips) and per-class consumable lists with Wowhead links.
// From the "Raid guide" / "My consumes" buttons on raid posts, and /raidguide and /consumes.
const { ActionRowBuilder, StringSelectMenuBuilder, EmbedBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('../config');
const { chars, raids, signups, settings } = require('../db');
const info = require('../raidinfo');
const cons = require('../consumes');
const view = require('../view');
const { resetWeek } = require('../time');
const { EPHEMERAL, say, isOfficer, log } = require('../services');
const roster = require('../roster');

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
  e.setFooter({ text: `Updated ${r.updated || 'at launch'} · ${view.TAG}` });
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

// tier: 'full' (the default — everything, flasks included) or 'budget' (cheap and easy to make, no flasks).
function consumesMessage(g, key, { who = null, pick = true, tier = cons.defaultTier, kind = null } = {}) {
  const b = cons.listFor(key, tier, kind);
  const s = settings.get(g);
  const order = s.orders_board_id ? `\n⚗️ Need some made? Press **Order** on the [crafting board](https://discord.com/channels/${g}/${s.orders_board_id}).` : '';
  const head = tier === 'full'
    ? '🏆 **Full list** — everything, flasks included (they\'re ~20g now). 💰 Budget is a button away for cheap nights.'
    : `💰 **Budget list** — ${cons.budgetRule}`;
  const e = new EmbedBuilder().setColor(tier === 'full' ? 0x9b59b6 : 0x2ecc71).setTitle(`🧪 ${b.label} — ${cons.tiers[tier]} consumables`)
    .setDescription(`${who ? `For **${view.plain(who.name, 24)}** · ${who.spec} ${who.class}\n` : ''}${head}\n-# ${cons.rules.join('\n-# ')}${order}`);
  const field = (name, items, extra) => {
    if (!items?.length && !extra) return;
    e.addFields({ name, value: view.cut([items?.length ? list(items) : null, extra].filter(Boolean).join('\n'), 1024), inline: true });
  };
  field('🧪 Flask', b.flask, b.raidFlask ? `-# In Hyjal & Barrow: ${linked(b.raidFlask)}` : tier === 'full' ? null : '-# Skip it tonight — flasks are on the 🏆 full list.');
  // The ✅ note goes first so nobody has to guess whether the elixirs overlap (-# doesn't render inside fields).
  if (b.elixirs?.length) e.addFields({ name: '⚗️ Elixirs', value: view.cut(`${cons.elixirNote}\n${list(b.elixirs)}`, 1024), inline: true });
  field('🍖 Food', b.food);
  field('🗡️ Weapon', b.weapon);
  field('💊 Potions', b.potions);
  field('➕ Extras', b.extras);
  e.setFooter({ text: `Links open Wowhead (Forever) · from Wowhead's guide + swingtimer sims, Dec 2026 · ${view.TAG}` });
  const other = tier === 'full' ? 'budget' : 'full';
  const components = pick ? [
    new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId(`cs:pick:${tier}`).setPlaceholder('See another class / spec')
      .addOptions(Object.entries(cons.builds).map(([k, x]) => ({ label: x.label, value: k, emoji: config.classes[x.cls]?.emoji, default: k === key })))),
    new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`cs:tier:${other}:${key}${kind ? `:${kind}` : ''}`)
      .setLabel(other === 'full' ? 'Full list (flasks & all)' : 'Budget list (no flasks)').setEmoji(other === 'full' ? '🏆' : '💰').setStyle(ButtonStyle.Secondary)),
  ] : [];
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
// rg:<raidId> from a raid card, or rg:k:<kind> from a #raid-reports post (no raid post needed).
async function guideButton(i) {
  const p = i.customId.split(':');
  const kind = p[1] === 'k' ? p[2] : raids.get(Number(p[1]))?.kind;
  if (!kind || !info[kind]) return say(i, 'No guide for this one.');
  return i.reply({ ...guideMessage(kind), ...EPHEMERAL });
}

// cs:<raidId> from a raid card, or cs:k:<kind> from a #raid-reports post.
async function consumesButton(i) {
  const p = i.customId.split(':');
  const raid = p[1] === 'k' ? { kind: p[2], guild_id: i.guildId } : raids.get(Number(p[1]));
  const c = charFor(i.guildId, i.user.id, p[1] === 'k' ? null : raid);
  const key = keyFor(c);
  if (!key) {
    const first = Object.keys(cons.builds)[0];
    return i.reply({ ...consumesMessage(i.guildId, first), content: 'You don\'t have a character on the roster yet — pick your class and spec below.', ...EPHEMERAL });
  }
  return i.reply({ ...consumesMessage(i.guildId, key, { who: c, kind: raid?.kind }), ...EPHEMERAL });
}

function pickSelect(i) {
  const key = i.values[0];
  if (!cons.builds[key]) return say(i, 'Pick one from the list.');
  const tier = i.customId.split(':')[2] === 'budget' ? 'budget' : 'full';
  return i.update({ ...consumesMessage(i.guildId, key, { tier }), content: '' });
}
// 🏆 / 💰 switch on someone's list.
function tierButton(i) {
  const [, , tier, key, kind] = i.customId.split(':');
  if (!cons.builds[key]) return say(i, 'That list is gone — press 🧪 My consumes again.');
  return i.update({ ...consumesMessage(i.guildId, key, { tier: tier === 'budget' ? 'budget' : 'full', kind: cons.forRaid[kind] ? kind : null }), content: '' });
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
  const tier = i.options.getBoolean('budget') ? 'budget' : 'full';
  return i.reply({ ...consumesMessage(i.guildId, key, { who: c, pick: !share, tier }), ...(share ? {} : EPHEMERAL) });
}

// ---------- the raid shopping list (officers) ----------
// Everything the people on a raid's roster will want, added up and split by type, with who makes each thing.
const whenText = (raid) => (raid.flexible ? (raid.flex_day ? `${require('../time').dayName(raid.flex_day)}, time TBD` : 'no time yet') : `<t:${raid.start_ts}:F>`);
function shopping(raid, tier = cons.defaultTier) {
  const going = signups.forRaid(raid.id).filter(roster.isIn);
  const people = going.filter((s) => s.char_id && s.class);
  return { going, people, list: cons.shoppingList(people, tier, raid.kind) };
}
// tier: 'full' (default) or 'budget'. Buttons: sh:<action>:<tier>:<raidId>.
function shoppingMessage(raid, { buttons = true, tier = cons.defaultTier } = {}) {
  const s = settings.get(raid.guild_id);
  const { going, people, list } = shopping(raid, tier);
  const legend = [...new Set(list.filter((x) => x.desk).map((x) => x.desk))].map((d) => `${config.commissions[d]?.emoji || '🔨'} ${d}`).join(' · ');
  const e = new EmbedBuilder().setColor(tier === 'full' ? 0x9b59b6 : 0xf39c12).setTitle(`🧾 ${cons.tiers[tier]} shopping list — ${raid.title}`)
    .setDescription([
      `${whenText(raid)} · **${people.length}** on the roster${going.length > people.length ? ` (${going.length - people.length} without a character, not counted)` : ''}`,
      tier === 'full' ? '🏆 **Full** — everything, flasks included. Switch to 💰 Budget for a cheap night.' : '💰 **Budget** — cheap stuff and easy recipes, no flasks.',
      `-# Rough amounts for one raid night per person who uses it: flasks ×${cons.perNight.flask}, elixirs ×${cons.perNight.elixirs}, food ×${cons.perNight.food}, weapon ×${cons.perNight.weapon}, potions ×${cons.perNight.potions}. Everyone's list is in 🧪 My consumes.`,
      legend ? `-# Made by: ${legend} · 📜 = not crafted · the number after each item = people using it` : null,
    ].filter(Boolean).join('\n'));
  for (const [cat, label] of cons.categories) {
    // One short line per item (phone-friendly, and a full 10-man list stays under Discord's size limits). Links live
    // in everyone's own 🧪 My consumes list.
    const lines = list.filter((x) => x.cat === cat).map((x) => {
      const src = x.desk ? config.commissions[x.desk]?.emoji || '🔨' : '📜';
      const where = x.desk ? '' : sourceNote(x) || x.note || '';
      return `${src} **${x.qty}×** ${x.name} · ${x.people}${where ? ` — ${where}` : ''}`;
    });
    // A long category spills into a second field instead of being cut off.
    let chunk = [];
    let first = true;
    const flush = () => { if (chunk.length) e.addFields({ name: first ? label : '\u200b', value: chunk.join('\n') }); chunk = []; first = false; };
    for (const l of lines) { if ([...chunk, l].join('\n').length > 1000) flush(); chunk.push(l); }
    flush();
  }
  if (!list.length) e.addFields({ name: 'Nothing yet', value: 'Nobody with a character is on the roster for this one yet.' });
  e.setFooter({ text: `Raid #${raid.id} · ${view.TAG}` });
  const canOrder = Boolean(s.orders_forum_id || s.commissions_channel_id) && list.some((x) => x.desk);
  const other = tier === 'full' ? 'budget' : 'full';
  const components = buttons ? [new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`sh:post:${tier}:${raid.id}`).setLabel('Post in channel').setStyle(ButtonStyle.Secondary).setEmoji('📣'),
    new ButtonBuilder().setCustomId(`sh:order:${tier}:${raid.id}`).setLabel('Put on the order board').setStyle(ButtonStyle.Primary).setEmoji('🛒').setDisabled(!canOrder),
    new ButtonBuilder().setCustomId(`sh:mats:${tier}:${raid.id}`).setLabel('Mats to gather').setStyle(ButtonStyle.Secondary).setEmoji('🧺'),
    new ButtonBuilder().setCustomId(`sh:show:${other}:${raid.id}`).setLabel(other === 'full' ? 'Full list' : 'Budget list').setStyle(ButtonStyle.Secondary).setEmoji(other === 'full' ? '🏆' : '💰'),
  )] : [];
  return { embeds: [e], components, allowedMentions: { parse: [] } };
}
// ---------- 🧺 what to gather for a raid ----------
// Every material the craftable items on the list need, added up and grouped by who gathers it (fish, herbs, ore…),
// with where to find each. Things nobody crafts (Juju, runes…) aren't here — they're 📜 on the shopping list.
function gatherMessage(raid, tier = cons.defaultTier) {
  const mats = require('../mats');
  const { list } = shopping(raid, tier);
  const craft = list.filter((x) => x.desk || /First Aid/.test(sourceNote(x)));
  const { groups, missing } = mats.gatherList(craft.map((x) => ({ name: x.name, qty: x.qty })));
  const e = new EmbedBuilder().setColor(0x16a085).setTitle(`🧺 Mats to gather — ${raid.title}`)
    .setDescription([
      `For the ${cons.tiers[tier]} shopping list (${whenText(raid)}). Everything the crafted items need, added up.`,
      '-# Zones are where it\'s common, not the only spots. Stonescale Oil / Fire Oil are counted as the fish they\'re made from.',
    ].join('\n'));
  for (const [label, rows] of groups) {
    let chunk = [];
    let first = true;
    const flush = () => { if (chunk.length) e.addFields({ name: first ? label : '​', value: chunk.join('\n') }); chunk = []; first = false; };
    for (const l of rows) { if ([...chunk, l].join('\n').length > 1000) flush(); chunk.push(l); }
    flush();
  }
  if (missing.length) e.addFields({ name: '❓ No recipe on file yet', value: view.cut(missing.join(', '), 1000) });
  if (!groups.length) e.addFields({ name: 'Nothing to gather', value: 'Nothing on this list is crafted.' });
  e.setFooter({ text: `Forever recipes from wowf.io · ${view.TAG}` });
  return { embeds: [e], allowedMentions: { parse: [] } };
}

// The "where it comes from" note for things no desk makes (quest, drop, class-made).
const sourceNote = (x) => cons.sourceOf(x.name, x.cat).note || '';

async function shopButton(i) {
  // sh:<raidId> (from the raid card) or sh:<action>:<tier>:<raidId> (from the list itself)
  const parts = i.customId.split(':');
  const action = parts.length >= 3 ? parts[1] : 'show';
  const tier = parts.length === 4 ? (parts[2] === 'budget' ? 'budget' : 'full') : cons.defaultTier;
  const raid = raids.get(Number(parts.at(-1)));
  if (!raid) return say(i, 'That raid is gone.');
  if (!isOfficer(i, raid)) return say(i, 'The shopping list is for officers and the raid leader. Your own list is under 🧪 **My consumes**.');
  if (action === 'show') return parts.length === 4 ? i.update(shoppingMessage(raid, { tier })) : i.reply({ ...shoppingMessage(raid, { tier }), ...EPHEMERAL });
  if (action === 'post') {
    await i.channel.send(shoppingMessage(raid, { buttons: false, tier }));
    return i.update({ content: '📣 Posted it in the channel.', embeds: [], components: [] });
  }
  if (action === 'order') return orderAll(i, raid, tier);
  if (action === 'mats') return i.reply({ ...gatherMessage(raid, tier), ...EPHEMERAL });
  return undefined;
}

// Puts every craftable item on the order board in one go: one order per item, no ping per order, then one ping per
// desk's crafters (only those taking orders). Pressing it twice for the same raid does nothing the second time.
async function orderAll(i, raid, tier = cons.defaultTier) {
  const co = require('../commissions');
  const tag = `🧾 Raid #${raid.id}`;
  if (co.orders.open(i.guildId).some((o) => (o.notes || '').startsWith(tag))) return say(i, `The orders for **${raid.title}** are already on the board. Cancel those first if you want to redo them.`);
  const todo = shopping(raid, tier).list.filter((x) => x.desk && config.commissions[x.desk]);
  if (!todo.length) return say(i, 'Nothing on this list can be ordered from a crafting desk.');
  await i.deferUpdate();
  const made = {};
  let failed = 0;
  for (const x of todo) {
    const r = await co.createOrder({
      guild_id: i.guildId, requester_id: i.user.id, channel_id: i.channelId, profession: x.desk, item: x.name, qty: x.qty,
      need_by_ts: raid.flexible ? null : raid.start_ts, notes: `${tag} ${raid.title} — for ${x.people} ${x.people === 1 ? 'person' : 'people'}`, quiet: true,
    });
    if (r.id) made[x.desk] = (made[x.desk] || 0) + 1; else failed += 1;
  }
  // One heads-up for the crafters, in the order board's own post (or the commissions channel).
  const s = settings.get(i.guildId);
  const pings = [...new Set(Object.keys(made).flatMap((d) => co.available(i.guildId, d).map((c) => c.user_id)))].filter((u) => u !== i.user.id);
  const summary = Object.entries(made).map(([d, n]) => `${config.commissions[d].emoji} ${d} ${n}`).join(' · ');
  try {
    const where = await i.client.channels.fetch(s.orders_board_id || s.commissions_channel_id);
    await where.send({ content: `🧾 **Raid orders for ${raid.title}** (${whenText(raid)}): ${summary}${pings.length ? `\n${pings.map((u) => `<@${u}>`).join(' ')}` : ''}\n-# Each order has its mats in a second post. Everything to gather is below 👇`, allowedMentions: { users: pings } });
    await where.send(gatherMessage(raid, tier));
  } catch { /* the orders are up either way */ }
  await log(i.client, i.guildId, `🧾 <@${i.user.id}> put ${Object.values(made).reduce((a, b) => a + b, 0)} raid orders on the board for #${raid.id} ${raid.title}`);
  return i.editReply({ content: `🛒 Put **${Object.values(made).reduce((a, b) => a + b, 0)} orders** on the board for **${raid.title}** — ${summary}.${failed ? ` (${failed} couldn't be posted.)` : ''} Crafters taking orders got one ping.`, embeds: [], components: [] });
}

const button = (i) => (i.customId.startsWith('rg:') ? guideButton(i) : i.customId.startsWith('sh:') ? shopButton(i) : i.customId.startsWith('cs:tier:') ? tierButton(i) : consumesButton(i));
const select = (i) => (i.customId.startsWith('cs:pick') ? pickSelect(i) : undefined);

module.exports = { button, select, raidGuideCommand, consumesCommand, guideMessage, consumesMessage, shoppingMessage, gatherMessage };
