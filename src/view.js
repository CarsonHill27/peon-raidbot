// Builds everything the bot posts: raid signup cards, party layouts, the calendar, soft-reserve lists, polls.
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, escapeMarkdown } = require('discord.js');
const config = require('./config');
const { signups, reserves, raids, polls } = require('./db');
const { buildGroups, isIn, inProgress } = require('./roster');
const quests = require('./quests');

// Open signups: raids are red, dungeon runs green. Cancelled is a dark grey so it never looks like an open raid.
const COLORS = { open: 0x2ecc71, raid: 0xe74c3c, casual: 0x9b59b6, locked: 0xf1c40f, cancelled: 0x4f545c, done: 0x7f8c8d, info: 0x5865f2 };
// Open signups: raids red, dungeon runs green, casual events purple.
const cardColor = (raid) => (raid.status !== 'open' ? COLORS[raid.status] || COLORS.open
  : raid.kind === 'dungeon' ? COLORS.open : raid.kind === 'casual' ? COLORS.casual : COLORS.raid);
const STATUS_TEXT = { open: '🟢 Signups open', locked: '🔒 Roster locked', cancelled: '❌ Cancelled', done: '✅ Finished' };
const TAG = `${config.guild.name} · ${config.guild.faction} · ${config.guild.realmType}`;
// The time line in lists and calendars: the real time, or "Whenever" for an interest check.
const dayOf = (r) => require('./time').dayName(r.flex_day);
const whenLine = (r) => (r.flexible && r.flex_day ? `🕓 ${dayOf(r)} — time TBD`
  : r.flexible ? `🕓 Whenever — gauging interest · open until <t:${r.start_ts}:D>` : `<t:${r.start_ts}:F> · <t:${r.start_ts}:R>`);
// The top of a signup card: when it is and who runs it.
function whenBlock(raid, started, verb) {
  const live = raid.status === 'open' || raid.status === 'locked';
  const voice = raid.voice_channel_id && live ? `\n🔊 Voice: <#${raid.voice_channel_id}>` : '';
  if (raid.flexible && raid.flex_day) { // "sunday whenever": the day is set, the time isn't
    return raid.status === 'done'
      ? `**🕓 ${dayOf(raid)} — closed**\nNo time was set · ${verb.host} <@${raid.leader_id}>`
      : `**🕓 ${dayOf(raid)} — time TBD**\nSign up if you're in; the ${verb.who} picks the time.\n-# ${verb.host} <@${raid.leader_id}>`;
  }
  if (raid.flexible) {
    return raid.status === 'done'
      ? `**🕓 Interest check — closed**\nNo time was set · ${verb.host} <@${raid.leader_id}>`
      : `**🕓 Whenever — no time yet**\nSign up if you'd go; the ${verb.who} sets a time once there's enough.\n-# Open until <t:${raid.start_ts}:D> · ${verb.host} <@${raid.leader_id}>`;
  }
  return `**<t:${raid.start_ts}:F>**\n${raid.status === 'done' ? verb.past : started ? 'Started' : 'Starts'} <t:${raid.start_ts}:R> · ${verb.host} <@${raid.leader_id}>${voice}`;
}
const setTimeBtn = (raid) => new ButtonBuilder().setCustomId(`when:${raid.id}`).setLabel('Set a time').setStyle(ButtonStyle.Primary).setEmoji('📅');

