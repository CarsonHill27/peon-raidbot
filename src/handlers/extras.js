// /sr, /loot, /dkp, /attendance, /away, /schedule and /help
const { EmbedBuilder } = require('discord.js');
const config = require('../config');
const { chars, raids, signups, reserves, loot, dkp, attendance, away, polls, now } = require('../db');
const roster = require('../roster');
const view = require('../view');
const { parseWhen } = require('../time');
const questData = require('../quests');
const { EPHEMERAL, say, isOfficer, zoneFor, refreshRaid, log, chatChannelId } = require('../services');

const ATTENDED = ['present', 'late', 'bench'];
const STATUS_ICON = { present: '✅', late: '⏰', bench: '🪑', absent: '🚫', noshow: '❌', excused: '➖' };
const raidFor = (i) => {
  const id = i.options.getInteger('raid');
  const raid = id ? raids.get(id) : null;
  return raid && raid.guild_id === i.guildId ? raid : null;
};
const embed = (title) => view.panel(title);

// ---------- soft reserves ----------
async function srCommand(i) {
  const raid = raidFor(i);
  if (!raid) return say(i, 'Can\'t find that raid.');
  if (i.options.getSubcommand() === 'list') return i.reply({ embeds: [view.reservesEmbed(raid)], ...EPHEMERAL });
  if (!isOfficer(i, raid)) return say(i, 'Only officers or the raid leader can clear reserves.');
  const user = i.options.getUser('user');
  const n = reserves.clear(raid.id, user?.id);
  await refreshRaid(i.client, raid.id);
  await log(i.client, i.guildId, `🎁 <@${i.user.id}> cleared ${user ? `<@${user.id}>'s` : 'all'} reserves on #${raid.id} ${raid.title}`);
  return say(i, `Cleared ${n} reserve${n === 1 ? '' : 's'}.`);
}

// ---------- loot ----------
async function lootCommand(i) {
  const sub = i.options.getSubcommand();
  const g = i.guildId;

  if (sub === 'history') {
    const user = i.options.getUser('user');
    const rows = loot.history(g, { userId: user?.id, raidId: i.options.getInteger('raid'), item: i.options.getString('item') });
    if (!rows.length) return say(i, 'No loot recorded for that yet.');
    const lines = rows.map((l) => `**${view.plain(l.item, 80)}** → ${l.char_name ? `**${view.plain(l.char_name, 30)}** ` : ''}<@${l.user_id}>\n-# <t:${l.ts}:d> · ${config.lootTypes[l.kind] || l.kind}${l.cost ? ` · ${l.cost} DKP` : ''} · entry #${l.id}`);
    return i.reply({ embeds: [embed(`💰 Loot history${user ? ` — ${user.username}` : ''}`).setDescription(view.fitLines(lines))], ...EPHEMERAL });
  }

  if (!isOfficer(i)) return say(i, 'Only officers can change the loot log.');

  if (sub === 'add') {
    const user = i.options.getUser('user');
    const raid = raidFor(i);
    const item = i.options.getString('item').trim();
    const kind = i.options.getString('type') || 'ms';
    const cost = i.options.getInteger('cost') || 0;
    // Prefer the character they brought to that raid, otherwise their main.
    const s = raid ? signups.get(raid.id, user.id) : null;
    const c = (s?.char_id && chars.get(s.char_id)) || chars.main(g, user.id);
    const id = loot.add({ guild_id: g, raid_id: raid?.id ?? null, user_id: user.id, char_name: c?.name ?? null, item, kind, cost, by_id: i.user.id });
    if (cost) dkp.add(g, user.id, -cost, `Loot: ${item}`, { raidId: raid?.id ?? null, byId: i.user.id });
    const srNote = raid && reserves.forUser(raid.id, user.id).some((r) => r.item.toLowerCase() === item.toLowerCase()) ? ' (they had it soft-reserved)' : '';
    await log(i.client, g, `💰 <@${i.user.id}> gave **${item}** to <@${user.id}>${cost ? ` for ${cost} DKP` : ''}`);
    return i.reply({ content: `💰 **${item}** → ${c ? `**${c.name}** (${user})` : `${user}`} · ${config.lootTypes[kind]}${cost ? ` · ${cost} DKP (balance ${dkp.balance(g, user.id)})` : ''}${srNote}\n-# entry #${id}`, allowedMentions: { parse: [] } });
  }

  if (sub === 'remove') {
    const entry = loot.get(i.options.getInteger('id'));
    if (!entry || entry.guild_id !== g) return say(i, 'No loot entry with that number.');
    loot.remove(entry.id);
    if (entry.cost) dkp.add(g, entry.user_id, entry.cost, `Refund: ${entry.item}`, { raidId: entry.raid_id, byId: i.user.id });
    await log(i.client, g, `💰 <@${i.user.id}> deleted loot entry #${entry.id} (${entry.item} → <@${entry.user_id}>)`);
    return say(i, `Deleted #${entry.id} (${entry.item})${entry.cost ? ` and refunded ${entry.cost} DKP` : ''}.`);
  }
}

// ---------- DKP ----------
async function dkpCommand(i) {
  const sub = i.options.getSubcommand();
  const g = i.guildId;

  if (sub === 'show') {
    const user = i.options.getUser('user') || i.user;
    const hist = dkp.history(g, user.id);
    const lines = hist.map((h) => `<t:${h.ts}:d> **${h.amount > 0 ? '+' : ''}${h.amount}** — ${h.reason || 'no reason given'}`);
    return i.reply({ embeds: [embed(`🪙 ${user.username} — ${dkp.balance(g, user.id)} DKP`).setDescription(lines.join('\n') || 'No DKP history yet.')], ...EPHEMERAL });
  }

  if (sub === 'standings') {
    const rows = dkp.standings(g);
    if (!rows.length) return say(i, 'Nobody has DKP yet. Officers can hand some out with `/dkp award`, or turn on automatic points with `/setup dkp`.');
    const lines = rows.slice(0, 50).map((r, n) => `\`${String(n + 1).padStart(2)}.\` **${r.n}** — ${chars.main(g, r.user_id)?.name || ''} <@${r.user_id}>`);
    return i.reply({ embeds: [embed('🪙 DKP standings').setDescription(view.cut(lines.join('\n'), 4000))], allowedMentions: { parse: [] } });
  }

  if (sub === 'award') {
    if (!isOfficer(i)) return say(i, 'Only officers can change DKP.');
    const amount = i.options.getInteger('amount');
    const reason = i.options.getString('reason');
    const user = i.options.getUser('user');
    const raid = raidFor(i);
    if (!user && !raid) return say(i, 'Pick either a **user** or a **raid** (to award everyone who attended).');
    if (amount === 0) return say(i, 'Zero points? Pick an actual number.');
    let targets;
    if (user) targets = [user.id];
    else {
      const recorded = attendance.forRaid(raid.id).filter((a) => ATTENDED.includes(a.status)).map((a) => a.user_id);
      targets = recorded.length ? recorded : signups.forRaid(raid.id).filter(roster.isIn).map((s) => s.user_id);
    }
    if (!targets.length) return say(i, 'Nobody attended that raid, so there\'s no one to award.');
    targets.forEach((u) => dkp.add(g, u, amount, reason, { raidId: raid?.id ?? null, byId: i.user.id }));
    await log(i.client, g, `🪙 <@${i.user.id}> gave ${amount} DKP to ${targets.length} player(s): ${reason}`);
    const sign = amount > 0 ? '+' : '';
    return i.reply({ content: `🪙 **${sign}${amount} DKP** ${user ? `for ${user}` : `for ${targets.length} players from **${raid.title}**`} — ${reason}`, allowedMentions: { parse: [] } });
  }
}

// ---------- attendance ----------
// Counts finished raids from the member's first recorded raid onward, inside the configured window.
function attendanceFor(g, userId) {
  const since = now() - config.attendanceWindowDays * 86400;
  const hist = attendance.userHistory(g, userId, since); // newest first
  let oldest = -1;
  hist.forEach((h, idx) => { if (h.status) oldest = idx; });
  const counted = hist.slice(0, oldest + 1).filter((h) => h.status !== 'excused');
  const attended = counted.filter((h) => ATTENDED.includes(h.status)).length;
  return { attended, total: counted.length, pct: counted.length ? Math.round((attended / counted.length) * 100) : null, history: hist.slice(0, oldest + 1) };
}

async function attendanceCommand(i) {
  const sub = i.options.getSubcommand();
  const g = i.guildId;

  if (sub === 'show') {
    const user = i.options.getUser('user') || i.user;
    const a = attendanceFor(g, user.id);
    if (!a.history.length) return say(i, `No finished raids on record for ${user.id === i.user.id ? 'you' : user} in the last ${config.attendanceWindowDays} days.`);
    const lines = a.history.slice(0, 20).map((h) => `${STATUS_ICON[h.status] || '❔'} <t:${h.start_ts}:d> ${h.title}${h.status ? '' : ' — *no signup*'}`);
    return i.reply({
      embeds: [embed(`📊 ${user.username} — ${a.pct === null ? 'nothing counted yet' : `${a.pct}% attendance`}`).setDescription(`${a.attended} of ${a.total} raids in the last ${config.attendanceWindowDays} days\n\n${lines.join('\n')}`)
        .addFields({ name: 'Key', value: '✅ present · ⏰ late · 🪑 bench · 🚫 absent · ❌ no-show · ➖ excused · ❔ no signup' })],
      ...EPHEMERAL,
    });
  }

  if (sub === 'standings') {
    const rows = attendance.users(g).map((u) => ({ u, ...attendanceFor(g, u) })).filter((r) => r.total).sort((a, b) => b.pct - a.pct || b.attended - a.attended);
    if (!rows.length) return say(i, 'No finished raids yet. Attendance is recorded automatically when a raid ends.');
    const lines = rows.slice(0, 50).map((r) => `**${String(r.pct).padStart(3)}%** (${r.attended}/${r.total}) — ${chars.main(g, r.u)?.name || ''} <@${r.u}>`);
    return i.reply({ embeds: [embed(`📊 Attendance — last ${config.attendanceWindowDays} days`).setDescription(view.cut(lines.join('\n'), 4000))], allowedMentions: { parse: [] } });
  }

  if (sub === 'mark') {
    if (!isOfficer(i)) return say(i, 'Only officers can change attendance.');
    const raid = raidFor(i);
    if (!raid) return say(i, 'Can\'t find that raid.');
    if (raid.status !== 'done') return say(i, 'Attendance opens once the raid is finished (it closes by itself, or use `/raid finish`).');
    const user = i.options.getUser('user');
    const status = i.options.getString('status');
    attendance.set(raid.id, user.id, chars.main(g, user.id)?.name ?? null, status);
    await log(i.client, g, `📊 <@${i.user.id}> marked <@${user.id}> **${status}** for #${raid.id} ${raid.title}`);
    return say(i, `${STATUS_ICON[status]} ${user} marked **${status}** for ${raid.title}.`);
  }
}

// ---------- away ----------
async function awayCommand(i) {
  const sub = i.options.getSubcommand();
  const g = i.guildId;

  if (sub === 'list') {
    const rows = away.current(g, now());
    if (!rows.length) return say(i, 'Nobody is marked away.');
    const lines = rows.map((a) => `<@${a.user_id}> — <t:${a.from_ts}:D> to <t:${a.to_ts}:D>${a.reason ? ` · *${a.reason}*` : ''}`);
    return i.reply({ embeds: [embed('🏖️ Away').setDescription(view.cut(lines.join('\n'), 4000))], ...EPHEMERAL });
  }

  if (sub === 'clear') {
    const n = away.clear(g, i.user.id);
    return say(i, n ? 'Your away dates are cleared. Raids you were auto-marked Absent on stay that way — press Sign Up on any you can make.' : 'You had no away dates.');
  }

  const from = parseWhen(i.options.getString('from'), { needTime: false, zone: zoneFor(i) });
  const to = parseWhen(i.options.getString('to'), { needTime: false, endOfDay: true, zone: zoneFor(i) });
  if (from.error || to.error) return say(i, from.error || to.error);
  if (to.ts < from.ts) return say(i, 'The **to** date is before the **from** date.');
  if (to.ts < now()) return say(i, 'Those dates are already over.');
  const reason = i.options.getString('reason');
  away.add(g, i.user.id, from.ts, to.ts, reason);

  // Mark them Absent on anything already posted in that window.
  const hit = raids.upcoming(g).filter((r) => !r.flexible && r.start_ts >= from.ts && r.start_ts <= to.ts);
  for (const r of hit) {
    const cur = signups.get(r.id, i.user.id);
    const c = cur?.char_id ? chars.get(cur.char_id) : chars.main(g, i.user.id);
    roster.signUp(r, i.user.id, c || null, 'absent');
    signups.setNote(r.id, i.user.id, reason ? `Away: ${reason}` : 'Away');
    await refreshRaid(i.client, r.id);
  }
  await log(i.client, g, `🏖️ <@${i.user.id}> is away <t:${from.ts}:D> → <t:${to.ts}:D>${reason ? ` (${reason})` : ''}`);
  return say(i, `🏖️ Away from <t:${from.ts}:D> to <t:${to.ts}:D>. ${hit.length ? `Marked you Absent on ${hit.length} raid${hit.length === 1 ? '' : 's'} already posted. ` : ''}New raids in that window will show you as Absent automatically.`);
}

// ---------- schedule polls ----------
async function scheduleCommand(i) {
  const sub = i.options.getSubcommand();

  if (sub === 'poll') {
    if (!isOfficer(i)) return say(i, 'Only officers can start a schedule poll.');
    const parts = i.options.getString('options').split(/[,;|\n]+/).map((s) => s.trim()).filter(Boolean);
    if (parts.length < 2 || parts.length > 10) return say(i, 'Give me between 2 and 10 times, separated by commas — like `tue 8pm, wed 8pm, thu 9pm`.');
    const times = [];
    for (const p of parts) {
      const w = parseWhen(p, { zone: zoneFor(i) });
      if (w.error) return say(i, `Option "${p}": ${w.error}`);
      times.push(w.ts);
    }
    const options = [...new Set(times)].sort((a, b) => a - b);
    const id = polls.create({ guild_id: i.guildId, channel_id: i.channelId, title: i.options.getString('title'), options: JSON.stringify(options), creator_id: i.user.id });
    const mention = i.options.getRole('mention');
    const payload = view.pollMessage(polls.get(id));
    if (mention) { payload.content = `<@&${mention.id}>`; payload.allowedMentions = { roles: [mention.id] }; }
    await i.reply(payload);
    const msg = await i.fetchReply();
    polls.update(id, { message_id: msg.id });
    return;
  }

  if (sub === 'close') {
    const poll = polls.get(i.options.getInteger('poll'));
    if (!poll || poll.guild_id !== i.guildId) return say(i, 'Can\'t find that poll.');
    if (poll.creator_id !== i.user.id && !isOfficer(i)) return say(i, 'Only officers or whoever started the poll can close it.');
    polls.update(poll.id, { status: 'closed' });
    const closed = polls.get(poll.id);
    try {
      const ch = await i.client.channels.fetch(poll.channel_id);
      const msg = await ch.messages.fetch(poll.message_id);
      await msg.edit(view.pollMessage(closed));
    } catch { /* original post is gone; the summary below still goes out */ }
    const votes = polls.votes(poll.id);
    const tally = closed.options.map((ts, idx) => ({ ts, n: votes.filter((v) => v.option_idx === idx).length })).sort((a, b) => b.n - a.n || a.ts - b.ts);
    const top = tally[0];
    return i.reply(top.n
      ? `🗳️ **${poll.title}** is closed. Best time: <t:${top.ts}:F> with **${top.n}** able to make it.${tally[1] ? ` Runner-up: <t:${tally[1].ts}:F> (${tally[1].n}).` : ''}\n-# Officers: \`/raid create\` to post it.`
      : `🗳️ **${poll.title}** is closed — nobody voted.`);
  }
}

async function pollSelect(i) {
  const poll = polls.get(Number(i.customId.split(':')[1]));
  if (!poll || poll.status !== 'open') return say(i, 'This poll is closed.');
  polls.vote(poll.id, i.user.id, i.values.map(Number).filter((n) => n >= 0 && n < poll.options.length));
  return i.update(view.pollMessage(poll));
}

// ---------- quests ----------
// Sends one quest sheet per wing (Dire Maul and friends have several).
async function sendQuestSheets(i, keys, isPublic) {
  const extra = isPublic ? {} : EPHEMERAL;
  await i.reply({ ...view.questMessage(keys[0]), ...extra });
  for (const k of keys.slice(1)) await i.followUp({ ...view.questMessage(k), ...extra });
}

async function questsCommand(i) {
  const typed = i.options.getString('instance');
  const keys = questData.instances[typed] ? [typed] : questData.lookup(typed);
  if (!keys.length) return say(i, `I don't have a dungeon or raid called "${typed}". Start typing and pick one from the list.`);
  return sendQuestSheets(i, keys, i.options.getBoolean('share') === true);
}

async function questsButton(i) {
  const raid = raids.get(Number(i.customId.split(':')[1]));
  const keys = raid ? questData.lookup(raid.title, raid.kind) : [];
  if (!keys.length) return say(i, 'No quest sheet for this one — try `/quests`.');
  // Posted for the whole channel, but only once per raid so the button can't be used to spam.
  if (raid.quests_msg_id) {
    return say(i, `The quest sheet is already posted: https://discord.com/channels/${raid.guild_id}/${raid.quests_msg_id.includes('/') ? raid.quests_msg_id : `${raid.channel_id}/${raid.quests_msg_id}`}\n-# Want your own copy? \`/quests\``);
  }
  // With an LFG chat channel set, the sheet goes there so the recruitment channel stays just signups.
  const chatId = chatChannelId(raid);
  if (chatId !== i.channelId) {
    try {
      const chat = await i.client.channels.fetch(chatId);
      let first;
      for (const k of keys) {
        const sent = await chat.send({ ...view.questMessage(k), content: first ? undefined : `📜 Quests for **${raid.title}** (<t:${raid.start_ts}:F>)` });
        first = first || sent;
      }
      raids.update(raid.id, { quests_msg_id: `${chatId}/${first.id}` });
      return say(i, `Posted the quest sheet in <#${chatId}>: https://discord.com/channels/${raid.guild_id}/${chatId}/${first.id}`);
    } catch { /* can't post there — fall through and post it right here instead */ }
  }
  await sendQuestSheets(i, keys, true);
  const msg = await i.fetchReply().catch(() => null);
  if (msg) raids.update(raid.id, { quests_msg_id: `${i.channelId}/${msg.id}` });
}

// ---------- professions ----------
async function professionsCommand(i) {
  const prof = require('../professions');
  const only = i.options.getString('profession');
  const user = i.options.getUser('user');
  const who = (p) => `${p.name ? `**${view.plain(p.name, 40)}**` : '*no character yet*'} · <@${p.user_id}>`;

  if (user) {
    const mine = chars.list(i.guildId, user.id).filter((c) => prof.list(c.professions).length)
      .map((c) => `${view.classEmoji(c.class)} **${c.name}** — ${prof.list(c.professions).join(', ')}`);
    const waiting = prof.claims.forUser(i.guildId, user.id).map((c) => `${c.char_name ? `**${c.char_name}**` : '*main (no character yet)*'} — ${prof.list(c.professions).join(', ')}`);
    const lines = [...mine, ...waiting];
    return i.reply({ embeds: [embed(`⚒️ ${user.username}'s professions`).setDescription(lines.length ? lines.join('\n') : 'Nothing on file. `/char professions` sets them.')], ...EPHEMERAL });
  }

  const rows = prof.overview(i.guildId).filter((r) => (only ? r.profession === only : r.people.length));
  if (!rows.length || (only && !rows[0].people.length)) return say(i, only ? `Nobody has listed ${only} yet.` : 'Nobody has listed professions yet. `/char professions` sets yours.');
  if (only) {
    const r = rows[0];
    return i.reply({ embeds: [embed(`⚒️ ${r.profession} — ${r.people.length}`).setDescription(view.fitLines(r.people.map(who)))], ...EPHEMERAL });
  }
  const e = view.professionsBoard(i.guildId);
  return i.reply({ embeds: [e], ...EPHEMERAL });
}

// ---------- help ----------
async function helpCommand(i) {
  const e = embed(`${config.guild.name} Raid Bot`)
    .setDescription('Sign up for raids with the buttons on each raid post. First time? Just press **Sign Up** — I\'ll ask for your class, spec and character name.')
    .addFields(
      { name: '🧙 Characters', value: '`/char add` · `/char list` · `/char main` · `/char remove` · `/char attune`\n`/roster` — everyone\'s mains by role and class' },
      { name: '📅 Raids & runs', value: '📜 The roster channel has the official roster — **Add a character** there\n📖 `/raidguide` — entrances, bosses, the Barrow door, rep · 🧪 `/consumes` — raid consumables for your class (also buttons on raid posts)\n`/raid list` · `/me raids` — what\'s coming up and what you answered\n`/lfg` — post a 5-man dungeon group\n`/event` — casual thing (RP night, world PvP, "anyone doing Strat?"), no roles needed\n🕓 Put **whenever** as the time on any of these to just gauge interest — press **Set a time** on it later\n`/raid groups` — party layout · `/raid missing` — who hasn\'t answered\n`/lockouts` — who\'s already saved this week\n`/quests` — Alliance quests for any dungeon or raid\n`/away set` — going to be gone? You\'ll be marked Absent automatically' },
      { name: '⚒️ Professions', value: '`/craft` — ask the crafters to make something\n`/professions` — who has what · `/char professions` — set yours (or use the panel in the professions channel)' },
      { name: '🎁 Loot', value: `**Soft reserve** button on raid posts · \`/sr list\` · \`/loot history\`${config.features.dkp ? ' · `/dkp show` · `/dkp standings`' : ''}` },
      { name: '🔔 Reminders', value: 'One ping for the roster 15 minutes before each raid (with the voice channel). Officers can change it with `/setup reminders`.' },
      { name: '🌍 Timezones', value: `Times on raid posts show in **your** local time automatically. When you *type* a time ("thursday 8pm"), I read it as ${config.timezone} unless you set your own with \`/me timezone\`.` },
      { name: '🛡️ Officers', value: '`/raid create` (repeat, deadline, soft reserves, role ping, thread) · `/raid edit` · `/raid reschedule`\n`/raid lock` · `/raid unlock` · `/raid cancel` · `/raid finish`\n`/raid add` · `/raid remove` · `/raid group` · `/raid ping` · `/raid export`\n`/loot add` · `/loot remove` · `/sr clear`\n`/schedule poll` — find a time that works · `/schedule close`\n`/logs status` · `/logs weekly` (preview / post) · `/logs recap`' },
      { name: '⚙️ Admins', value: '`/setup show` · `/setup channels` · `/setup voice` · `/setup professions` · `/setup officer` · `/setup roles`\n`/setup calendar` · `/setup log` · `/setup reminders` · `/setup events`' },
    );
  return i.reply({ embeds: [e], ...EPHEMERAL });
}

module.exports = { professionsCommand, questsCommand, questsButton, srCommand, lootCommand, dkpCommand, attendanceCommand, awayCommand, scheduleCommand, pollSelect, helpCommand, attendanceFor };
