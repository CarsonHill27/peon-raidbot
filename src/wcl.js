// Warcraft Logs (Forever) API client: OAuth client-credentials token + GraphQL queries, plus the pure functions that
// turn a report into the numbers the recaps and weekly report use. No Discord code in here.
//
// Key: WCL_CLIENT_ID and WCL_CLIENT_SECRET in .env (a "V2 client" made on the Warcraft Logs Forever site).
// Only public reports are visible to this kind of key, so the guild's logs need to stay public.
const config = require('./config');

const cfg = () => config.reports?.warcraftLogs || {};
const hasKey = () => Boolean(process.env.WCL_CLIENT_ID && process.env.WCL_CLIENT_SECRET);
// Forever's data lives on its own subdomain, but the login token has to come from the main site (a token from the
// Forever site gets a 404 from the Forever API — found by testing, Dec 20 2026). Same API shape as every Warcraft Logs site.
const site = () => cfg().site || 'forever.warcraftlogs.com';
const tokenHosts = () => [cfg().tokenSite || 'www.warcraftlogs.com', site()];

let token = null; // { value, host, expires }
let fetchImpl = (...a) => fetch(...a); // swapped out in tests

async function getToken() {
  if (token && token.expires > Date.now() + 60_000) return token;
  if (!hasKey()) throw new Error('No Warcraft Logs key (WCL_CLIENT_ID / WCL_CLIENT_SECRET)');
  const basic = Buffer.from(`${process.env.WCL_CLIENT_ID}:${process.env.WCL_CLIENT_SECRET}`).toString('base64');
  let last;
  for (const host of tokenHosts()) {
    try {
      const res = await fetchImpl(`https://${host}/oauth/token`, {
        method: 'POST',
        headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'grant_type=client_credentials',
      });
      if (!res.ok) { last = new Error(`token ${host}: HTTP ${res.status}`); continue; }
      const j = await res.json();
      token = { value: j.access_token, host, expires: Date.now() + (j.expires_in || 3600) * 1000 };
      return token;
    } catch (e) { last = e; }
  }
  throw last || new Error('Couldn\'t get a Warcraft Logs token');
}

async function query(q, variables = {}) {
  const t = await getToken();
  const res = await fetchImpl(`https://${site()}/api/v2/client`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${t.value}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: q, variables }),
  });
  if (res.status === 401) token = null;
  if (!res.ok) throw new Error(`Warcraft Logs API: HTTP ${res.status}`);
  const j = await res.json();
  if (j.errors?.length) throw new Error(`Warcraft Logs API: ${j.errors.map((e) => e.message).join('; ')}`);
  return j.data;
}

const reportUrl = (code, view = '') => `https://${site()}/reports/${code}${view}`;
const guildUrl = () => `https://${site()}/guild/id/${cfg().guildId}`;

// ---------- queries ----------
async function guildReports(sinceMs, limit = 25) {
  const d = await query(`query($g:Int!,$s:Float,$l:Int){ reportData { reports(guildID:$g, startTime:$s, limit:$l) {
    data { code title startTime endTime zone { id name } } } } }`, { g: cfg().guildId, s: sinceMs, l: limit });
  return d?.reportData?.reports?.data || [];
}

async function guildInfo() {
  const d = await query('query($g:Int!){ guildData { guild(id:$g) { id name server { name } faction { name } } } rateLimitData { limitPerHour pointsSpentThisHour } }', { g: cfg().guildId });
  return { guild: d?.guildData?.guild, rate: d?.rateLimitData };
}

// Every zone and its encounters, for working out which raid a boss belongs to. A log is tagged with one zone (taken
// from its first fight), so a night that starts in LBRS and then does Barrow Deeps would otherwise read as "Dungeons".
async function allZones() {
  const d = await query('{ worldData { zones { id name encounters { id name } } } }');
  return (d?.worldData?.zones || []).map((z) => ({ id: z.id, name: z.name, encounters: (z.encounters || []).map((e) => ({ id: e.id, name: e.name })) }));
}

// The in-game guild roster as Warcraft Logs knows it (synced from the game). Names only.
async function guildMembers() {
  const names = [];
  for (let page = 1; page <= 10; page++) {
    const d = await query('query($g:Int!,$p:Int){ guildData { guild(id:$g) { members(limit: 100, page: $p) { has_more_pages data { name } } } } }', { g: cfg().guildId, p: page });
    const m = d?.guildData?.guild?.members;
    names.push(...(m?.data || []).map((x) => x.name));
    if (!m?.has_more_pages) break;
  }
  return names;
}

