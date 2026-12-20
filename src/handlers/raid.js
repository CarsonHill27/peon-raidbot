// /raid and /lfg
const { AttachmentBuilder, ActionRowBuilder, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
const config = require('../config');
const { chars, raids, signups, reserves, settings, guests } = require('../db');
const roster = require('../roster');
const view = require('../view');
const { parseWhen } = require('../time');
const {
  EPHEMERAL, say, isLive, zoneFor, isOfficer, isAdmin, assignVoice, refreshRaid, announcePromotions, syncEvent, createRaid, finishRaid, log, chunk, touchCalendar, reminderMarks,
} = require('../services');

const pingList = (list) => list.map((s) => `<@${s.user_id}>`);
// Registered raiders (anyone with a character) who haven't touched this signup at all.
function missingFor(raid) {
  const answered = new Set(signups.forRaid(raid.id).map((s) => s.user_id));
  const pugs = guests.ids(raid.guild_id); // guests only answer the raids they came for
  return chars.mains(raid.guild_id).filter((c) => !answered.has(c.user_id) && !pugs.has(c.user_id));
}

// /raid guest user [member]: officers hand out a guest pass, or turn a guest into a full member.
async function guestCmd(i) {
  if (!isOfficer(i, null)) return say(i, 'Only officers can hand out guest passes.');
  const user = i.options.getUser('user');
  const gp = require('../guests');
  if (i.options.getBoolean('member')) {
    const was = await gp.makeMember(i.guild, user.id);
    await log(i.client, i.guildId, `🎟️ <@${i.user.id}> made <@${user.id}> a guild member${was ? ' (was a guest)' : ''}`);
    return say(i, was ? `<@${user.id}> is a guild member now: Guest role off, and their characters are back on the roster.` : `<@${user.id}> wasn't a guest, so nothing changed.`);
  }
  const role = await gp.give(i.guild, user.id, i.user.id);
  await log(i.client, i.guildId, `🎟️ <@${i.user.id}> gave <@${user.id}> a guest pass`);
  return say(i, `🎟️ <@${user.id}> has a guest pass${role ? ` (${role})` : ''}. They'll show as a guest on the cards and stay off the roster. The role comes off once their last event is over.`);
}

async function sendChunks(i, header, mentions) {
  const parts = chunk(mentions);
  await i.reply({ content: `${header}\n${parts[0]}` });
  for (const p of parts.slice(1)) await i.followUp({ content: p });
}

async function create(i) {
  if (!isOfficer(i)) return say(i, 'Only officers can post raids. (Anyone can use `/lfg` for a dungeon run.)');
  if ((i.options.getChannel('channel') || i.options.getChannel('voice')) && !isAdmin(i)) {
    return say(i, 'Only server admins can choose the channel or voice channel by hand. Leave those two options off and I\'ll use the usual ones.');
  }
  const kind = i.options.getString('raid');
  const preset = config.raids[kind];
  const size = preset ? preset.size : i.options.getInteger('size') || 10;
  const comp = preset ? preset.comp : config.customComps[size];
  const when = parseWhen(i.options.getString('when'), { zone: zoneFor(i), whenever: true });
  if (when.error) return say(i, when.error);
  const title = i.options.getString('title') || (preset ? preset.name : 'Guild event');
  // Where it goes: the channel picked on the command, else the server's raid-recruitment channel, else right here.
  const homeId = settings.get(i.guildId).raid_channel_id;
  const channel = i.options.getChannel('channel') || (homeId ? await i.client.channels.fetch(homeId).catch(() => null) : null) || i.channel;

  await i.deferReply(EPHEMERAL);
  let raid;
  try {
    raid = await createRaid(i.client, {
      guild_id: i.guildId, channel_id: channel.id, kind, title, start_ts: when.ts, size, flexible: when.flexible ? 1 : 0, flex_day: when.day || null,
      cap_tank: comp.tank, cap_healer: comp.healer, cap_dps: comp.dps, leader_id: i.user.id,
      notes: i.options.getString('notes'),
      repeat_days: when.flexible ? 0 : i.options.getInteger('repeat') || 0, // no time yet → nothing to repeat or close early
      deadline_min: when.flexible ? 0 : (i.options.getInteger('deadline') || 0) * 60,
      sr_count: i.options.getInteger('soft_reserves') || 0,
      // Raids are level-60 content: ping the Level 60 role unless another role was picked.
      mention_role_id: i.options.getRole('mention')?.id || (config.raids[kind] ? require('../level60').roleIn(i.guild)?.id : null) || null,
      want_thread: i.options.getBoolean('thread') ? 1 : 0,
      duration_min: Math.round((i.options.getNumber('hours') || config.defaultDurationMinutes / 60) * 60),
      voice_channel_id: i.options.getChannel('voice')?.id || null,
    });
  } catch (e) {
    return i.editReply(`Couldn't post in ${channel} — I need View Channel, Send Messages and Embed Links there. (${e.message})`);
  }
  if (raid.flexible) {
    await log(i.client, i.guildId, `🆕 <@${i.user.id}> posted #${raid.id} **${raid.title}** — whenever (interest check)`);
    return i.editReply(`Posted **${raid.title}** #${raid.id} in ${channel} as ${raid.flex_day ? `🕓 **${require('../time').dayName(raid.flex_day)}, time TBD**` : 'a 🕓 **whenever** interest check'} — no time, voice channel, reminders or Events entry yet. Press **Set a time** on it once there's enough interest; everyone who signed up gets pinged. ${view.raidLink(raid)}`);
  }
  await log(i.client, i.guildId, `🆕 <@${i.user.id}> posted #${raid.id} **${raid.title}** for <t:${raid.start_ts}:F>`);
  return i.editReply(`Posted **${raid.title}** #${raid.id} in ${channel} for <t:${raid.start_ts}:F>. ${view.raidLink(raid)}${raid.voice_channel_id ? `\n🔊 Voice: <#${raid.voice_channel_id}>` : ''}\n-# I read "${i.options.getString('when')}" as ${zoneFor(i)} time. Wrong zone? \`/me timezone\`, then \`/raid reschedule\`.`);
}

async function edit(i, raid) {
  const o = i.options;
  if (o.getChannel('voice') && !isAdmin(i)) return say(i, 'Only server admins can move a raid to a different voice channel.');
  const changes = {};
  const put = (col, val) => { if (val !== null && val !== undefined) changes[col] = val; };
  put('title', o.getString('title'));
  put('notes', o.getString('notes'));
  put('cap_tank', o.getInteger('tanks'));
  put('cap_healer', o.getInteger('healers'));
  put('cap_dps', o.getInteger('dps'));
  put('sr_count', o.getInteger('soft_reserves'));
  put('repeat_days', o.getInteger('repeat'));
  put('leader_id', o.getUser('leader')?.id);
  put('voice_channel_id', o.getChannel('voice')?.id);
  if (o.getInteger('deadline') !== null) { changes.deadline_min = o.getInteger('deadline') * 60; changes.deadline_done = 0; }
  if (!Object.keys(changes).length) return say(i, 'Nothing to change — fill in at least one option.');

  const merged = { ...raid, ...changes };
  if ('cap_tank' in changes || 'cap_healer' in changes || 'cap_dps' in changes) changes.size = merged.cap_tank + merged.cap_healer + merged.cap_dps;
  raids.update(raid.id, changes);
  const fresh = raids.get(raid.id);
  // Bigger caps may free up room for people who were auto-benched.
  if (fresh.status === 'open') await announcePromotions(i.client, fresh, roster.promote(fresh));
  await refreshRaid(i.client, raid.id);
  if (['title', 'notes', 'leader_id', 'sr_count', 'cap_tank', 'cap_healer', 'cap_dps'].some((k) => k in changes) || 'voice_channel_id' in changes) await syncEvent(i.client, raids.get(raid.id), 'upsert');
  await log(i.client, i.guildId, `✏️ <@${i.user.id}> edited #${raid.id} ${fresh.title} (${Object.keys(changes).join(', ')})`);
  return say(i, `Updated #${raid.id}.`);
}

async function exportRaid(i, raid) {
  const all = signups.forRaid(raid.id);
  const sr = reserves.forRaid(raid.id);
  const groups = roster.buildGroups(all.filter((s) => roster.isIn(s) && s.role));
  const groupOf = new Map();
  groups.forEach((g, n) => g.forEach((s) => groupOf.set(s.user_id, n + 1)));
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Status', 'Role', 'Character', 'Class', 'Spec', 'Party', 'Discord ID', 'Note', 'Soft reserves']];
  for (const s of all) {
    rows.push([s.status, s.role, s.name, s.class, s.spec, groupOf.get(s.user_id), s.user_id, s.note,
      sr.filter((r) => r.user_id === s.user_id).map((r) => r.item).join(' / ')]);
  }
  const csv = rows.map((r) => r.map(esc).join(',')).join('\r\n');
  const file = new AttachmentBuilder(Buffer.from(`﻿${csv}`, 'utf8'), { name: `raid-${raid.id}-${raid.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.csv` });

  // In-game macros hold 255 characters, so the invites are split to fit.
  // In-game names are one word, so a name like "Bianca Davri" invites "Bianca".
  const names = all.filter((s) => roster.isIn(s) && s.name).map((s) => `/invite ${s.name.split(' ')[0]}`);
  const macros = chunk(names, '\n', 255);
  const text = macros.length
    ? `**Invite macros** (paste each block into a macro):\n${macros.map((m) => `\`\`\`\n${m}\n\`\`\``).join('')}`
    : 'Nobody on the roster yet, so no invite lines.';
  return i.reply({ content: view.cut(`Roster for **${raid.title}** #${raid.id} — opens in Excel or Google Sheets.\n${text}`, 1990), files: [file], ...EPHEMERAL });
}

