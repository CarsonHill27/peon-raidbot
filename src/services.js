// Shared actions used by commands, buttons and the background timer.
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, PermissionFlagsBits, GuildScheduledEventPrivacyLevel, GuildScheduledEventEntityType, GuildScheduledEventStatus } = require('discord.js');
const config = require('./config');
const { chars, raids, signups, settings, attendance, dkp, away, prefs, voice } = require('./db');
const roster = require('./roster');
const view = require('./view');
const questData = require('./quests');

const EPHEMERAL = { flags: MessageFlags.Ephemeral };
// Minutes-before-start at which the roster gets pinged (server setting, or the default from config).
const reminderMarks = (guildId) => {
  const r = settings.get(guildId).reminders;
  return r === null || r === undefined ? config.reminderMinutes : r.split(',').filter(Boolean).map(Number);
};
const say = (i, content) => (i.deferred || i.replied ? i.followUp({ content, ...EPHEMERAL }) : i.reply({ content, ...EPHEMERAL }));
// The timezone a person's typed times are read in: their own if they set one, otherwise the guild default.
const zoneFor = (i) => prefs.tz(i.guildId, i.user.id) || config.timezone;
const isLive = (raid) => raid && (raid.status === 'open' || raid.status === 'locked');

// Officer = Manage Server / Manage Events, the configured officer role, or the leader of the raid in question.
function isOfficer(i, raid) {
  if (raid && raid.leader_id === i.user.id) return true;
  const perms = i.memberPermissions;
  if (perms?.has(PermissionFlagsBits.ManageGuild) || perms?.has(PermissionFlagsBits.ManageEvents)) return true;
  const { officer_role_id } = settings.get(i.guildId);
  return Boolean(officer_role_id && i.member?.roles?.cache?.has(officer_role_id));
}

// Admin = the server owner or anyone with Discord's Administrator permission. Needed for all /setup commands
// and for choosing channels by hand.
const isAdmin = (i) => Boolean(i.memberPermissions?.has(PermissionFlagsBits.Administrator));

// ---------- audit log + calendar ----------
async function log(client, guildId, text) {
  const { log_channel_id } = settings.get(guildId);
  if (!log_channel_id) return;
  try {
    const ch = await client.channels.fetch(log_channel_id);
    await ch.send({ content: text, allowedMentions: { parse: [] } });
  } catch (e) {
    console.warn('Log channel post failed:', e.message);
  }
}

async function updateCalendar(client, guildId) {
  const s = settings.get(guildId);
  if (!s.calendar_channel_id) return;
  try {
    const ch = await client.channels.fetch(s.calendar_channel_id);
    const payload = { embeds: [view.calendarEmbed(guildId)] };
    if (s.calendar_message_id) {
      try {
        const msg = await ch.messages.fetch(s.calendar_message_id);
        await msg.edit(payload);
        return;
      } catch { /* message was deleted — post a fresh one below */ }
    }
    const msg = await ch.send(payload);
    settings.set(guildId, { calendar_message_id: msg.id });
  } catch (e) {
    console.warn('Calendar update failed:', e.message);
  }
}

// The registration panel in the professions channel. Edits it in place; posts a new one if it was deleted.
async function updateProfessionPanel(client, guildId) {
  const s = settings.get(guildId);
  if (!s.professions_channel_id) return;
  try {
    const ch = await client.channels.fetch(s.professions_channel_id);
    const payload = view.professionsPanel(guildId);
    if (s.professions_panel_id) {
      try {
        const msg = await ch.messages.fetch(s.professions_panel_id);
        await msg.edit(payload);
        return;
      } catch { /* deleted — post a fresh one */ }
    }
    const msg = await ch.send(payload);
    settings.set(guildId, { professions_panel_id: msg.id });
    await Promise.resolve(msg.pin?.()).catch(() => {}); // pins it if I'm allowed to; fine if not
  } catch (e) {
    console.warn('Professions panel update failed:', e.message);
  }
}
const panelTimers = new Map();
function touchProfessionPanel(client, guildId) {
  if (!settings.get(guildId).professions_channel_id) return;
  clearTimeout(panelTimers.get(guildId));
  const t = setTimeout(() => { panelTimers.delete(guildId); updateProfessionPanel(client, guildId); }, 3000);
  t.unref?.();
  panelTimers.set(guildId, t);
}

// Many signups can land at once; refresh the calendar a few seconds after the last change.
const calendarTimers = new Map();
function touchCalendar(client, guildId) {
  if (!settings.get(guildId).calendar_channel_id) return;
  clearTimeout(calendarTimers.get(guildId));
  const t = setTimeout(() => { calendarTimers.delete(guildId); updateCalendar(client, guildId); }, 4000);
  t.unref?.();
  calendarTimers.set(guildId, t);
}