const classEmoji = (cls) => config.classes[cls]?.emoji || '❔';
const roleEmoji = (role) => config.roles[role]?.emoji || '❔';
const hasAttune = (s, key) => (s.attunes || '').split(',').includes(key);
// "📣 Ping everyone signed up: @role" — the temporary sign-up role (src/raidroles.js). Mentions in embeds never ping.
// Pugs press this to get a guest pass (src/guests.js) before signing up.
const guestBtn = (raid) => new ButtonBuilder().setCustomId(`gp:${raid.id}`).setLabel('Guest pass').setEmoji('🎟️').setStyle(ButtonStyle.Secondary);
const squadLine = (raid) => { const m = require('./raidroles').mention(raid); return m ? `📣 Ping everyone signed up: ${m}` : null; };
const attuneKey = (raid) => config.raids[raid.kind]?.attune;
const cut = (text, n) => (text.length > n ? `${text.slice(0, n - 1)}…` : text);
// Text players typed (notes, item names): one line, and any * _ ~ ` can't accidentally turn into formatting.
const plain = (text, n = 100) => escapeMarkdown(cut(String(text).replace(/\s*\n+\s*/g, ' ').trim(), n));
// A standard embed so every bot message looks like part of the same family.
const panel = (title, { color = COLORS.info, footer } = {}) => new EmbedBuilder().setColor(color).setTitle(title)
  .setFooter({ text: footer ? `${footer} · ${TAG}` : TAG });
// Adds lines to a description until it's full, then says how many were left out (never cuts a line in half).
function fitLines(lines, { sep = '\n', max = 3900, more = (n) => `…and ${n} more` } = {}) {
  let out = '';
  for (let i = 0; i < lines.length; i++) {
    const next = (out ? sep : '') + lines[i];
    if ((out + next).length > max) return `${out}${sep}${more(lines.length - i)}`;
    out += next;
  }
  return out;
}
const COUNT_WORD = (r, n) => (r.kind === 'casual' ? `${n} going` : `${n} of ${r.size} signed`);
const kindLabel = (raid) => (raid.kind === 'dungeon' ? 'Dungeon run' : raid.kind === 'casual' ? 'Event' : config.raids[raid.kind] ? 'Raid' : 'Guild event');
const raidLink = (r) => (r.message_id ? `https://discord.com/channels/${r.guild_id}/${r.channel_id}/${r.message_id}` : '');
const describeChar = (c) => `${classEmoji(c.class)} **${c.name}** — ${c.spec} ${c.class} (${config.roles[c.role].name})${c.is_main ? ' ⭐' : ''}`;

// Discord caps a whole embed at 6000 chars; big rosters fall back to compact lines.
const embedLength = (e) => {
  const d = e.data;
  return (d.title || '').length + (d.description || '').length + (d.footer?.text || '').length
    + (d.fields || []).reduce((n, f) => n + f.name.length + f.value.length, 0);
};

// Discord fields max out at 1024 chars; trim politely for 40-mans.
function fieldText(lines, limit = 990) {
  if (!lines.length) return '—';
  let out = '';
  for (let i = 0; i < lines.length; i++) {
    const next = (out ? '\n' : '') + lines[i];
    if ((out + next).length > limit) return `${out}\n…and ${lines.length - i} more`;
    out += next;
  }
  return out;
}

// Who still needs the attunement item, as one line. If nobody on the roster has marked it yet, say that instead of
// listing everyone.
function keyLine(rostered, key) {
  const named = rostered.filter((s) => s.name);
  const missing = named.filter((s) => !hasAttune(s, key));
  if (!missing.length) return null;
  const item = config.attunements[key].item;
  if (missing.length === named.length) return `🔑 Nobody's marked their ${item} yet — \`/char attune\``;
  return `🔑 Still need the ${item}: ${cut(missing.map((s) => s.name).join(', '), 300)}`;
}