async function raidCommand(i) {
  const sub = i.options.getSubcommand();
  if (sub === 'create') return create(i);

  if (sub === 'list') {
    const list = raids.upcoming(i.guildId);
    if (!list.length) return say(i, 'Nothing scheduled.');
    const lines = list.map((r) => {
      const n = signups.forRaid(r.id).filter(roster.isIn).length;
      const link = view.raidLink(r);
      const title = r.title.replace(/[[\]]/g, '');
      const state = roster.inProgress(r) ? ' · in progress' : r.status === 'locked' ? ' · 🔒 locked' : '';
      return `**${link ? `[${title}](${link})` : title}**${state}\n${view.whenLine(r)}\n-# ${view.kindLabel(r)} #${r.id} · ${view.COUNT_WORD(r, n)}${r.voice_channel_id ? ` · <#${r.voice_channel_id}>` : ''}`;
    });
    return i.reply({ embeds: [view.panel('📅 Coming up').setDescription(view.fitLines(lines, { sep: '\n\n' }))], ...EPHEMERAL });
  }

  if (sub === 'guest') return guestCmd(i);

  const raid = raids.get(i.options.getInteger('raid'));
  if (!raid || raid.guild_id !== i.guildId) return say(i, 'Can\'t find that raid — pick one from the list that pops up.');

  if (sub === 'groups') return i.reply({ embeds: [view.groupsEmbed(raid)] });
  if (sub === 'missing') {
    const missing = missingFor(raid);
    if (!missing.length) return say(i, `Everyone with a character has answered #${raid.id}. 🎉`);
    const e = view.panel(`${missing.length} haven't answered — ${raid.title}`, { footer: `${view.kindLabel(raid)} #${raid.id}` })
      .setDescription(`${view.fitLines(missing.map((c) => `${view.classEmoji(c.class)} **${c.name}** · <@${c.user_id}>`))}\n\n-# Officers: \`/raid ping\` → "Raiders who haven't answered" nudges them.`);
    return i.reply({ embeds: [e], ...EPHEMERAL });
  }

  if (!isOfficer(i, raid)) return say(i, 'Only officers or the raid leader can do that.');
  if (sub === 'export') return exportRaid(i, raid);
  if (!isLive(raid)) return say(i, `#${raid.id} is already ${raid.status}.`);

  if (sub === 'edit') return edit(i, raid);

  if (sub === 'lock' || sub === 'unlock') {
    // deadline_done stops the auto-lock from re-locking a raid an officer reopened.
    raids.update(raid.id, { status: sub === 'lock' ? 'locked' : 'open', deadline_done: 1 });
    if (sub === 'unlock') await announcePromotions(i.client, raid, roster.promote(raids.get(raid.id)));
    await refreshRaid(i.client, raid.id);
    await log(i.client, i.guildId, `${sub === 'lock' ? '🔒' : '🔓'} <@${i.user.id}> ${sub}ed #${raid.id} ${raid.title}`);
    return say(i, `#${raid.id} is now **${sub === 'lock' ? 'locked' : 'open'}**.`);
  }

  if (sub === 'cancel') {
    raids.update(raid.id, { status: 'cancelled', repeat_days: 0 });
    await refreshRaid(i.client, raid.id);
    await syncEvent(i.client, raid, 'delete');
    const pings = pingList(signups.forRaid(raid.id).filter((s) => s.status !== 'absent'));
    await log(i.client, i.guildId, `❌ <@${i.user.id}> cancelled #${raid.id} ${raid.title}`);
    if (pings.length) return sendChunks(i, `❌ **${raid.title}** (${raid.flexible ? 'whenever' : `<t:${raid.start_ts}:F>`}) is cancelled.`, pings);
    return say(i, `#${raid.id} cancelled.`);
  }

  if (sub === 'finish') {
    await i.deferReply(EPHEMERAL);
    await finishRaid(i.client, raid);
    await log(i.client, i.guildId, `✅ <@${i.user.id}> closed #${raid.id} ${raid.title}`);
    return i.editReply(`#${raid.id} is closed and attendance is recorded. Fix any no-shows with \`/attendance mark\`.`);
  }

  if (sub === 'reschedule') return setTime(i, raid, i.options.getString('when'));

  if (sub === 'ping') {
    const who = i.options.getString('who') || 'roster';
    const all = signups.forRaid(raid.id);
    const people = who === 'missing' ? pingList(missingFor(raid))
      : pingList(all.filter((s) => (who === 'signed' ? s.status !== 'absent' : roster.isIn(s))));
    if (!people.length) return say(i, who === 'missing' ? 'Nobody is missing — everyone answered.' : 'Nobody to ping yet.');
    const fallback = who === 'missing' ? `please answer the signup! ${view.raidLink(raid)}` : 'heads up!';
    return sendChunks(i, `📣 **${raid.title}** ${raid.flexible ? '(no time yet)' : `<t:${raid.start_ts}:R>`} — ${i.options.getString('message') || fallback}`, people);
  }

  if (sub === 'add') {
    const user = i.options.getUser('user');
    const as = i.options.getString('as') || 'confirmed';
    const charName = i.options.getString('character');
    const c = charName ? chars.byName(i.guildId, user.id, charName) : chars.main(i.guildId, user.id);
    if (!c && as !== 'absent') return say(i, `${user} has no ${charName ? `character named ${charName}` : 'characters'} — they need \`/char add\` first (or to press Sign Up once).`);
    const result = roster.signUp(raid, user.id, c || null, as, { force: true });
    await refreshRaid(i.client, raid.id);
    await announcePromotions(i.client, raid, result.promoted);
    await log(i.client, i.guildId, `➕ <@${i.user.id}> set <@${user.id}> to **${as}** on #${raid.id} ${raid.title}`);
    return say(i, `${c ? c.name : user} is now **${as === 'confirmed' ? 'on the roster' : as}** for #${raid.id}.`);
  }

  if (sub === 'remove') {
    const user = i.options.getUser('user');
    const { removed, promoted } = roster.remove(raid, user.id);
    if (!removed) return say(i, `${user} isn't signed up.`);
    reserves.clear(raid.id, user.id);
    await refreshRaid(i.client, raid.id);
    await announcePromotions(i.client, raid, promoted);
    await log(i.client, i.guildId, `➖ <@${i.user.id}> removed <@${user.id}> from #${raid.id} ${raid.title}`);
    return say(i, `Removed ${user} from #${raid.id}.`);
  }

  if (sub === 'group') {
    const user = i.options.getUser('user');
    const n = i.options.getInteger('number');
    const s = signups.get(raid.id, user.id);
    if (!s || !roster.isIn(s)) return say(i, `${user} isn't on the roster.`);
    signups.setGroup(raid.id, user.id, n || null);
    return i.reply({ content: n ? `📌 ${user} pinned to group ${n}.` : `${user} is back to automatic placement.`, embeds: [view.groupsEmbed(raid)], ...EPHEMERAL });
  }
}