async function zoneEncounters(zoneId) {
  const d = await query('query($z:Int!){ worldData { zone(id:$z) { id name encounters { id name } } } }', { z: zoneId });
  return d?.worldData?.zone || null;
}

// Everything a recap needs, in two calls: the fight list, then tables for those fights.
// statsFor(fight) picks which kills count for damage/healing/parses (the raid's, not a 20-minute dungeon run's).
async function reportDetails(code, statsFor = null) {
  const a = await query(`query($c:String!){ reportData { report(code:$c) { code title startTime endTime zone { id name }
    fights(killType: Encounters) { id encounterID name kill startTime endTime fightPercentage bossPercentage size difficulty friendlyPlayers }
    masterData { actors(type: "Player") { id name subType } } } } }`, { c: code });
  const report = a?.reportData?.report;
  if (!report) return null;
  const all = (report.fights || []).map((f) => f.id);
  const killFights = (report.fights || []).filter((f) => f.kill);
  const picked = statsFor ? killFights.filter(statsFor) : killFights;
  const kills = (picked.length ? picked : killFights).map((f) => f.id);
  let extra = {};
  if (all.length) {
    const b = await query(`query($c:String!,$all:[Int],$k:[Int]){ reportData { report(code:$c) {
      deaths: table(dataType: Deaths, fightIDs: $all)
      ${kills.length ? `damage: table(dataType: DamageDone, fightIDs: $k)
      healing: table(dataType: Healing, fightIDs: $k)
      rankings(fightIDs: $k)
      combatants: events(dataType: CombatantInfo, fightIDs: $k, limit: 5000) { data }` : ''} } } }`, { c: code, all, k: kills });
    extra = b?.reportData?.report || {};
  }
  return { ...report, ...extra };
}

// ---------- crunching (pure) ----------
const unwrap = (t) => { const x = typeof t === 'string' ? JSON.parse(t) : t; return x?.data ?? x ?? {}; };
const list = (t) => { const x = unwrap(t); return Array.isArray(x) ? x : []; }; // missing table → empty list
const SKIP = new Set(['Pet', 'NPC', 'Boss']);

// One report → a compact summary that gets stored, so the weekly report needs no extra API calls.
const isDungeonName = (n) => /dungeon/i.test(n || '');