function raidMessage(raid) {
  if (raid.kind === 'casual') return casualMessage(raid);
  const all = signups.forRaid(raid.id);
  const key = attuneKey(raid);
  // Columns are narrow on PC (Raid-Helper style), so each line is just class emoji + name (+ ⏰ late, 📝 left a note —
  // the notes are listed under the columns; who still needs a key is one line up top). Names only: mention pills wrap badly.
  const pugs = require('./guests').guestIds(raid.guild_id); // 🎟️ = guest pass (not in the guild)
  const tail = (s) => `${pugs.has(s.user_id) ? ' 🎟️' : ''}${s.status === 'late' ? ' ⏰' : ''}${s.note ? ' 📝' : ''}`;
  const full = (s) => (s.name ? `${classEmoji(s.class)} ${s.name}${tail(s)}` : `<@${s.user_id}>${tail(s)}`); // plain: bold wraps sooner in a narrow column
  const compact = (s) => (s.name ? `${classEmoji(s.class)} ${s.name}${tail(s)}` : `<@${s.user_id}>`);

  // Try the detailed layout first, then tighter ones until it fits Discord's size limit.
  for (const [line, limit] of [[full, 980], [compact, 980], [compact, 600]]) {
    const built = build(raid, all, line, limit);
    if (embedLength(built.embeds[0]) <= 5700) return built;
  }
  return build(raid, all, compact, 300);
}