// Sets (or changes) a post's time — from /raid reschedule or the "Set a time" button. "whenever" turns it back into an
// interest check. Everyone signed up gets one ping with the new time.
async function setTime(i, raid, text) {
  // On a "sunday whenever" post, a bare time like "8pm" means that Sunday.
  const when = parseWhen(text, { zone: zoneFor(i), whenever: true, dayTs: raid.flexible ? raid.flex_day : null });
  if (when.error) return say(i, when.error);
  const wasFlexible = Boolean(raid.flexible);
  const { dayName } = require('../time');
  if (when.flexible && wasFlexible && (when.day || null) === (raid.flex_day || null)) {
    return say(i, `**${raid.title}** is already ${raid.flex_day ? `set for ${dayName(raid.flex_day)} with no time` : 'a "whenever" post'}. Give me a time like "${raid.flex_day ? '8pm' : 'friday 8pm'}" to schedule it.`);
  }
  // Reminders whose moment already passed at the new time are skipped (everyone gets the ping below instead).
  const t = Math.floor(Date.now() / 1000);
  const late = when.flexible ? [] : reminderMarks(raid.guild_id).filter((m) => t >= when.ts - m * 60);
  raids.update(raid.id, { start_ts: when.ts, flexible: when.flexible ? 1 : 0, flex_day: when.day || null, reminded: late.join(','), deadline_done: 0, started: 0 });
  assignVoice(raid.id); // picks a voice channel now that there's a time (or drops it for "whenever")
  await refreshRaid(i.client, raid.id);
  const fresh = raids.get(raid.id);
  await syncEvent(i.client, fresh, 'upsert');
  await log(i.client, i.guildId, when.flexible ? `🕓 <@${i.user.id}> made #${raid.id} ${raid.title} ${when.day ? `${dayName(when.day)}, time TBD` : 'a "whenever" post'}` : `🕒 <@${i.user.id}> set #${raid.id} ${raid.title} for <t:${when.ts}:F>`);
  const voice = fresh.voice_channel_id ? ` Voice: <#${fresh.voice_channel_id}>.` : '';
  const msg = when.flexible && when.day ? `🕓 **${raid.title}** is now planned for **${dayName(when.day)}** — time TBD. ${view.raidLink(fresh)}`
    : when.flexible ? `🕓 **${raid.title}** doesn't have a set time anymore — back to gauging interest. ${view.raidLink(fresh)}`
    : wasFlexible ? `📅 **${raid.title}** is happening <t:${when.ts}:F> (<t:${when.ts}:R>)! You signed up as interested — update your signup if that time doesn't work.${voice} ${view.raidLink(fresh)}`
      : `🕒 **${raid.title}** moved to <t:${when.ts}:F> (<t:${when.ts}:R>). Update your signup if that doesn't work.${voice}`;
  const pings = pingList(signups.forRaid(raid.id).filter((s) => s.status !== 'absent' && s.user_id !== i.user.id));
  if (pings.length) return sendChunks(i, msg.trim(), pings);
  return say(i, when.flexible ? `**${raid.title}** is ${when.day ? `set for ${dayName(when.day)}, time TBD` : 'a "whenever" post again'}.` : `**${raid.title}** is set for <t:${when.ts}:F>.${voice}`);
}