// Buff names as Warcraft Logs Forever shows them at the start of a pull (checked against a real log, Dec 20 2026).
const FLASK = /flask|^distilled wisdom$|^supreme power$|^chromatic resistance$|^petrification$/i;
const ELIXIR = /elixir|^greater (arcane|agility|strength|intellect|defense|armor|firepower)$|^(shadow|fire|frost|holy|arcane|nature) power$|^mana regeneration$|^spirit of zanza$|^juju (power|might)$|^winterfall firewater$|^giants$|^agility$|^strength$|^greater stoneshield$/i;
const FOOD = /^well fed$|^mana regeneration \(food\)$|^increased stamina$|^increased intellect$/i;
// Which consumables one player had up at the start of one pull.
function consumablesOf(auras) {
  const names = (auras || []).map((a) => a.name || '').filter(Boolean);
  return { flask: names.some((n) => FLASK.test(n)), elixirs: names.filter((n) => !FLASK.test(n) && ELIXIR.test(n)).length, food: names.some((n) => FOOD.test(n)) };
}
// encZone: Map(encounterID → { id, name }) from allZones(); without it every boss gets the log's own zone.
function summarize(r, encZone = null) {
  const fights = r.fights || [];
  const zoneOf = (enc) => encZone?.get(enc) || (r.zone ? { id: r.zone.id, name: r.zone.name } : null);
  const byBoss = new Map();
  for (const f of fights) {
    const b = byBoss.get(f.encounterID) || { encounterID: f.encounterID, name: f.name, zone: zoneOf(f.encounterID), pulls: 0, kill: false, killMs: null, bestPct: 100, killFightId: null, firstPull: f.startTime, lastEnd: f.endTime };
    b.pulls++;
    b.lastEnd = Math.max(b.lastEnd, f.endTime);
    if (f.kill) { b.kill = true; const ms = f.endTime - f.startTime; if (b.killMs == null || ms < b.killMs) { b.killMs = ms; b.killFightId = f.id; } b.bestPct = 0; }
    else b.bestPct = Math.min(b.bestPct, f.bossPercentage ?? f.fightPercentage ?? 100);
    byBoss.set(f.encounterID, b);
  }
  const bosses = [...byBoss.values()].sort((a, b) => a.firstPull - b.firstPull);
  const players = {};
  const P = (name) => (players[name] ||= { dps: null, hps: null, parses: [], deaths: 0, cls: null });
  // Only people who were in the group for a boss pull. The log's actor list also has everyone you walked past in town.
  const inGroup = new Set(fights.flatMap((f) => f.friendlyPlayers || []));
  for (const a of r.masterData?.actors || []) if (inGroup.has(a.id)) P(a.name).cls = a.subType;

  // Deaths (every boss pull), and what killed people.
  const killers = {};
  let deaths = 0;
  for (const d of unwrap(r.deaths).entries || []) {
    if (SKIP.has(d.type)) continue;
    deaths++;
    P(d.name).deaths++;
    const by = d.killingBlow?.name || d.ability?.name;
    if (by) { killers[by] = (killers[by] || 0) + 1; const kb = (P(d.name).killedBy ||= {}); kb[by] = (kb[by] || 0) + 1; }
  }
  // Damage and healing on boss kills.
  const dmg = unwrap(r.damage), heal = unwrap(r.healing);
  const secs = (t) => Math.max(1, (t.totalTime || 0) / 1000);
  for (const e of dmg.entries || []) if (!SKIP.has(e.type) && e.total) P(e.name).dps = Math.round(e.total / secs(dmg));
  for (const e of heal.entries || []) if (!SKIP.has(e.type) && e.total) P(e.name).hps = Math.round(e.total / secs(heal));
  // Parses (rank %) per boss kill.
  for (const fight of list(r.rankings)) {
    const boss = fight.encounter?.name;
    for (const [role, group] of Object.entries(fight.roles || {})) {
      for (const c of group.characters || []) {
        if (c.rankPercent == null) continue;
        P(c.name).parses.push({ boss, pct: Math.round(c.rankPercent), spec: c.spec, role, amount: Math.round(c.amount || 0) });
        if (!P(c.name).cls && c.class) P(c.name).cls = c.class;
      }
    }
  }
  // Consumables at the start of each counted kill (the ones the damage/healing tables used).
  const actorName = new Map((r.masterData?.actors || []).map((a) => [a.id, a.name]));
  for (const ev of list(r.combatants)) {
    const n = actorName.get(ev.sourceID);
    if (!n || !players[n]) continue;
    const c = consumablesOf(ev.auras);
    const x = (players[n].cons ||= { pulls: 0, flask: 0, elixirs: 0, food: 0 });
    x.pulls++; if (c.flask) x.flask++; if (c.elixirs) x.elixirs++; if (c.food) x.food++;
  }
  const pulls = fights.length;
  const kills = bosses.filter((b) => b.kill).length;
  const attendees = Object.keys(players);
  // The night's main zone: the raid with the most boss pulls (dungeons only win if there's no raid at all).
  const pullsBy = new Map();
  for (const b of bosses) if (b.zone) { const k = b.zone.id; const x = pullsBy.get(k) || { zone: b.zone, pulls: 0 }; x.pulls += b.pulls; pullsBy.set(k, x); }
  const ranked = [...pullsBy.values()].sort((a, b) => (isDungeonName(a.zone.name) - isDungeonName(b.zone.name)) || b.pulls - a.pulls);
  const main = ranked[0]?.zone || (r.zone ? { id: r.zone.id, name: r.zone.name } : null);
  return {
    code: r.code, title: r.title, zone: main,
    raidKills: bosses.filter((b) => b.kill && b.zone && b.zone.id === main?.id).length,
    startTime: r.startTime, endTime: r.endTime,
    firstPull: fights.length ? Math.min(...fights.map((f) => f.startTime)) + r.startTime : r.startTime,
    lastKill: fights.length ? Math.max(...fights.map((f) => f.endTime)) + r.startTime : r.endTime,
    bosses, kills, wipes: pulls - fights.filter((f) => f.kill).length, pulls, deaths, killers, players, attendees,
  };
}

const parseEmoji = (p) => (p >= 99 ? '🌸' : p >= 95 ? '🟠' : p >= 75 ? '🟣' : p >= 50 ? '🔵' : p >= 25 ? '🟢' : '⚪');
const mmss = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const hm = (ms) => { const m = Math.round(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };

module.exports = {
  guildMembers, guildUrl, consumablesOf, hasKey, query, getToken, guildReports, guildInfo, zoneEncounters, allZones, isDungeonName, reportDetails, summarize, reportUrl,
  parseEmoji, mmss, hm,
  _setFetch: (f) => { fetchImpl = f; token = null; },
};