// ---------- raid posts ----------
async function refreshRaid(client, raidId) {
  const raid = raids.get(raidId);
  if (!raid) return;
  touchCalendar(client, raid.guild_id);
  require('./raidroles').sync(client, raidId); // the temporary sign-up role (not awaited — role calls can be slow)
  if (!raid.message_id) return;
  try {
    const channel = await client.channels.fetch(raid.channel_id);
    const msg = await channel.messages.fetch(raid.message_id);
    await msg.edit(view.raidMessage(raid));
  } catch (e) {
    // The signup post was deleted in Discord → treat that as cancelling the raid, and tidy up its event.
    if (e.code === 10008 && isLive(raid)) return dropRaid(client, raid, 'its signup post was deleted');
    console.warn(`Couldn't refresh raid #${raidId}:`, e.message);
  }
}

// Where the bot talks about a raid (reminders, bench call-ups, quest sheets): the raid's own thread if it has one,
// otherwise the server's LFG chat channel if one is set, otherwise the channel the signup is in.
const chatChannelId = (raid) => raid.thread_id || settings.get(raid.guild_id).chat_channel_id || raid.channel_id;

async function announcePromotions(client, raid, userIds) {
  if (!userIds.length) return;
  try {
    const channel = await client.channels.fetch(chatChannelId(raid));
    await channel.send(`🎉 ${userIds.map((u) => `<@${u}>`).join(' ')} moved off the bench onto the **${raid.title}** roster. ${view.raidLink(raid)}`);
  } catch (e) {
    console.warn('Promotion notice failed:', e.message);
  }
}

// Where an event takes place, for the Events tab: the dungeon's zone if we know it, otherwise just "Azeroth".
function eventPlace(raid) {
  const keys = questData.lookup(raid.title, raid.kind);
  return keys.length ? `${questData.instances[keys[0]].where}` : `Azeroth · ${config.guild.name}`;
}

// Cancels a raid whose post no longer exists (deleted by hand). No pings — whoever deleted it meant to.
async function dropRaid(client, raid, why) {
  raids.update(raid.id, { status: 'cancelled', repeat_days: 0, message_id: null });
  require('./raidroles').sync(client, raid.id);
  await syncEvent(client, raid, 'delete');
  touchCalendar(client, raid.guild_id);
  await log(client, raid.guild_id, `🗑️ #${raid.id} ${raid.title} was cancelled because ${why}`);
}

// Picks a voice channel from the server's pool that no other live raid is using during this raid's time slot.
// Returns the channel id, or null if the pool is empty or everything is taken.
function pickVoice(raid) {
  const pool = voice.list(raid.guild_id).filter((v) => v.use === 'both' || (v.use === 'dungeons') === (raid.kind === 'dungeon'));
  if (!pool.length) return null;
  const end = raid.start_ts + raid.duration_min * 60;
  const taken = new Set(raids.voiceClashes(raid.guild_id, raid.start_ts, end, raid.id).map((r) => r.voice_channel_id));
  return pool.find((v) => !taken.has(v.channel_id))?.channel_id ?? null;
}

// Gives the raid a voice channel if it has none, or a new one if its current one now clashes (after a reschedule).
function assignVoice(raidId) {
  const raid = raids.get(raidId);
  if (raid.flexible) { // no time yet → no voice channel; one is picked when a time is set
    if (raid.voice_channel_id) raids.update(raidId, { voice_channel_id: null });
    return null;
  }
  const end = raid.start_ts + raid.duration_min * 60;
  const clash = raid.voice_channel_id
    && raids.voiceClashes(raid.guild_id, raid.start_ts, end, raid.id).some((r) => r.voice_channel_id === raid.voice_channel_id);
  if (raid.voice_channel_id && !clash) return raid.voice_channel_id;
  const picked = pickVoice(raid);
  raids.update(raidId, { voice_channel_id: picked });
  return picked;
}