const whenTarget = (i) => raids.get(Number(i.customId.split(':')[1]));
async function whenButton(i) {
  const raid = whenTarget(i);
  if (!raid || !isLive(raid)) return say(i, 'That post is closed.');
  if (!isOfficer(i, raid)) return say(i, `Only <@${raid.leader_id}> (or an officer) can set the time — sign up so they know you're in!`);
  const input = new TextInputBuilder().setCustomId('when').setLabel('When?').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(60)
    .setPlaceholder(raid.flex_day ? `e.g. "8pm" (${require('../time').dayName(raid.flex_day).split(',')[0]}) or "saturday 7pm"` : 'e.g. "friday 8pm" or "12/9 7:30pm"');
  return i.showModal(new ModalBuilder().setCustomId(`whenm:${raid.id}`).setTitle(view.cut(`Set a time: ${raid.title}`, 45)).addComponents(new ActionRowBuilder().addComponents(input)));
}
async function whenModal(i) {
  const raid = whenTarget(i);
  if (!raid || !isLive(raid)) return say(i, 'That post is closed.');
  if (!isOfficer(i, raid)) return say(i, 'Only the leader or an officer can set the time.');
  let text = '';
  try { text = i.fields.getTextInputValue('when'); } catch { /* empty */ }
  return setTime(i, raid, text);
}

