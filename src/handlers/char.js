// /char, /roster and /me
const { EmbedBuilder, MessageFlags } = require('discord.js');
const config = require('../config');
const { chars, raids, signups, prefs } = require('../db');
const { EPHEMERAL, say, syncDiscordRoles, refreshRaid, zoneFor } = require('../services');
const { isZone } = require('../time');
const prof = require('../professions');
const view = require('../view');

// "bianca  davri" → "Bianca Davri". Letters, spaces, apostrophes and hyphens only.
const tidyName = (raw) => raw.trim().replace(/\s+/g, ' ').split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
const badName = (name) => (name.length < 2 ? 'That name is too short.'
  : !/^[\p{L}][\p{L}' -]*$/u.test(name) ? 'Character names can only use letters, spaces, apostrophes and hyphens.' : null);

// Checks a class/spec/role combo against config. Returns { role } or { error }.
function resolveRole(cls, spec, wantedRole) {
  const specs = config.classes[cls]?.specs;
  if (!specs) return { error: `**${cls}** isn't a class I know.` };
  const allowed = specs[spec];
  if (!allowed) return { error: `**${spec}** isn't a ${cls} spec. Pick one of: ${Object.keys(specs).join(', ')}.` };
  if (wantedRole && !allowed.includes(wantedRole)) {
    return { error: `${spec} ${cls} can be: ${allowed.map((r) => config.roles[r].name).join(' or ')}. Pick a different spec for ${config.roles[wantedRole].name}.` };
  }
  return { role: wantedRole || allowed[0], choice: allowed.length > 1 && !wantedRole };
}

async function charCommand(i) {
  const sub = i.options.getSubcommand();
  const g = i.guildId;

  if (sub === 'add') {
    const name = tidyName(i.options.getString('name'));
    if (badName(name)) return say(i, badName(name));
    const cls = i.options.getString('class');
    const spec = i.options.getString('spec');
    const r = resolveRole(cls, spec, i.options.getString('role'));
    if (r.error) return say(i, r.error);
    const c = chars.upsert(g, i.user.id, { name, cls, spec, role: r.role, makeMain: i.options.getBoolean('main') });
    const notes = [];
    const picked = prof.applyClaims(g, i.user.id);
    if (picked.includes(c.name)) notes.push(`⚒️ Added the professions you posted earlier: ${prof.list(chars.get(c.id).professions).join(', ')}`);
    if (r.choice) notes.push(`-# ${spec} can also be ${config.classes[cls].specs[spec].slice(1).map((x) => config.roles[x].name).join('/')} — run this again with the **role** option to switch.`);
    if (c.is_main && !(await syncDiscordRoles(i.member, c))) notes.push('-# (Couldn\'t update your Discord roles — an admin needs to run `/setup roles` and put my role above them.)');
    const fresh = chars.get(c.id);
    if (!fresh.prof_set) return i.reply({ ...require('./rosterboard').setupPrompt(fresh, [`Saved ${view.describeChar(c)}`, ...notes].join('\n')), ...EPHEMERAL });
    return say(i, [`Saved ${view.describeChar(c)}`, ...notes].join('\n'));
  }

  if (sub === 'list') {
    const user = i.options.getUser('user') || i.user;
    const list = chars.list(g, user.id);
    if (!list.length) return say(i, user.id === i.user.id ? 'No characters yet — add one with `/char add`.' : `${user} hasn't added any characters.`);
    const lines = list.map((c) => {
      const att = c.attunes.split(',').filter(Boolean).map((k) => config.attunements[k]?.name).filter(Boolean);
      const pr = prof.list(c.professions);
      return `${view.classEmoji(c.class)} **${c.name}**${c.is_main ? ' ⭐ main' : ''}\n-# ${c.spec} ${c.class} · ${config.roles[c.role].name}${pr.length ? ` · ⚒️ ${pr.join(', ')}` : ''}${att.length ? ` · 🔑 ${att.join(', ')}` : ''}`;
    });
    const e = view.panel(`${user.username}'s characters`).setDescription(view.fitLines(lines, { sep: '\n\n' }));
    if (user.id === i.user.id) e.setFooter({ text: `Change your main with /char main · ${view.TAG}` });
    return i.reply({ embeds: [e], flags: MessageFlags.Ephemeral });
  }

  const c = chars.byName(g, i.user.id, i.options.getString('name'));
  if (!c) return say(i, 'You don\'t have a character by that name.');

  if (sub === 'main') {
    chars.setMain(g, i.user.id, c.id);
    await syncDiscordRoles(i.member, chars.get(c.id));
    return say(i, `${c.name} is now your main ⭐`);
  }
  if (sub === 'remove') {
    chars.remove(g, i.user.id, c.id);
    prof.touch(g);
    await syncDiscordRoles(i.member, chars.main(g, i.user.id));
    return say(i, `Deleted **${c.name}**.`);
  }
  if (sub === 'professions') {
    if (i.options.getBoolean('clear')) {
      prof.setOn(c.id, []);
      return say(i, `Cleared **${c.name}**'s professions.`);
    }
    const picked = ['first', 'second', 'third'].map((k) => i.options.getString(k)).filter((p, n, a) => p && a.indexOf(p) === n);
    const primaries = picked.filter((p) => config.professions[p]?.primary);
    if (primaries.length > 2) return say(i, `A character can only have two main professions (you picked ${primaries.join(', ')}). Cooking, First Aid and Fishing don't count toward that.`);
    prof.setOn(c.id, picked);
    return say(i, `⚒️ **${c.name}**: ${picked.join(', ')}`);
  }

  if (sub === 'attune') {
    const key = i.options.getString('attunement');
    const done = i.options.getBoolean('done') ?? true;
    chars.setAttune(c.id, key, done);
    // Any live raid posts showing the 🔑 marker for this character need a refresh.
    for (const r of raids.upcoming(g)) {
      if (config.raids[r.kind]?.attune === key && signups.get(r.id, i.user.id)?.char_id === c.id) await refreshRaid(i.client, r.id);
    }
    const a = config.attunements[key];
    return say(i, done ? `🔑 **${c.name}** is attuned for ${a.name} (${a.item}).` : `**${c.name}** is no longer marked attuned for ${a.name}.`);
  }
}

// Guild overview: mains grouped by role, with class counts.
async function rosterCommand(i) {
  const cls = i.options.getString('class');
  const alts = i.options.getBoolean('alts');
  let list = alts ? chars.all(i.guildId) : chars.mains(i.guildId);
  if (cls) list = list.filter((c) => c.class === cls);
  if (!list.length) return say(i, 'Nobody has registered a character yet — `/char add` gets it started.');

  const embed = new EmbedBuilder().setColor(view.COLORS.info)
    .setTitle(`${config.guild.name} roster — ${list.length} ${alts ? 'characters' : 'mains'}${cls ? ` (${cls})` : ''}`)
    .setFooter({ text: view.TAG });
  for (const r of Object.keys(config.roles)) {
    const members = list.filter((c) => c.role === r);
    const lines = members.map((c) => `${view.classEmoji(c.class)} **${view.plain(c.name, 30)}** <@${c.user_id}>${alts && !c.is_main ? ' · alt' : ''}`);
    const value = lines.length ? view.fitLines(lines, { max: 1000 }) : '—';
    embed.addFields({ name: `${config.roles[r].emoji} ${config.roles[r].label} — ${members.length}`, value, inline: false });
  }
  const counts = Object.keys(config.classes).map((k) => [k, list.filter((c) => c.class === k).length]).filter(([, n]) => n);
  embed.setDescription(counts.map(([k, n]) => `${view.classEmoji(k)} ${k} **${n}**`).join(' · '));
  return i.reply({ embeds: [embed] });
}

async function meCommand(i) {
  const sub = i.options.getSubcommand();
  if (sub === 'dms') {
    const on = i.options.getBoolean('on');
    prefs.setDm(i.guildId, i.user.id, on);
    return say(i, on ? '📬 I\'ll DM you raid reminders.' : '🔕 No more DMs from me. (Channel pings still happen.)');
  }
  if (sub === 'timezone') {
    const zone = i.options.getString('zone').trim();
    if (!isZone(zone)) return say(i, `I don't know the timezone "${zone}". Start typing your city and pick one from the list, e.g. **America/Chicago** or **Europe/London**.`);
    prefs.setTz(i.guildId, i.user.id, zone === config.timezone ? null : zone);
    const nowTs = Math.floor(Date.now() / 1000);
    return say(i, `🌍 Got it — times you type (like "thursday 8pm") are now read as **${zone}**. Your clock should say <t:${nowTs}:t> right now; if it doesn't, pick a different zone.\n-# Raid posts already show everyone their own local time automatically.`);
  }
  const WORD = { confirmed: '✅ Signed up', late: '⏰ Signed up (late)', tentative: '🤔 Tentative', bench: '🪑 Bench', absent: '🚫 Absent' };
  const lines = raids.upcoming(i.guildId).map((r) => {
    const s = signups.get(r.id, i.user.id);
    const c = s?.char_id ? chars.get(s.char_id) : null;
    const state = s ? `${WORD[s.status] || s.status}${c ? ` as **${c.name}**` : ''}` : '❔ No answer yet';
    const link = view.raidLink(r);
    const title = r.title.replace(/[[\]]/g, '');
    return `**${link ? `[${title}](${link})` : title}**\n${view.whenLine(r)}\n-# ${state}`;
  });
  const e = view.panel('Your upcoming raids', { footer: `Times you type are read as ${zoneFor(i)} — /me timezone to change` })
    .setDescription(lines.length ? view.fitLines(lines, { sep: '\n\n' }) : 'Nothing scheduled.');
  return i.reply({ embeds: [e], flags: MessageFlags.Ephemeral });
}

module.exports = { charCommand, rosterCommand, meCommand, resolveRole, tidyName, badName };