// Layout, Raid-Helper style: when + who leads → one status line → extras → raid notes, then the roster as side-by-side
// columns (Tanks | Healers | DPS, then Tentative | Bench | Absent). On PC Discord lays inline fields out in rows of
// three; on phones it stacks them, so mobile looks like a simple list.
function build(raid, all, line, limit) {
  const rostered = all.filter(isIn);
  const byRole = (r) => rostered.filter((s) => s.role === r);
  const dpsCount = byRole('melee').length + byRole('ranged').length;
  const key = attuneKey(raid);
  const deadlineTs = raid.deadline_min ? raid.start_ts - raid.deadline_min * 60 : 0;
  const srUsers = raid.sr_count ? new Set(reserves.forRaid(raid.id).map((r) => r.user_id)).size : 0;
  const repeat = raid.repeat_days === 7 ? 'weekly' : raid.repeat_days === 14 ? 'every two weeks' : raid.repeat_days ? `every ${raid.repeat_days} days` : null;
  const spotsLeft = raid.size - rostered.length;
  const live = raid.status === 'open' || raid.status === 'locked';
  // Once the start time has passed, a live raid is "in progress": the card swaps to a Finished button.
  const started = inProgress(raid);

  const extras = [
    deadlineTs && raid.status === 'open' ? `Signups close <t:${deadlineTs}:R>` : null,
    raid.sr_count ? `Soft reserves: ${raid.sr_count} per player · ${srUsers} in so far` : null,
    repeat ? `Repeats ${repeat}` : null,
    key ? keyLine(rostered, key) : null,
    squadLine(raid),
  ].filter(Boolean);

  const desc = [
    whenBlock(raid, started, { host: 'led by', past: 'Ran', who: 'leader' }),
    `${started ? '⚔️ In progress' : raid.flexible && raid.status === 'done' ? '🕓 Closed' : STATUS_TEXT[raid.status] || raid.status} — **${rostered.length}/${raid.size}** ${raid.flexible ? 'interested' : 'signed'}${raid.status === 'open' && spotsLeft > 0 ? ` · ${spotsLeft} to go` : ''}`,
    extras.length ? extras.join('\n') : null,
    raid.notes ? `> 📝 ${raid.notes.replace(/\n/g, '\n> ')}` : null,
  ].filter(Boolean).join('\n\n');

  const embed = new EmbedBuilder().setColor(cardColor(raid))
    .setAuthor({ name: `${kindLabel(raid)} · ${raid.size} players` })
    .setTitle(raid.title).setDescription(desc);

  // Row 1: the three role columns with their caps. DPS lists melee, then ranged, each under a small label.
  const col = (list) => (list.length ? fieldText(list.map(line), limit) : '—');
  const melee = byRole('melee');
  const ranged = byRole('ranged');
  // Small italic sub-headings (Discord ignores -# subtext inside embed fields), with a gap between the two groups.
  const dps = [
    ...(melee.length ? ['*Melee*', ...melee.map(line)] : []),
    ...(melee.length && ranged.length ? ['\u200b'] : []),
    ...(ranged.length ? ['*Ranged*', ...ranged.map(line)] : []),
  ];
  embed.addFields(
    { name: `${config.roles.tank.emoji} Tanks ${byRole('tank').length}/${raid.cap_tank}`, value: col(byRole('tank')), inline: true },
    { name: `${config.roles.healer.emoji} Healers ${byRole('healer').length}/${raid.cap_healer}`, value: col(byRole('healer')), inline: true },
    { name: `⚔️ DPS ${dpsCount}/${raid.cap_dps}`, value: dps.length ? fieldText(dps, limit) : '—', inline: true },
  );
  // Row 2: everyone not on the roster, only the groups that have someone.
  const others = [
    ['🤔 Tentative', all.filter((s) => s.status === 'tentative')],
    ['🪑 Bench', all.filter((s) => s.status === 'bench')],
    ['🚫 Absent', all.filter((s) => s.status === 'absent')],
  ].filter(([, list]) => list.length);
  // (Row 1 is exactly three columns, so Discord starts these on a new row by itself.)
  for (const [name, list] of others) embed.addFields({ name: `${name} ${list.length}`, value: fieldText(list.map(line), limit), inline: true });
  // Notes people left, under the columns (📝 marks who).
  const notes = all.filter((s) => s.note);
  if (notes.length) {
    embed.addFields({ name: '📝 Notes', value: fieldText(notes.map((s) => `**${s.name ? plain(s.name, 40) : `<@${s.user_id}>`}:** ${plain(s.note, 120)}`), limit), inline: false });
  }

  // Class breakdown in the footer so leaders can eyeball buffs at a glance.
  const counts = {};
  rostered.forEach((s) => s.class && (counts[s.class] = (counts[s.class] || 0) + 1));
  const breakdown = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join(' · ');
  const tag = `${TAG} · ${raid.kind === 'dungeon' ? 'Run' : 'Raid'} #${raid.id}`;
  embed.setFooter({ text: breakdown ? `${breakdown}\n${tag}` : tag });

  if (!live) return { embeds: [embed], components: [] };

  // Colour does the talking on the buttons: green = I'm in, red = I'm out, grey = everything else.
  const btn = (id, label, style) => new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style);
  const questBtn = quests.lookup(raid.title, raid.kind).length ? btn(`q:${raid.id}`, 'Quests', ButtonStyle.Secondary).setEmoji('📜') : null;

  // Raids get a guide and a "what consumables do I bring" button (both answer privately).
  const prep = require('./raidinfo')[raid.kind]
    ? [btn(`rg:${raid.id}`, 'Raid guide', ButtonStyle.Secondary).setEmoji('📖'), btn(`cs:${raid.id}`, 'My consumes', ButtonStyle.Secondary).setEmoji('🧪')] : [];
  // Officers: everyone's consumables added up (only on the signup layout — the in-progress row is full).
  const shop = prep.length ? [btn(`sh:${raid.id}`, 'Shopping list', ButtonStyle.Secondary).setEmoji('🧾')] : [];

  // In progress: one row. Finished closes it out; late joiners can still hop in if there's room; Quests stays handy.
  if (started) {
    const row = [btn(`fin:${raid.id}`, 'Finished', ButtonStyle.Success).setEmoji('🏁')];
    if (raid.status === 'open' && spotsLeft > 0) row.push(btn(`su:${raid.id}:confirmed`, 'Join in', ButtonStyle.Secondary));
    if (questBtn) row.push(questBtn);
    row.push(...prep);
    if (row.length < 5 && raid.status === 'open' && spotsLeft > 0) row.push(guestBtn(raid));
    return { embeds: [embed], components: [new ActionRowBuilder().addComponents(...row)] };
  }

  const row2 = [btn(`swap:${raid.id}`, 'Change character', ButtonStyle.Secondary), btn(`note:${raid.id}`, 'Add note', ButtonStyle.Secondary)];
  if (raid.flexible) row2.unshift(setTimeBtn(raid)); // no soft reserves until it has a time, so the row still fits
  if (raid.sr_count && !raid.flexible) row2.push(btn(`sr:${raid.id}`, 'Soft reserve', ButtonStyle.Secondary));
  if (questBtn) row2.push(questBtn);
  row2.push(btn(`leave:${raid.id}`, 'Remove me', ButtonStyle.Secondary));
  // 🎟️ Guest pass for pugs: on the guide row for raids, otherwise wherever there's room.
  let row3 = [];
  if (prep.length) row3 = [...prep, ...shop, guestBtn(raid)];
  else if (row2.length < 5) row2.splice(row2.length - 1, 0, guestBtn(raid)); // just before "Remove me"
  else row3 = [guestBtn(raid)];
  return {
    embeds: [embed],
    components: [
      new ActionRowBuilder().addComponents(
        btn(`su:${raid.id}:confirmed`, 'Sign Up', ButtonStyle.Success).setEmoji('✅'),
        btn(`su:${raid.id}:late`, 'Late', ButtonStyle.Primary),
        btn(`su:${raid.id}:tentative`, 'Tentative', ButtonStyle.Secondary),
        btn(`su:${raid.id}:bench`, 'Bench', ButtonStyle.Secondary),
        btn(`su:${raid.id}:absent`, 'Absent', ButtonStyle.Danger),
      ),
      new ActionRowBuilder().addComponents(...row2),
      ...(row3.length ? [new ActionRowBuilder().addComponents(...row3)] : []),
    ],
  };
}