async function lfgCommand(i) {
  const when = parseWhen(i.options.getString('when'), { zone: zoneFor(i), whenever: true });
  if (when.error) return say(i, when.error);
  const d = config.dungeon;
  await i.deferReply(EPHEMERAL);
  try {
    const raid = await createRaid(i.client, {
      guild_id: i.guildId, channel_id: settings.get(i.guildId).dungeon_channel_id || i.channelId, kind: 'dungeon', title: i.options.getString('dungeon'),
      start_ts: when.ts, size: d.size, cap_tank: d.comp.tank, cap_healer: d.comp.healer, cap_dps: d.comp.dps,
      leader_id: i.user.id, notes: i.options.getString('notes'), duration_min: 120, flexible: when.flexible ? 1 : 0, flex_day: when.day || null,
    }, { signLeader: true }); // the poster is signed in with their main
    touchCalendar(i.client, i.guildId);
    if (raid.flexible) return i.editReply(`Posted **${raid.title}** in <#${raid.channel_id}> as ${raid.flex_day ? `🕓 **${require('../time').dayName(raid.flex_day)}, time TBD**` : 'a 🕓 **whenever** interest check'}. Press **Set a time** on it once you've got people. ${view.raidLink(raid)}`);
    return i.editReply(`Group posted in <#${raid.channel_id}> for **${raid.title}** at <t:${raid.start_ts}:t>${raid.event_id ? ' (and added to the Events tab)' : ''}${raid.voice_channel_id ? ` · voice: <#${raid.voice_channel_id}>` : ''}. ${chars.main(i.guildId, i.user.id) ? 'You\'re signed in with your main.' : 'Press Sign Up on it to join your own group.'} ${view.raidLink(raid)}`);
  } catch (e) {
    return i.editReply(`Couldn't post the group — I need View Channel, Send Messages and Embed Links in ${settings.get(i.guildId).dungeon_channel_id ? `<#${settings.get(i.guildId).dungeon_channel_id}>` : 'this channel'}. (${e.message})`);
  }
}

module.exports = { raidCommand, lfgCommand, missingFor, setTime, whenButton, whenModal };
