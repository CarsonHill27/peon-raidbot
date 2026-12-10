// The small-guild extras: /event (casual hangouts), /craft (ask a crafter), /lockouts (who's saved this week).
const config = require('../config');
const { chars, raids, signups, settings, crafts, attendance } = require('../db');
const roster = require('../roster');
const view = require('../view');
const prof = require('../professions');
const { parseWhen, resetWeek } = require('../time');
const { EPHEMERAL, say, zoneFor, isOfficer, createRaid, refreshRaid, log } = require('../services');

// ---------- /event ----------
async function eventCommand(i) {
  const when = parseWhen(i.options.getString('when'), { zone: zoneFor(i), whenever: true });
  if (when.error) return say(i, when.error);
  const s = settings.get(i.guildId);
  await i.deferReply(EPHEMERAL);
  let raid;
  try {
    raid = await createRaid(i.client, {
      guild_id: i.guildId, channel_id: s.chat_channel_id || i.channelId, kind: 'casual', title: i.options.getString('title'),
      start_ts: when.ts, size: 0, cap_tank: 999, cap_healer: 999, cap_dps: 999, leader_id: i.user.id,
      notes: i.options.getString('notes'), duration_min: Math.round((i.options.getNumber('hours') || 2) * 60), flexible: when.flexible ? 1 : 0, flex_day: when.day || null,
    });
  } catch (e) {
    return i.editReply(`Couldn't post the event — I need Send Messages and Embed Links in ${s.chat_channel_id ? `<#${s.chat_channel_id}>` : 'this channel'}. (${e.message})`);
  }
  // The host is going, obviously.
  if (!signups.get(raid.id, i.user.id)) roster.signUp(raid, i.user.id, chars.main(i.guildId, i.user.id) || null, 'confirmed');
  await refreshRaid(i.client, raid.id);
  if (raid.flexible) return i.editReply(`Posted **${raid.title}** as ${raid.flex_day ? `🕓 **${require('../time').dayName(raid.flex_day)}, time TBD**` : 'a 🕓 **whenever** interest check'} — you're down as going. Press **Set a time** on it once enough people are in. ${view.raidLink(raid)}`);
  return i.editReply(`Posted **${raid.title}** for <t:${raid.start_ts}:F>${raid.voice_channel_id ? ` · voice: <#${raid.voice_channel_id}>` : ''}. You're down as going. ${view.raidLink(raid)}`);
}

// ---------- /craft ----------
// Everyone who has the profession (on a character, or registered before having one), except the person asking.
function craftersFor(g, profession, exceptId) {
  const row = prof.overview(g).find((r) => r.profession === profession);
  return [...new Set((row?.people || []).map((p) => p.user_id))].filter((u) => u !== exceptId);
}

async function craftCommand(i) {
  const g = i.guildId;
  const item = i.options.getString('item').trim();
  const profession = i.options.getString('profession');
  const s = settings.get(g);
  // Professions with an order desk go into the order queue instead of a loose request.
  if (config.commissions[profession] && (s.commissions_channel_id || s.orders_forum_id)) {
    await i.deferReply(EPHEMERAL);
    const r = await require('./commissions').placeOrder(i, { profession, item, qty: 1, notes: i.options.getString('note') });
    return i.editReply(r.text);
  }
  const channelId = s.professions_channel_id || i.channelId;
  const id = crafts.create({ guild_id: g, channel_id: channelId, requester_id: i.user.id, item, profession, note: i.options.getString('note') });
  const people = craftersFor(g, profession, i.user.id);
  await i.deferReply(EPHEMERAL);
  try {
    const ch = await i.client.channels.fetch(channelId);
    const msg = await ch.send({
      ...view.craftMessage(crafts.get(id)),
      content: people.length ? `${people.map((u) => `<@${u}>`).join(' ')} — can anyone make this?` : undefined,
      allowedMentions: { users: people },
    });
    crafts.update(id, { message_id: msg.id });
    return i.editReply(people.length
      ? `Asked ${people.length} ${profession === 'Cooking' ? 'cook' : 'crafter'}${people.length === 1 ? '' : 's'} in <#${channelId}>: ${msg.url}`
      : `Nobody has registered ${profession} yet, but I posted it in <#${channelId}> anyway: ${msg.url}`);
  } catch (e) {
    crafts.update(id, { status: 'cancelled' });
    return i.editReply(`Couldn't post in <#${channelId}> — I need Send Messages and Embed Links there. (${e.message})`);
  }
}

async function craftButton(i) {
  const [, action, id] = i.customId.split(':');
  const req = crafts.get(Number(id));
  if (!req) return say(i, 'That request is gone.');
  const me = i.user.id;
  const mine = me === req.requester_id || isOfficer(i);
  if (action === 'take') {
    if (req.status !== 'open') return say(i, 'Someone already grabbed this one.');
    if (me === req.requester_id) return say(i, 'That\'s your own request 😄');
    crafts.update(req.id, { status: 'claimed', claimed_by: me });
  } else if (action === 'cancel') {
    if (!mine) return say(i, 'Only whoever asked can cancel it.');
    crafts.update(req.id, { status: 'cancelled' });
  } else if (action === 'done') {
    if (me !== req.claimed_by && !mine) return say(i, 'Only the crafter or whoever asked can mark it done.');
    crafts.update(req.id, { status: 'done' });
  } else if (action === 'drop') {
    if (me !== req.claimed_by && !mine) return say(i, 'Only the crafter can hand it back.');
    crafts.update(req.id, { status: 'open', claimed_by: null });
  } else return undefined;
  const fresh = crafts.get(req.id);
  await i.update({ ...view.craftMessage(fresh), content: i.message?.content || undefined, allowedMentions: { parse: [] } });
  // Let the person who asked know someone picked it up.
  if (action === 'take') {
    await i.followUp({ content: `<@${req.requester_id}> — <@${me}> can make your **${view.plain(req.item, 80)}**. Sort out mats and a time with them!`, allowedMentions: { users: [req.requester_id] } });
  }
  await log(i.client, req.guild_id, `🔨 <@${me}> → ${action} on craft request #${req.id} (${req.item})`);
  return undefined;
}

// ---------- /lockouts ----------
// A character is "saved" to a raid this week if they were on the roster (present or late) of a run that has started.
function lockoutsFor(g, t = Math.floor(Date.now() / 1000)) {
  const week = resetWeek(t);
  const runs = raids.recent(g, 200).filter((r) => config.raids[r.kind] && r.start_ts >= week.start && r.start_ts < week.end && r.start_ts <= t);
  const saved = new Map(Object.keys(config.raids).map((k) => [k, new Map()]));
  for (const r of runs) {
    const people = r.status === 'done'
      ? attendance.forRaid(r.id).filter((a) => a.status === 'present' || a.status === 'late').map((a) => ({ user_id: a.user_id, name: a.char_name }))
      : signups.forRaid(r.id).filter(roster.isIn).map((s) => ({ user_id: s.user_id, name: s.name }));
    for (const p of people) saved.get(r.kind).set(`${p.user_id}:${(p.name || '').toLowerCase()}`, p);
  }
  return { week, saved };
}

async function lockoutsCommand(i) {
  const g = i.guildId;
  const user = i.options.getUser('user');
  const { week, saved } = lockoutsFor(g);
  const e = view.panel('🔒 Raid lockouts this week')
    .setDescription(`Resets <t:${week.end}:F> (<t:${week.end}:R>)\n-# Built from who was on the roster of runs that already started. The reset time is a guess until Blizzard confirms it.\n​`);
  const mains = chars.mains(g);
  for (const [kind, preset] of Object.entries(config.raids)) {
    let list = [...saved.get(kind).values()];
    if (user) list = list.filter((p) => p.user_id === user.id);
    const savedLine = list.length ? list.map((p) => `${p.name ? `**${view.plain(p.name, 24)}** ` : ''}<@${p.user_id}>`).join(' · ') : '*nobody*';
    const savedUsers = new Set(list.map((p) => p.user_id));
    const free = user ? [] : mains.filter((c) => !savedUsers.has(c.user_id));
    const freeLine = !user && list.length ? `\n-# Still free (mains): ${free.length ? free.map((c) => view.plain(c.name, 24)).join(', ') : 'nobody'}` : '';
    e.addFields({ name: `${preset.name} — ${list.length} saved`, value: view.cut(`${savedLine}${freeLine}`, 1000) });
  }
  if (user) e.setTitle(`🔒 ${user.username}'s lockouts this week`);
  return i.reply({ embeds: [e], ...EPHEMERAL });
}

module.exports = { eventCommand, craftCommand, craftButton, lockoutsCommand, lockoutsFor, craftersFor };