// Mirrors a raid or dungeon run into the server's Events tab. Quietly does nothing if the bot lacks the permission.
async function syncEvent(client, raid, action) {
  if (!settings.get(raid.guild_id).discord_events) return;
  if (raid.flexible && action === 'upsert') action = raid.event_id ? 'delete' : null; // no time → no event
  if (!action) return;
  // Discord only accepts events that start in the future, so "/lfg now" runs are left out.
  if (action === 'upsert' && raid.start_ts < Math.floor(Date.now() / 1000) + 300) return;
  try {
    const guild = await client.guilds.fetch(raid.guild_id);
    if (action === 'delete' || action === 'end') {
      if (raid.event_id) {
        // 'end' marks a running event as completed; if Discord hasn't started it (or it's already over), remove it instead.
        const ended = action === 'end'
          && await guild.scheduledEvents.edit(raid.event_id, { status: GuildScheduledEventStatus.Completed }).then(() => true, () => false);
        if (!ended) await guild.scheduledEvents.delete(raid.event_id).catch(() => {});
      }
      raids.update(raid.id, { event_id: null });
      return;
    }
    const data = {
      name: view.cut(raid.title, 100),
      scheduledStartTime: new Date(raid.start_ts * 1000),
      scheduledEndTime: new Date((raid.start_ts + raid.duration_min * 60) * 1000),
      privacyLevel: GuildScheduledEventPrivacyLevel.GuildOnly,
      entityType: GuildScheduledEventEntityType.External,
      entityMetadata: { location: view.cut(eventPlace(raid), 100) },
      description: view.cut([
        `➡️ Sign up here: ${view.raidLink(raid) || `<#${raid.channel_id}>`}`,
        raid.voice_channel_id ? `🔊 Voice: <#${raid.voice_channel_id}>` : null,
        `👑 Led by <@${raid.leader_id}> · ${raid.size} players (${raid.cap_tank} tanks / ${raid.cap_healer} healers / ${raid.cap_dps} DPS)`,
        raid.sr_count ? `🎁 Soft reserves: ${raid.sr_count} per player` : null,
        raid.notes ? `\n📝 ${raid.notes}` : null,
        `\nPressing "Interested" here is not a signup — use the buttons on the raid post.`,
      ].filter(Boolean).join('\n'), 1000),
    };
    if (raid.event_id) await guild.scheduledEvents.edit(raid.event_id, data);
    else raids.update(raid.id, { event_id: (await guild.scheduledEvents.create(data)).id });
  } catch (e) {
    console.warn(`Discord event for raid #${raid.id} skipped:`, e.message);
  }
}

/**
 * Saves a raid, posts its signup card, and does the extras (role ping, thread, Events tab, away list).
 * Throws if the card can't be posted; the raid is cancelled in that case.
 */
async function createRaid(client, row, { signLeader = false } = {}) {
  const id = raids.create(row);
  if (row.voice_channel_id) raids.update(id, { voice_channel_id: row.voice_channel_id }); // chosen by hand
  else assignVoice(id);
  // Reminder marks that are already in the past when the raid is posted are skipped, not fired straight away.
  const lateMarks = reminderMarks(row.guild_id).filter((m) => Math.floor(Date.now() / 1000) >= row.start_ts - m * 60);
  if (lateMarks.length) raids.update(id, { reminded: lateMarks.join(',') });
  let raid = raids.get(id);

  // Anyone on leave over this date is marked Absent up front.
  for (const a of raid.flexible ? [] : away.covering(raid.guild_id, raid.start_ts)) {
    signups.put(id, a.user_id, chars.main(raid.guild_id, a.user_id)?.id ?? null, 'absent', false, false);
    signups.setNote(id, a.user_id, a.reason ? `Away: ${a.reason}` : 'Away');
  }
  if (signLeader) {
    const main = chars.main(raid.guild_id, raid.leader_id);
    if (main) roster.signUp(raid, raid.leader_id, main, 'confirmed');
  }

  try {
    const channel = await client.channels.fetch(raid.channel_id);
    const payload = view.raidMessage(raid);
    if (raid.mention_role_id) {
      payload.content = `<@&${raid.mention_role_id}> — new signup is up!`;
      payload.allowedMentions = { roles: [raid.mention_role_id] };
    }
    const msg = await channel.send(payload);
    raids.update(id, { message_id: msg.id });
    if (raid.want_thread) {
      try {
        const thread = await msg.startThread({ name: view.cut(`${raid.title} — ${raid.flexible ? (raid.flex_day ? `${require('./time').dayName(raid.flex_day)} (time TBD)` : 'whenever') : require('./time').fmt(raid.start_ts)}`, 100), autoArchiveDuration: 4320 });
        raids.update(id, { thread_id: thread.id });
      } catch (e) {
        console.warn(`Thread for raid #${id} skipped:`, e.message);
      }
    }
  } catch (e) {
    raids.update(id, { status: 'cancelled' });
    throw e;
  }
  raid = raids.get(id);
  await syncEvent(client, raid, 'upsert');
  touchCalendar(client, raid.guild_id);
  require('./raidroles').sync(client, raid.id); // the leader (and anyone else already on it) gets the sign-up role

  // Signups live in the recruitment channels; the LFG chat gets a short heads-up that links to the new post.
  const chatId = settings.get(raid.guild_id).chat_channel_id;
  if (chatId && chatId !== raid.channel_id) {
    try {
      const chat = await client.channels.fetch(chatId);
      const filled = signups.forRaid(id).filter(roster.isIn).length;
      await chat.send({
        content: raid.flexible && raid.flex_day
          ? `🕓 <@${raid.leader_id}> is planning **${raid.title}** for **${require('./time').dayName(raid.flex_day)}** — time TBD. Sign up if you're in!${raid.kind === 'casual' ? '' : ` · ${filled} of ${raid.size} so far`}`
          : raid.flexible
          ? `🕓 <@${raid.leader_id}> is gauging interest in **${raid.title}** — no time yet. Sign up if you'd go!${raid.kind === 'casual' ? '' : ` · ${filled} of ${raid.size} so far`}`
          : `📣 <@${raid.leader_id}> is putting together **${raid.title}** — <t:${raid.start_ts}:F> (<t:${raid.start_ts}:R>) · ${filled} of ${raid.size} so far`,
        components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Open the signup').setURL(view.raidLink(raid)))],
        allowedMentions: { parse: [] },
      });
    } catch (e) {
      console.warn(`Heads-up for raid #${id} in the chat channel failed:`, e.message);
    }
  }
  return raids.get(id);
}

