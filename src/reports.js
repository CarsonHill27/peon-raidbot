// 📊 #raid-reports. Three kinds of post:
//   🧾 Recap   — after each logged session on Warcraft Logs (once the log stops growing for 30 min)
//   🏆 First kill — the first time the guild kills a boss
//   📈 Weekly  — Tuesday 11 AM: progression, the week's numbers, awards, plus the bot's own stats
// Warcraft Logs parts switch on when WCL_CLIENT_ID / WCL_CLIENT_SECRET are in .env. The weekly post works without them
// (it just shows the bot's own stats).
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { DateTime } = require('luxon');
const config = require('./config');
const { wcl: cache, state, raids, signups, db } = require('./db');
const wcl = require('./wcl');

const C = () => config.reports || {};
const W = () => C().warcraftLogs || {};
const GOLD = 0xf1c40f, BLUE = 0x3498db, GREEN = 0x2ecc71;
const SEED_DAYS = 60; // first run: read this far back to learn progression (no posts for old logs)
const RECENT_H = 36; // first run: logs that ended within this many hours still get a recap

async function channel(client) {
  try { return await client.channels.fetch(C().channelId); } catch { return null; }
}
const fmtDay = (ms) => DateTime.fromMillis(ms, { zone: config.timezone }).toFormat('ccc LLL d');
const fmtTime = (ms) => DateTime.fromMillis(ms, { zone: config.timezone }).toFormat('h:mm a');
const name = (s) => s.replace(/[*_`~|]/g, '');
// The in-game guild roster from Warcraft Logs, refreshed every 6 hours (kept in bot_state so a restart doesn't refetch).
let members = null;
async function guildNames(force = false) {
  const saved = members || JSON.parse(state.get('wcl_members') || 'null');
  if (!force && saved && Date.now() - saved.at < 6 * 3600_000) return (members = saved).names;
  try {
    const names = await wcl.guildMembers();
    if (names.length) { members = { at: Date.now(), names }; state.set('wcl_members', JSON.stringify(members)); }
  } catch (e) { console.warn('Couldn\'t load the guild roster from Warcraft Logs:', e.message); }
  return (members || saved)?.names || [];
}

// "@Carson (Yumi Zumi)": a log name matched to whoever has that character on the roster (alts too). Spaces and
// punctuation don't matter ("Yumi Zumi" = "YumiZumi"); a unique first name also matches. Unmatched names stay plain.
const norm = (x) => String(x || '').toLowerCase().replace(/[^a-z]/g, '');
function namer(gid) {
  const full = new Map(), first = new Map();
  if (gid) for (const c of db.prepare('SELECT user_id, name FROM characters WHERE guild_id=?').all(gid)) {
    full.set(norm(c.name), c.user_id);
    const f = norm(String(c.name).split(/\s+/)[0]);
    first.set(f, first.has(f) && first.get(f) !== c.user_id ? null : c.user_id);
  }
  return (n) => {
    const u = full.get(norm(n)) || first.get(norm(String(n).split(/\s+/)[0]));
    return u ? `<@${u}> (${name(n)})` : name(n);
  };
}
// Who's "ours": in the in-game guild (per Warcraft Logs) or on the bot's roster. Everyone else is a pug. With no list
// at all (no roster, no API), everyone counts, so a hiccup never blanks a recap.
async function people(gid) {
  const who = namer(gid);
  const guild = new Set((await guildNames()).map(norm));
  const roster = gid ? db.prepare('SELECT name FROM characters WHERE guild_id=?').all(gid).map((c) => norm(c.name)) : [];
  const rosterNames = new Set(roster);
  const known = guild.size || roster.length;
  const ours = (n) => !known || guild.has(norm(n)) || rosterNames.has(norm(n)) || who(n) !== name(n);
  return { who, ours };
}

// A copy of a log's summary with only our people in the personal stats (damage, healing, parses, consumables,
// deaths, awards). Boss kills, wipes and times stay as they are: that's the group's.
function oursOnly(s, ours) {
  const players = Object.fromEntries(Object.entries(s.players).filter(([n]) => ours(n)));
  const pugs = s.attendees.filter((n) => !ours(n)).length;
  const deaths = Object.values(players).reduce((n, p) => n + (p.deaths || 0), 0);
  // what killed *us* (older summaries have no per-person list, so fall back to the whole group's)
  const haveKb = Object.values(s.players).some((p) => p.killedBy);
  const killers = {};
  if (haveKb) for (const p of Object.values(players)) for (const [k, n] of Object.entries(p.killedBy || {})) killers[k] = (killers[k] || 0) + n;
  return { ...s, players, attendees: s.attendees.filter(ours), pugs, deaths: haveKb ? deaths : s.deaths, killers: haveKb ? killers : s.killers };
}
// Enough of us to be "our" night: 5 people, or half the group if it's smaller (3 of a 5-man).
const isOurNight = (s, ours) => { const n = s.attendees.filter(ours).length; return n >= Math.min(5, Math.ceil(s.attendees.length / 2)); };

const guildOf = (ch) => ch?.guildId || ch?.guild?.id || db.prepare('SELECT guild_id FROM characters LIMIT 1').get()?.guild_id || null;
const top = (obj, n, key) => Object.entries(obj).filter(([, v]) => key(v) != null && key(v) > 0).sort((a, b) => key(b[1]) - key(a[1])).slice(0, n);
// Warcraft Logs puts every 5-man in one "Dungeons" zone (34 entries, whole runs and single bosses mixed), so dungeons
// get no "x/y", no first-kill shoutouts, and no progression line — just what was cleared.
const isDungeon = (zone) => /dungeon/i.test(zone?.name || zone || '');
// The ability that killed us most. Plain "Melee" only wins if nothing more interesting got anyone.
const topKiller = (killers) => { const all = Object.entries(killers).sort((a, b) => b[1] - a[1]); return all.find(([k]) => !/^melee$/i.test(k)) || all[0]; };
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
// ---------- buttons ----------
const link = (label, emoji, url) => new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(label).setEmoji(emoji).setURL(url);
const rows = (...groups) => groups.filter((g) => g.length).map((g) => new ActionRowBuilder().addComponents(...g.slice(0, 5)));
const postUrl = (raid) => (raid?.message_id ? `https://discord.com/channels/${raid.guild_id}/${raid.channel_id}/${raid.message_id}` : null);
const cut = (s, n = 1024) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

// ---------- zone sizes (for "7/8") ----------
async function zoneTotal(zoneId) {
  if (!zoneId) return null;
  const k = `zone:${zoneId}`;
  const have = state.get(k);
  if (have) return JSON.parse(have);
  try {
    const z = await wcl.zoneEncounters(zoneId);
    if (!z) return null;
    const v = { name: z.name, encounters: (z.encounters || []).map((e) => ({ id: e.id, name: e.name })) };
    state.set(k, JSON.stringify(v));
    return v;
  } catch { return null; }
}

// Optional bosses (config.reports.optionalBosses) are a bonus: they never count toward "7/8" or a full clear, whether
// or not Warcraft Logs lists them in the raid's zone.
const isOptional = (bossName) => (C().optionalBosses || []).some((o) => String(bossName || '').toLowerCase().includes(o.toLowerCase()));
const bossCount = (total) => (total?.encounters || []).filter((e) => !isOptional(e.name)).length;
const bonusText = (names) => (names.length ? ` + ${names.join(', ')} 😈` : '');
// One log's main-raid kills: { kills: counted ones, bonus: [names of optional bosses killed] }.
function mainKills(s) {
  const bonus = s.bosses.filter((b) => b.kill && isOptional(b.name) && (s.raidKills == null || b.zone?.id === s.zone?.id)).map((b) => b.name);
  return { kills: (s.raidKills ?? s.kills) - bonus.length, bonus };
}

// encounterID → { id, name } of its zone, cached for a day.
let encMap = null, encAt = 0;
async function encounterZones() {
  if (encMap && Date.now() - encAt < 86400_000) return encMap;
  try {
    const zones = await wcl.allZones();
    const m = new Map();
    // Raids first, so a boss listed in both a raid and "Dungeons" counts as the raid's.
    for (const z of zones.sort((a, b) => isDungeon(a) - isDungeon(b))) for (const e of z.encounters) if (!m.has(e.id)) m.set(e.id, { id: z.id, name: z.name });
    for (const z of zones) state.set(`zone:${z.id}`, JSON.stringify({ name: z.name, encounters: z.encounters }));
    encMap = m; encAt = Date.now();
  } catch (e) { console.warn('Couldn\'t load Warcraft Logs zones:', e.message); }
  return encMap;
}

// The bot's own event for a log: started within 3 hours of the first pull AND its title shares a word with the raid
// or one of the dungeons in the log ("Strat run" ↔ Stratholme, "Barrow Deeps" ↔ Barrow Deeps). Time alone isn't
// enough: a dungeon night can sit right next to a scheduled raid.
const words = (x) => String(x || '').toLowerCase().split(/[^a-z']+/).filter((w) => w.length >= 4 && !['raid', 'run', 'runs', 'night', 'deeps', 'the'].includes(w));
function matchingEvent(s) {
  const t = Math.floor(s.firstPull / 1000);
  const names = isDungeon(s.zone) ? s.bosses.map((b) => b.name) : [s.zone?.name];
  const keys = names.flatMap(words).map((w) => w.slice(0, 5));
  return db.prepare('SELECT * FROM raids WHERE start_ts BETWEEN ? AND ? AND flexible=0 AND status != \'cancelled\' ORDER BY ABS(start_ts - ?)')
    .all(t - 3 * 3600, t + 3 * 3600, t)
    .find((r) => words(r.title).some((w) => keys.includes(w.slice(0, 5)))) || null;
}

// ---------- 🧾 recap ----------
function recapMessage(s, { url, firsts = [], total = null, event = null, live = false, who = name, records = {} } = {}) {
  const dungeon = isDungeon(s.zone);
  const zone = dungeon ? 'Dungeons' : s.zone?.name || s.title || 'Raid';
  const span = Math.max(0, s.lastKill - s.firstPull);
  const { kills, bonus } = mainKills(s);
  const of = dungeon ? 0 : bossCount(total);
  const prog = `${of ? `**${kills}/${of} bosses**` : `**${kills} ${dungeon ? 'cleared' : `boss${kills === 1 ? '' : 'es'} down`}**`}${bonusText(bonus)}`;
  const e = new EmbedBuilder().setColor(firsts.length ? GOLD : BLUE)
    .setTitle(`🧾 ${zone} · ${fmtDay(s.firstPull)}${live ? ' · in progress' : ''}`)
    .setURL(url)
    .setDescription([
      `${prog} · ${s.wipes} wipe${s.wipes === 1 ? '' : 's'} · ${wcl.hm(span)} (${fmtTime(s.firstPull)}–${fmtTime(s.lastKill)})`,
      `${s.attendees.length} raider${s.attendees.length === 1 ? '' : 's'}${s.pugs ? ` (+${s.pugs} pug${s.pugs === 1 ? '' : 's'})` : ''} · ${s.deaths} death${s.deaths === 1 ? '' : 's'}`,
      event ? `📅 Bot event: **${event.title}** (#${event.id})` : null,
    ].filter(Boolean).join('\n'));

  const bossLines = s.bosses.map((b) => {
    const rec = records[b.encounterID] != null ? ` · 🔥 **record** (was ${wcl.mmss(records[b.encounterID])})` : '';
    if (b.kill) return `${firsts.includes(b.encounterID) ? '🏆' : '✅'} **${b.name}** · ${wcl.mmss(b.killMs)}${b.pulls > 1 ? ` · ${b.pulls} pulls` : ''}${firsts.includes(b.encounterID) ? ' · **FIRST KILL!**' : rec}`;
    // Whole-dungeon runs have no boss health, so 0% there means "didn't finish", not "almost had it".
    const how = b.bestPct > 0 && b.bestPct < 100 ? `best ${Math.round(b.bestPct)}%` : 'not finished';
    return `❌ ${b.name} · ${how} · ${b.pulls} pull${b.pulls === 1 ? '' : 's'}`;
  });
  // One box per zone, the night's main zone first; dungeon runs on the side go in their own box.
  const groups = new Map();
  s.bosses.forEach((b, i) => { const z = b.zone?.name || zone; (groups.get(z) || groups.set(z, []).get(z)).push(bossLines[i]); });
  const order = [...groups.keys()].sort((a, b) => (b === s.zone?.name) - (a === s.zone?.name) || isDungeon(a) - isDungeon(b));
  for (const z of order) {
    const label = isDungeon(z) ? (dungeon ? '🗝️ Runs & bosses' : '🗝️ Dungeons too') : order.filter((x) => !isDungeon(x)).length > 1 ? `🗡️ ${z}` : '🗡️ Bosses';
    e.addFields({ name: label, value: cut(groups.get(z).join('\n')) });
  }

  const dps = top(s.players, 3, (p) => p.dps).map(([n, p], i) => `${['🥇', '🥈', '🥉'][i]} ${who(n)} · ${p.dps.toLocaleString()} dps`);
  const hps = top(s.players, 3, (p) => p.hps).map(([n, p], i) => `${['🥇', '🥈', '🥉'][i]} ${who(n)} · ${p.hps.toLocaleString()} hps`);
  const on = !dungeon && s.bosses.some((b) => b.kill && isDungeon(b.zone)) ? 'raid kills' : 'kills';
  if (dps.length) e.addFields({ name: `💥 Damage (${on})`, value: dps.join('\n'), inline: true });
  if (hps.length) e.addFields({ name: `💚 Healing (${on})`, value: hps.join('\n'), inline: true });

  const parses = Object.entries(s.players).flatMap(([n, p]) => p.parses.map((x) => ({ n, ...x }))).sort((a, b) => b.pct - a.pct);
  const seen = new Set();
  const best = parses.filter((x) => (seen.has(x.n) ? false : seen.add(x.n))).slice(0, 3);
  if (best.length) e.addFields({ name: '🎯 Best parses', value: best.map((x) => `${wcl.parseEmoji(x.pct)} ${who(x.n)} · **${x.pct}** on ${x.boss}`).join('\n'), inline: true });

  // 🧪 Who showed up flasked, elixir'd and fed (buffs at the start of each counted kill). Half the pulls or more counts.
  const cons = Object.entries(s.players).filter(([, p]) => p.cons?.pulls);
  if (cons.length) {
    const ok = (p, k) => p.cons[k] * 2 >= p.cons.pulls;
    const frac = (p, k) => `${p.cons[k]}/${p.cons.pulls}`;
    const noFlask = cons.filter(([, p]) => !ok(p, 'flask'));
    const noElix = cons.filter(([, p]) => !ok(p, 'elixirs'));
    const noFood = cons.filter(([, p]) => !ok(p, 'food'));
    const lines = [`Flask **${cons.length - noFlask.length}/${cons.length}** · Elixirs **${cons.length - noElix.length}/${cons.length}** · Well Fed **${cons.length - noFood.length}/${cons.length}**`];
    if (noFlask.length) lines.push(`🚫 No flask: ${noFlask.map(([n, p]) => `${who(n)} ${frac(p, 'flask')}`).join(' · ')}`);
    if (noElix.length) lines.push(`🚫 No elixirs: ${noElix.map(([n, p]) => `${who(n)} ${frac(p, 'elixirs')}`).join(' · ')}`);
    if (noFood.length) lines.push(`🚫 Not fed: ${noFood.map(([n, p]) => `${who(n)} ${frac(p, 'food')}`).join(' · ')}`);
    if (!noFlask.length && !noElix.length && !noFood.length) lines.push('✨ Everyone flasked, elixir\'d and fed. Love to see it.');
    e.addFields({ name: '🧪 Consumables (at the pull)', value: cut(lines.join('\n')) });
  }

  if (s.deaths) {
    const floor = top(s.players, 1, (p) => p.deaths)[0];
    const killer = topKiller(s.killers);
    e.addFields({ name: '🪦 Deaths', value: [
      floor ? `Floor inspector: **${who(floor[0])}** (${floor[1].deaths})` : null,
      killer ? `Top killer: **${killer[0]}** (${killer[1]})` : null,
    ].filter(Boolean).join('\n') });
  }
  e.setFooter({ text: live ? `Still going, so the final recap posts about ${W().settleMinutes || 30} min after the log stops · ${s.code}` : `Warcraft Logs · ${s.code}` });
  // Link buttons only (Carson: no guide/consumes buttons on reports).
  const ev = postUrl(event);
  return { embeds: [e], components: rows([link('Full log', '📊', wcl.reportUrl(s.code)), link('Damage', '💥', wcl.reportUrl(s.code, '?type=damage-done')),
    link('Deaths', '🪦', wcl.reportUrl(s.code, '?type=deaths')), link('Guild page', '🏰', wcl.guildUrl()), ...(ev ? [link('Raid post', '📅', ev)] : [])]) };
}

function firstKillMessage(b, s, url) {
  const raiders = s.attendees.map(name).sort();
  return { embeds: [new EmbedBuilder().setColor(GOLD)
    .setTitle(`🏆 FIRST KILL: ${b.name}!`)
    .setURL(url)
    .setDescription([
      `**${config.guild.name}** killed **${b.name}**${s.zone?.name ? ` in ${s.zone.name}` : ''} for the first time, ${fmtDay(s.firstPull)}.`,
      `Kill time **${wcl.mmss(b.killMs)}** after ${b.pulls} pull${b.pulls === 1 ? '' : 's'} that night. GG! 🎉`,
      raiders.length ? `\n-# ${cut(raiders.join(' · '), 900)}` : null,
    ].filter(Boolean).join('\n'))],
  components: rows([link('Watch the kill', '🎬', wcl.reportUrl(s.code, `?fight=${b.killFightId}`)), link('Guild page', '🏰', wcl.guildUrl())]) };
}

// Reads a log, records kills, and (unless quiet) posts the recap and any first-kill shoutouts.
// A log that's still growing gets an "in progress" recap and stays unposted, so the final one follows once it stops.
async function processReport(client, code, { quiet = false, nowMs = Date.now(), baseline = false } = {}) {
  const zones = await encounterZones();
  // Damage/healing/parses from raid kills only, when the night had any (dungeon runs drag the averages down).
  const r = await wcl.reportDetails(code, (f) => !isDungeon(zones?.get(f.encounterID)));
  if (!r) { cache.done(code, null); return null; }
  const full = wcl.summarize(r, zones);
  const ch = quiet ? null : await channel(client);
  const { who, ours } = await people(guildOf(ch));
  // Mostly randoms (a guildie's pug run uploaded to the guild): keep it out of everything. No recap, no progression.
  if (full.pulls && !isOurNight(full, ours)) { cache.done(code, { ...full, notOurs: true }); return full; }
  const s = oursOnly(full, ours);
  // Kills from the first history read are the baseline, not "first kills" (the bot can't know what happened before
  // the guild started logging). After that, any new raid boss kill gets the 🏆 treatment. Dungeons never do.
  const counts = (b) => b.zone && !isDungeon(b.zone);
  const fresh = [];
  for (const b of s.bosses.filter((x) => x.kill)) if (cache.recordKill(b, b.zone, s.startTime + b.lastEnd, code, baseline) && !baseline && counts(b)) fresh.push(b.encounterID);
  // 🏆 on the recap for every real first kill in this log (including ones already shouted out on an earlier pass)
  const firsts = s.bosses.filter((b) => { const k = b.kill && cache.kill(b.encounterID); return k && counts(b) && k.report_code === code && !k.baseline; }).map((b) => b.encounterID);
  // 🔥 kill-time records this log set (beat a time from an earlier log)
  const records = {};
  for (const b of s.bosses.filter((x) => x.kill)) { const k = cache.kill(b.encounterID); if (k?.best_code === code && k.prev_best_ms != null && k.best_ms === b.killMs) records[b.encounterID] = k.prev_best_ms; }
  if (!s.pulls) { cache.done(code, full); return s; } // trash-only log: keep it, no post
  const live = nowMs - s.endTime < (W().settleMinutes || 30) * 60_000;
  if (!quiet) {
    if (ch) {
      const url = wcl.reportUrl(code);
      await ch.send(recapMessage(s, { url, firsts, records, total: await zoneTotal(s.zone?.id), event: matchingEvent(s), live, who }));
      for (const id of fresh) await ch.send(firstKillMessage(s.bosses.find((b) => b.encounterID === id), s, url));
    }
  }
  cache.done(code, full, live && !quiet ? 0 : 1); // stored whole; filtered again when shown (the roster can change)
  return s;
}

// Every few minutes: find new logs, and post the ones that have stopped growing.
async function poll(client, nowMs = Date.now()) {
  if (!wcl.hasKey() || !W().guildId) return;
  const last = Number(state.get('wcl_last_poll') || 0);
  if (nowMs - last < (W().pollMinutes || 10) * 60_000) return;
  state.set('wcl_last_poll', nowMs);

  if (!state.get('wcl_seeded')) return seed(client, nowMs);
  for (const r of await wcl.guildReports(nowMs - 3 * 86400_000)) cache.saw(r, nowMs);
  const settle = (W().settleMinutes || 30) * 60_000;
  for (const r of cache.unposted()) {
    if (nowMs - r.seen_at < settle || nowMs - r.end_ms < settle) continue;
    try { await processReport(client, r.code, { nowMs }); } catch (e) { console.warn(`Recap for ${r.code} failed:`, e.message); }
  }
}

// First run: learn the guild's history quietly (so the progression count and first kills are right), and recap only
// what ended recently.
async function seed(client, nowMs) {
  const list = (await wcl.guildReports(nowMs - SEED_DAYS * 86400_000, 100)).sort((a, b) => a.startTime - b.startTime);
  for (const r of list) cache.saw(r, nowMs - 24 * 3600_000); // pretend we saw them a day ago so recent ones count as settled
  for (const r of list) {
    const recent = nowMs - r.endTime < RECENT_H * 3600_000;
    try { await processReport(client, r.code, { quiet: !recent, nowMs, baseline: true }); } catch (e) { console.warn(`Reading ${r.code} failed:`, e.message); }
  }
  state.set('wcl_seeded', nowMs);
  console.log(`Warcraft Logs: read ${list.length} past log(s), ${cache.kills().length} boss(es) killed so far.`);
}

// ---------- 📈 weekly ----------
async function weeklyMessage(client, endMs = Date.now()) {
  const { who, ours } = await people(guildOf(await channel(client)));
  const startMs = endMs - 7 * 86400_000;
  const prevStart = startMs - 7 * 86400_000;
  const mine = (list) => list.map((r) => r.summary).filter((s) => !s.notOurs).map((s) => oursOnly(s, ours)); // our nights, our people
  const logs = mine(cache.between(startMs, endMs));
  const prev = mine(cache.between(prevStart, startMs));
  const e = new EmbedBuilder().setColor(GREEN)
    .setTitle(`📈 Weekly report · ${fmtDay(startMs)} – ${fmtDay(endMs - 1)}`);
  const desc = [];

  // Progression (all-time kills by zone)
  const kills = cache.kills();
  const zones = new Map();
  for (const k of kills) { const z = zones.get(k.zone_id) || { name: k.zone_name, ids: new Set(), fresh: [], bonus: [] }; if (isOptional(k.name)) z.bonus.push(k.name); else z.ids.add(k.encounter_id); if (k.first_ms >= startMs && !k.baseline) z.fresh.push(k.name); zones.set(k.zone_id, z); }
  const progLines = [];
  for (const [id, z] of zones) {
    if (isDungeon(z.name)) continue; // dungeons get their own line below
    const total = await zoneTotal(id);
    const n = bossCount(total);
    progLines.push(`**${z.name || 'Unknown'}** ${n ? `${z.ids.size}/${n}` : `${z.ids.size} killed`}${bonusText(z.bonus)}${z.fresh.length ? ` · 🆕 ${z.fresh.join(', ')}` : ''}${n && z.ids.size >= n ? ' ✅' : ''}`);
  }
  if (progLines.length) e.addFields({ name: '🏰 Progression', value: cut(progLines.join('\n')) });

  if (logs.length) {
    const sum = (f) => logs.reduce((n, s) => n + f(s), 0);
    const time = sum((s) => Math.max(0, s.lastKill - s.firstPull));
    const dungRuns = sum((s) => s.bosses.filter((b) => b.kill && isDungeon(b.zone ?? s.zone)).length);
    const raidKills = sum((s) => s.kills) - dungRuns;
    desc.push([`**${logs.length}** logged session${logs.length === 1 ? '' : 's'}`, `**${raidKills}** raid boss kill${raidKills === 1 ? '' : 's'}`,
      dungRuns ? `**${dungRuns}** dungeon clear${dungRuns === 1 ? '' : 's'}` : null, plural(sum((s) => s.wipes), 'wipe'), `${wcl.hm(time)} raiding`, plural(sum((s) => s.deaths), 'death')].filter(Boolean).join(' · '));

    // Fastest full clear per zone this week (every boss killed in one log)
    const clears = [];
    for (const s of logs) {
      if (isDungeon(s.zone)) continue;
      const total = await zoneTotal(s.zone?.id);
      if (bossCount(total) && mainKills(s).kills >= bossCount(total)) clears.push({ zone: s.zone.name, ms: s.lastKill - s.firstPull });
    }
    const bestClear = {};
    for (const c of clears) if (!bestClear[c.zone] || c.ms < bestClear[c.zone]) bestClear[c.zone] = c.ms;
    const clearLines = Object.entries(bestClear).map(([z, ms]) => `⏱️ ${z} full clear: **${wcl.hm(ms)}**`);
    if (clearLines.length) desc.push(clearLines.join('\n'));
    const codes = new Set(logs.map((s) => s.code));
    const recs = cache.kills().filter((k) => codes.has(k.best_code) && k.prev_best_ms != null);
    if (recs.length) desc.push(`🔥 New records: ${recs.map((k) => `**${k.name}** ${wcl.mmss(k.best_ms)} (was ${wcl.mmss(k.prev_best_ms)})`).join(' · ')}`);
    const dung = [...new Set(logs.flatMap((s) => s.bosses.filter((b) => b.kill && isDungeon(b.zone ?? s.zone)).map((b) => b.name)))];
    if (dung.length) desc.push(`🗝️ Dungeons cleared: ${dung.join(' · ')}`);

    // Awards
    const players = {};
    for (const s of logs) for (const [n, p] of Object.entries(s.players)) {
      const a = (players[n] ||= { parses: [], dps: 0, hps: 0, deaths: 0, nights: 0 });
      a.parses.push(...p.parses); a.dps = Math.max(a.dps, p.dps || 0); a.hps = Math.max(a.hps, p.hps || 0); a.deaths += p.deaths;
      if (p.cons) { a.cp = (a.cp || 0) + p.cons.pulls; a.cf = (a.cf || 0) + p.cons.flask; }
      if (s.attendees.includes(n)) a.nights++;
    }
    const awards = [];
    const allParses = Object.entries(players).flatMap(([n, p]) => p.parses.map((x) => ({ n, ...x }))).sort((a, b) => b.pct - a.pct);
    if (allParses[0]) awards.push(`🎯 **Parse of the Week:** ${who(allParses[0].n)} · ${wcl.parseEmoji(allParses[0].pct)} **${allParses[0].pct}** on ${allParses[0].boss}`);
    const dk = top(players, 1, (p) => p.dps)[0];
    if (dk) awards.push(`💥 **Damage King:** ${who(dk[0])} · ${dk[1].dps.toLocaleString()} dps`);
    const hk = top(players, 1, (p) => p.hps)[0];
    if (hk) awards.push(`💚 **Top Healer:** ${who(hk[0])} · ${hk[1].hps.toLocaleString()} hps`);
    const fl = top(players, 1, (p) => p.deaths)[0];
    if (fl) awards.push(`🪦 **Floor Inspector:** ${who(fl[0])} · ${fl[1].deaths} death${fl[1].deaths === 1 ? '' : 's'}`);
    const killers = {};
    for (const s of logs) for (const [k, n] of Object.entries(s.killers)) killers[k] = (killers[k] || 0) + n;
    const kk = topKiller(killers);
    if (kk) awards.push(`☠️ **Public Enemy #1:** ${kk[0]} · killed us ${kk[1]} time${kk[1] === 1 ? '' : 's'}`);
    // Most improved: average parse this week vs last week (2+ parses both weeks)
    const avg = (xs) => xs.reduce((n, x) => n + x.pct, 0) / xs.length;
    const before = {};
    for (const s of prev) for (const [n, p] of Object.entries(s.players)) (before[n] ||= []).push(...p.parses);
    const improved = Object.entries(players).filter(([n, p]) => p.parses.length >= 2 && (before[n] || []).length >= 2)
      .map(([n, p]) => ({ n, up: Math.round(avg(p.parses) - avg(before[n])) })).sort((a, b) => b.up - a.up)[0];
    if (improved && improved.up > 0) awards.push(`📈 **Most Improved:** ${who(improved.n)} · +${improved.up} avg parse vs last week`);
    const iron = top(players, 1, (p) => p.nights)[0];
    if (iron && logs.length > 1) awards.push(`🛡️ **Iron Raider:** ${who(iron[0])} · in ${iron[1].nights}/${logs.length} logs`);
    // 🧪 flask awards: always flasked, and the person who skipped it most
    const fl2 = Object.entries(players).filter(([, p]) => p.cp);
    const always = fl2.filter(([, p]) => p.cf === p.cp).map(([n]) => who(n));
    if (always.length) awards.push(`🧪 **Always Flasked:** ${always.join(' · ')}`);
    const worst = fl2.filter(([, p]) => p.cf < p.cp).sort((a, b) => (a[1].cf / a[1].cp) - (b[1].cf / b[1].cp))[0];
    if (worst) awards.push(`🙈 **Flask? What Flask?** ${who(worst[0])} · flasked ${worst[1].cf}/${worst[1].cp} pulls`);
    if (awards.length) e.addFields({ name: '🏅 Awards', value: cut(awards.join('\n')) });
  } else if (wcl.hasKey()) desc.push('No logged raids this week. Go kill something! 🗡️');
  else desc.push('-# Warcraft Logs isn\'t hooked up yet, so this is just the bot\'s side.');

  // The bot's own side: events run, sign-ups, crafting
  const from = Math.floor(startMs / 1000), to = Math.floor(endMs / 1000);
  const ran = db.prepare('SELECT * FROM raids WHERE start_ts>=? AND start_ts<? AND status=\'done\' AND flexible=0 ORDER BY start_ts').all(from, to);
  const botLines = [];
  if (ran.length) {
    botLines.push(ran.map((r) => `• ${r.title} (${fmtDay(r.start_ts * 1000)}) · ${signups.forRaid(r.id).filter((x) => x.status !== 'absent').length} signed`).join('\n'));
    const counts = {};
    for (const r of ran) for (const x of signups.forRaid(r.id)) if (x.status !== 'absent') counts[x.user_id] = (counts[x.user_id] || 0) + 1;
    const regulars = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3).filter(([, n]) => n > 1);
    if (regulars.length) botLines.push(`🙌 Showed up most: ${regulars.map(([u, n]) => `<@${u}> (${n})`).join(' · ')}`);
  }
  try {
    const orders = db.prepare('SELECT crafter_id FROM commissions WHERE status=\'delivered\' AND updated_ts>=? AND updated_ts<?').all(from, to);
    if (orders.length) {
      const by = {};
      for (const o of orders) if (o.crafter_id) by[o.crafter_id] = (by[o.crafter_id] || 0) + 1;
      const best = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
      botLines.push(`🛠️ ${orders.length} craft order${orders.length === 1 ? '' : 's'} delivered${best ? ` · top crafter <@${best[0]}> (${best[1]})` : ''}`);
    }
  } catch { /* no orders table */ }
  if (botLines.length) e.addFields({ name: '📅 This week on the bot', value: cut(botLines.join('\n')) });

  const soon = raids.live().filter((r) => !r.flexible && r.start_ts >= to && r.start_ts < to + 7 * 86400);
  if (soon.length) {
    e.addFields({ name: '🔜 Coming up', value: cut(soon.map((r) => `• **${r.title}** · <t:${r.start_ts}:F> · ${signups.forRaid(r.id).filter((x) => x.status !== 'absent').length} signed up`).join('\n')) });
  }
  e.setDescription(desc.join('\n\n') || '\u200b');
  const latest = logs.at(-1);
  const btns = wcl.hasKey() || kills.length ? [link('Guild page', '🏰', wcl.guildUrl())] : [];
  if (latest) btns.push(link('Latest log', '📊', wcl.reportUrl(latest.code)));
  return { embeds: [e], components: rows(btns) };
}

// Posts the weekly report once, at the configured weekday/hour.
async function weeklyTick(client, nowMs = Date.now()) {
  const w = C().weekly || { weekday: 2, hour: 11 };
  const t = DateTime.fromMillis(nowMs, { zone: config.timezone });
  if (t.weekday !== w.weekday || t.hour < w.hour) return false;
  const key = t.toISODate();
  if (state.get('weekly_last') === key) return false;
  state.set('weekly_last', key);
  const ch = await channel(client);
  if (!ch) return false;
  await ch.send(await weeklyMessage(client, t.set({ hour: w.hour, minute: 0, second: 0, millisecond: 0 }).toMillis()));
  return true;
}

async function tick(client) {
  try { await poll(client); } catch (e) { console.warn('Warcraft Logs poll failed:', e.message); }
  try { await weeklyTick(client); } catch (e) { console.warn('Weekly report failed:', e.message); }
}

module.exports = { people, oursOnly, isOurNight, guildNames, _namer: namer, _topKiller: topKiller, isDungeon, encounterZones, _resetZones: () => { encMap = null; }, tick, poll, seed, processReport, recapMessage, firstKillMessage, weeklyMessage, weeklyTick, zoneTotal, matchingEvent, channel };