// A casual event (RP night, world PvP, "anyone doing Strat?"): no roles, no characters needed — just Going / Maybe / Can't.
function casualMessage(raid) {
  const all = signups.forRaid(raid.id);
  const going = all.filter(isIn);
  const maybe = all.filter((s) => s.status === 'tentative');
  const cant = all.filter((s) => s.status === 'absent');
  const live = raid.status === 'open' || raid.status === 'locked';
  const started = inProgress(raid);
  const pugs = require('./guests').guestIds(raid.guild_id);
  const who = (s) => `<@${s.user_id}>${pugs.has(s.user_id) ? ' 🎟️' : ''}${s.note ? ' 📝' : ''}`;
  const desc = [
    whenBlock(raid, started, { host: 'hosted by', past: 'Was', who: 'host' }),
    raid.status === 'open' || raid.status === 'locked' ? `${started ? '⚔️ Happening now' : STATUS_TEXT[raid.status]} — **${going.length} ${raid.flexible ? 'interested' : 'going'}**${maybe.length ? ` · ${maybe.length} maybe` : ''}` : raid.flexible && raid.status === 'done' ? `🕓 Closed — ${going.length} were interested` : STATUS_TEXT[raid.status] || raid.status,
    squadLine(raid),
    raid.notes ? `> 📝 ${raid.notes.replace(/\n/g, '\n> ')}` : null,
  ].filter(Boolean).join('\n\n');
  const embed = new EmbedBuilder().setColor(cardColor(raid)).setAuthor({ name: 'Event · anyone welcome' }).setTitle(raid.title)
    .setDescription(desc).setFooter({ text: `${TAG} · Event #${raid.id}` });
  // Side-by-side columns on PC (stacked on phones), like the raid card.
  const blocks = [['✅ Going', going], ['🤔 Maybe', maybe], ['🚫 Can\'t make it', cant]].filter(([name, list]) => list.length || name.includes('Going'));
  for (const [name, list] of blocks) {
    embed.addFields({ name: `${name} — ${list.length}`, value: list.length ? fitLines(list.map(who), { max: 980 }) : '—', inline: true });
  }
  const notes = all.filter((s) => s.note);
  if (notes.length) embed.addFields({ name: '📝 Notes', value: fitLines(notes.map((s) => `<@${s.user_id}>: ${plain(s.note, 120)}`), { max: 980 }), inline: false });
  if (!live) return { embeds: [embed], components: [] };
  const btn = (id, label, style) => new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style);
  const questBtn = quests.lookup(raid.title, raid.kind).length ? btn(`q:${raid.id}`, 'Quests', ButtonStyle.Secondary).setEmoji('📜') : null;
  const row = started
    ? [btn(`fin:${raid.id}`, 'Finished', ButtonStyle.Success).setEmoji('🏁'), btn(`su:${raid.id}:confirmed`, 'Join in', ButtonStyle.Secondary)]
    : [btn(`su:${raid.id}:confirmed`, 'Going', ButtonStyle.Success).setEmoji('✅'), btn(`su:${raid.id}:tentative`, 'Maybe', ButtonStyle.Secondary),
      btn(`su:${raid.id}:absent`, 'Can\'t', ButtonStyle.Danger), btn(`note:${raid.id}`, 'Add note', ButtonStyle.Secondary)];
  if (questBtn) row.push(questBtn);
  const rows = [new ActionRowBuilder().addComponents(...row)];
  if (raid.flexible && !started) rows.push(new ActionRowBuilder().addComponents(setTimeBtn(raid)));
  return { embeds: [embed], components: rows };
}