// Closes a raid: freezes the card, records attendance, awards DKP, and posts the next one if it repeats.
async function finishRaid(client, raid) {
  raids.update(raid.id, { status: 'done' });
  const g = raid.guild_id;
  if (raid.kind !== 'dungeon' && raid.kind !== 'casual' && !raid.flexible) { // an interest check that never got a time isn't attendance
    const map = { confirmed: 'present', late: 'late', bench: 'bench', tentative: 'absent', absent: 'absent' };
    const perRaid = settings.get(g).dkp_per_raid;
    for (const s of signups.forRaid(raid.id)) {
      const status = map[s.status];
      attendance.set(raid.id, s.user_id, s.name || null, status);
      if (perRaid > 0 && status !== 'absent') dkp.add(g, s.user_id, perRaid, `Attended ${raid.title}`, { raidId: raid.id });
    }
  }
  await refreshRaid(client, raid.id);
  // Closed before its scheduled end? Wrap up the Discord event too (ended if it was running, removed if it never started).
  const nowTs = Math.floor(Date.now() / 1000);
  if (raid.event_id && nowTs < raid.start_ts + raid.duration_min * 60) await syncEvent(client, raid, nowTs < raid.start_ts ? 'delete' : 'end');

  if (raid.repeat_days > 0 && !raid.flexible) {
    let next = raid.start_ts + raid.repeat_days * 86400;
    const t = Math.floor(Date.now() / 1000);
    while (next < t) next += raid.repeat_days * 86400; // in case the bot was offline a while
    try {
      await createRaid(client, { ...raid, start_ts: next, voice_channel_id: null });
    } catch (e) {
      console.warn(`Repeat of raid #${raid.id} failed:`, e.message);
    }
  }
}

// Keeps a member's Discord class/role tags in sync with their main.
async function syncDiscordRoles(member, main) {
  if (!member?.guild?.roles?.cache) return false;
  const managed = [...Object.keys(config.classes), ...Object.values(config.roles).map((r) => r.name), config.raiderRoleName];
  const byName = (n) => member.guild.roles.cache.find((r) => r.name === n);
  const want = main ? [main.class, config.roles[main.role].name, config.raiderRoleName] : [];
  const add = want.map(byName).filter(Boolean).filter((r) => !member.roles.cache.has(r.id));
  const remove = managed.filter((n) => !want.includes(n)).map(byName).filter((r) => r && member.roles.cache.has(r.id));
  try {
    if (add.length) await member.roles.add(add);
    if (remove.length) await member.roles.remove(remove);
    return true;
  } catch {
    return false; // missing Manage Roles, or the bot's role sits below these roles
  }
}

// DMs someone unless they (or the server) turned DMs off. Never throws — plenty of people block DMs.
async function dm(client, guildId, userId, content) {
  if (!settings.get(guildId).dm_reminders || !prefs.wantsDm(guildId, userId)) return false;
  try {
    await client.users.send(userId, content);
    return true;
  } catch {
    return false;
  }
}

// Splits a long list of mentions/lines into messages that fit Discord's 2000-char limit.
function chunk(parts, sep = ' ', max = 1800) {
  const out = [];
  let cur = '';
  for (const p of parts) {
    if (cur && (cur + sep + p).length > max) { out.push(cur); cur = p; } else cur = cur ? cur + sep + p : p;
  }
  if (cur) out.push(cur);
  return out;
}

module.exports = {
  EPHEMERAL, say, isLive, zoneFor, isOfficer, isAdmin, log, updateCalendar, touchCalendar, refreshRaid, announcePromotions,
  updateProfessionPanel, touchProfessionPanel, chatChannelId, syncEvent, createRaid, finishRaid, assignVoice, dropRaid, reminderMarks, syncDiscordRoles, dm, chunk,
};