// A craft request card.
function craftMessage(req) {
  const STATE = { open: '🟢 Looking for a crafter', claimed: `🛠️ <@${req.claimed_by}> is on it`, done: '✅ Done', cancelled: '❌ Cancelled' };
  const embed = new EmbedBuilder()
    .setColor(req.status === 'open' ? COLORS.casual : req.status === 'claimed' ? COLORS.locked : COLORS.done)
    .setAuthor({ name: `Craft request · ${req.profession}` })
    .setTitle(req.item)
    .setDescription([
      `Asked by <@${req.requester_id}> <t:${req.ts}:R>`,
      req.note ? `> ${plain(req.note, 200)}` : null,
      STATE[req.status],
    ].filter(Boolean).join('\n\n'))
    .setFooter({ text: `${TAG} · Request #${req.id}` });
  const btn = (id, label, style) => new ButtonBuilder().setCustomId(`cr:${id}:${req.id}`).setLabel(label).setStyle(style);
  const row = req.status === 'open' ? [btn('take', 'I can make it', ButtonStyle.Success), btn('cancel', 'Never mind', ButtonStyle.Secondary)]
    : req.status === 'claimed' ? [btn('done', 'Done', ButtonStyle.Success), btn('drop', 'Can\'t after all', ButtonStyle.Secondary)] : [];
  return { embeds: [embed], components: row.length ? [new ActionRowBuilder().addComponents(...row)] : [] };
}

function groupsEmbed(raid) {
  const rostered = signups.forRaid(raid.id).filter((s) => isIn(s) && s.role);
  const groups = buildGroups(rostered);
  const embed = panel(`Parties — ${raid.title}`, { footer: `${kindLabel(raid)} #${raid.id}` })
    .setDescription(rostered.length
      ? 'Tanks and healers spread out, melee together, ranged together.\n-# 📌 = placed by an officer with `/raid group`'
      : 'Nobody on the roster yet.');
  if (!rostered.length) return embed;
  groups.forEach((g, i) => {
    const tag = { tank: ' · tank', healer: ' · healer' };
    const value = g.map((s) => `${classEmoji(s.class)} ${s.name}${tag[s.role] || ''}${s.group_no ? ' 📌' : ''}`).join('\n') || '*empty*';
    embed.addFields({ name: `Group ${i + 1}`, value: `${value}\n\u200b`, inline: true });
  });
  return embed;
}

function calendarEmbed(guildId) {
  const list = raids.upcoming(guildId);
  const embed = panel(`📅 ${config.guild.name} calendar`, { footer: 'Updates by itself' });
  if (!list.length) return embed.setDescription('Nothing scheduled right now.');
  const lines = list.map((r) => {
    const n = signups.forRaid(r.id).filter(isIn).length;
    const link = raidLink(r);
    const state = inProgress(r) ? ' · in progress' : r.status === 'locked' ? ' · locked' : '';
    const label = r.title.replace(/[[\]]/g, '');
    return `**${link ? `[${label}](${link})` : label}**${state}\n${whenLine(r)}\n-# ${kindLabel(r)} · ${COUNT_WORD(r, n)}${r.voice_channel_id ? ` · <#${r.voice_channel_id}>` : ''}`;
  });
  return embed.setDescription(fitLines(lines, { sep: '\n\n', more: (n) => `…and ${n} more — see \`/raid list\`` }));
}

function reservesEmbed(raid) {
  const rows = reserves.forRaid(raid.id);
  const names = new Map(signups.forRaid(raid.id).map((s) => [s.user_id, s.name]));
  const byItem = new Map();
  for (const r of rows) {
    const k = r.item.toLowerCase();
    if (!byItem.has(k)) byItem.set(k, { item: r.item, who: [] });
    byItem.get(k).who.push(names.get(r.user_id) ? escapeMarkdown(names.get(r.user_id)) : `<@${r.user_id}>`);
  }
  const lines = [...byItem.values()].sort((a, b) => b.who.length - a.who.length || a.item.localeCompare(b.item))
    .map((e) => `**${plain(e.item, 80)}**${e.who.length > 1 ? ` ×${e.who.length}` : ''}\n-# ${e.who.join(', ')}`);
  const players = new Set(rows.map((r) => r.user_id)).size;
  return panel(`🎁 Soft reserves — ${raid.title}`, { footer: `${kindLabel(raid)} #${raid.id}` })
    .setDescription(lines.length
      ? `${rows.length} reserve${rows.length === 1 ? '' : 's'} from ${players} player${players === 1 ? '' : 's'}\n\n${fitLines(lines, { more: (n) => `…and ${n} more items — \`/raid export\` has them all` })}`
      : 'No reserves yet.');
}

// The professions board: who has what. Used by the panel in #professions and by /professions.
function professionsBoard(guildId, { panel: isPanel = false } = {}) {
  const prof = require('./professions');
  const rows = prof.overview(guildId);
  const used = rows.filter((r) => r.people.length);
  const e = panel('⚒️ Guild professions', { footer: isPanel ? 'Updates by itself' : undefined })
    .setDescription([
      isPanel ? '**Register yours:** press the button below, or just post them here like "mining and blacksmithing".' : null,
      used.length ? 'Who to ask for crafts and mats.' : 'Nobody has registered professions yet.',
    ].filter(Boolean).join('\n') + '\n\u200b');
  // One line per profession: "**AluMinu** @alumnu · **Wind** @wind_gg". People with no character yet show as just their @.
  for (const r of used) {
    const who = r.people.map((p) => (p.name ? `**${plain(p.name, 24)}** <@${p.user_id}>` : `<@${p.user_id}>`));
    e.addFields({ name: `${r.profession} — ${r.people.length}`, value: fitLines(who, { sep: ' · ', max: 1000 }), inline: false });
  }
  const missing = rows.filter((r) => config.professions[r.profession].primary && !r.people.length).map((r) => r.profession);
  if (missing.length && used.length) e.addFields({ name: 'Nobody yet', value: missing.join(', '), inline: false });
  return e;
}

function professionsPanel(guildId) {
  return {
    embeds: [professionsBoard(guildId, { panel: true })],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('pp:set').setLabel('Set my professions').setEmoji('⚒️').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('pp:find').setLabel('Find a crafter').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('pp:clear').setLabel('Clear mine').setStyle(ButtonStyle.Secondary),
    )],
  };
}

// Alliance quest sheet for one dungeon or raid.
function questMessage(key) {
  const inst = quests.instances[key];
  const line = (q) => {
    const head = [`**${q.n}**`, q.cls ? `${q.cls} only` : null, q.l ? `lvl ${q.l}+` : null, q.g || null].filter(Boolean).join(' · ');
    const sub = [q.c?.length ? `⛓ ${q.c.join(' → ')}` : null, q.o ? `🎯 ${q.o}` : null].filter(Boolean).join(' · ');
    return sub ? `${head}\n-# ${sub}` : head;
  };
  const general = inst.quests.filter((q) => !q.cls);
  const sections = [
    ['🧭 Pick up before you go', general.filter((q) => !q.in)],
    ['🚪 Starts inside', general.filter((q) => q.in)],
    ['🎓 Class quests', inst.quests.filter((q) => q.cls)],
  ].filter(([, list]) => list.length);

  const parts = [`📍 ${inst.where}${inst.levels ? ` · levels ${inst.levels}` : ''}`];
  if (inst.note) parts.push(inst.note);
  if (inst.steps) parts.push(`**🔑 Attunement, step by step**\n${inst.steps.map((s, n) => `${n + 1}. ${s}`).join('\n')}`);
  for (const [title, list] of sections) parts.push(`**${title} (${list.length})**\n${list.map(line).join('\n')}`);
  if (!sections.length && !inst.steps && !inst.note) parts.push('No Alliance quests known for this one yet.');

  const embed = new EmbedBuilder().setColor(COLORS.info)
    .setTitle(`📜 ${inst.name} — Alliance quests`)
    .setDescription(cut(parts.join('\n\n'), 4000))
    .setFooter({ text: `⛓ = do these first, in order · From Warcraft Tavern's Forever guides; double-check against the in-game Dungeon Journal` });
  const link = new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Full guide with rewards').setURL(inst.link);
  return { embeds: [embed], components: [new ActionRowBuilder().addComponents(link)] };
}

function pollMessage(poll) {
  const votes = polls.votes(poll.id);
  const voters = new Set(votes.map((v) => v.user_id));
  const counts = poll.options.map((_, i) => votes.filter((v) => v.option_idx === i));
  const best = Math.max(0, ...counts.map((c) => c.length));
  const embed = new EmbedBuilder().setColor(poll.status === 'open' ? COLORS.open : COLORS.done)
    .setTitle(`🗳️ ${poll.title}`)
    .setDescription(poll.status === 'open'
      ? `Pick **every** time you can make from the menu below. ${voters.size} ${voters.size === 1 ? 'person has' : 'people have'} answered.`
      : `Poll closed — ${voters.size} answered.`)
    .setFooter({ text: `Poll #${poll.id} · ${TAG}` });
  poll.options.forEach((ts, i) => {
    const who = counts[i].map((v) => `<@${v.user_id}>`);
    embed.addFields({
      name: `${counts[i].length && counts[i].length === best ? '⭐ ' : ''}${i + 1}. ${counts[i].length} can make it`,
      value: `<t:${ts}:F>\n${cut(who.join(' ') || '—', 900)}`,
    });
  });
  if (poll.status !== 'open') return { embeds: [embed], components: [] };
  const menu = new StringSelectMenuBuilder().setCustomId(`poll:${poll.id}`).setPlaceholder('Which times work for you?')
    .setMinValues(0).setMaxValues(poll.options.length)
    .addOptions(poll.options.map((ts, i) => ({ label: `Option ${i + 1}`, description: require('./time').fmt(ts), value: String(i) })));
  return { embeds: [embed], components: [new ActionRowBuilder().addComponents(menu)] };
}

module.exports = {
  raidMessage, craftMessage, COUNT_WORD, whenLine, groupsEmbed, calendarEmbed, reservesEmbed, pollMessage, questMessage, professionsBoard, professionsPanel, panel, fitLines, plain, kindLabel,
  classEmoji, roleEmoji, describeChar, raidLink, hasAttune, attuneKey, cut, COLORS, TAG,
};
