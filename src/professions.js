// Professions: read what people post in the #professions channel and attach it to their characters.
//
// How a post is read:
//   "mining herbalism", "skinning/leather", "herbalism and alchemy"  → those professions, on the poster's main
//   "Bianca Davri: smith and mineing"                                  → on the character called Bianca Davri
//   "gonna go engineer instead of alchemy"                             → swaps alchemy for engineering
//   Questions ("should I do engineer?", "we need an engineer?") and posts with no profession in them are ignored.
// Someone without a character yet is remembered, and their professions are attached when they add one.
const config = require('./config');
const { db, chars, settings } = require('./db');

// Ways people actually spell things → the proper name. Checked against each word, in order.
const SPELLINGS = [
  [/^alch/, 'Alchemy'],
  [/^(black)?smith|^bs$/, 'Blacksmithing'],
  [/^ench/, 'Enchanting'],
  [/^engi/, 'Engineering'],
  [/^herb/, 'Herbalism'],
  [/^leather|^lw$/, 'Leatherworking'],
  [/^(mining|mineing|minning|miner)$/, 'Mining'],
  [/^skin/, 'Skinning'],
  [/^(tail|talor|taylor|tayl)/, 'Tailoring'],
  [/^cook/, 'Cooking'],
  [/^fish/, 'Fishing'],
];
const ALL = Object.keys(config.professions);
const MAX = 4;

function find(text) {
  const out = [];
  const words = String(text).toLowerCase().split(/[^a-z]+/).filter(Boolean);
  for (let n = 0; n < words.length; n++) {
    if (words[n] === 'first' && words[n + 1] === 'aid') { out.push('First Aid'); continue; }
    const hit = SPELLINGS.find(([re]) => re.test(words[n]));
    if (hit && !out.includes(hit[1])) out.push(hit[1]);
  }
  return out;
}

const isQuestion = (text) => /\?/.test(text) || /\b(should i|should we|we need|anyone|does anyone|who has|lf|looking for)\b/i.test(text);

/**
 * Reads one post. `current` is what that person already has (so "instead of" can swap).
 * Returns { mine: [..] | null, named: [{ name, professions }] }.
 */
function readPost(text, current = []) {
  const result = { mine: null, named: [] };
  if (!text || isQuestion(text)) return result;
  for (const line of String(text).split('\n')) {
    const m = line.match(/^\s*([A-Za-z][A-Za-z' -]{1,30}?)\s*[:\-–]\s*(.+)$/);
    const named = m && find(m[2]).length && !find(m[1]).length ? m : null;
    if (named) { result.named.push({ name: named[1].trim(), professions: find(named[2]).slice(0, MAX) }); continue; }
    const swap = line.match(/^(.*)\binstead of\b(.*)$/i);
    if (swap) {
      const drop = find(swap[2]);
      const add = find(swap[1]);
      if (add.length || drop.length) result.mine = [...(result.mine || current).filter((p) => !drop.includes(p)), ...add].filter((p, k, a) => a.indexOf(p) === k).slice(0, MAX);
      continue;
    }
    const found = find(line);
    if (found.length) result.mine = [...(result.mine && result.mine !== current ? result.mine : []), ...found].filter((p, k, a) => a.indexOf(p) === k).slice(0, MAX);
  }
  return result;
}

const key = (name) => String(name || '').toLowerCase().replace(/[^a-z]/g, '');
const firstKey = (name) => key(String(name || '').trim().split(/\s+/)[0]);
// Same character? Full name match, or first-name match ("Azorius Skylance" ↔ "Azorius").
const sameChar = (charName, claimName) => key(charName) === key(claimName) || (firstKey(charName) && firstKey(charName) === firstKey(claimName));
const list = (s) => (s ? s.split(',').filter(Boolean) : []);
// Whoever wants to know when professions change (the board in #professions) registers here.
const listeners = [];
const onChange = (fn) => { listeners.push(fn); };
const touch = (g) => { if (g) listeners.forEach((fn) => fn(g)); };

// Saves a character's professions (an empty list = "none yet"), and drops skill levels for ones they no longer have.
const setOn = (charId, profs) => {
  const c = chars.get(charId);
  const skills = (c?.prof_skill || '').split(',').filter((x) => profs.includes(x.split(':')[0])).join(',');
  const gearOk = new Set(profs.flatMap((p) => (config.skillGear?.[p] || []).map((x) => x.id)));
  const gear = (c?.prof_gear || '').split(',').filter((id) => gearOk.has(id)).join(',');
  db.prepare('UPDATE characters SET professions=?, prof_skill=?, prof_gear=?, prof_set=1 WHERE id=?').run(profs.join(','), skills, gear, charId);
  touch(chars.get(charId)?.guild_id);
};

// Remembered professions for people who haven't got a matching character yet.
const claims = {
  put: (g, u, name, profs) => db.prepare(`INSERT INTO profession_claims (guild_id,user_id,name_key,char_name,professions) VALUES (?,?,?,?,?)
                                           ON CONFLICT(guild_id,user_id,name_key) DO UPDATE SET char_name=excluded.char_name, professions=excluded.professions`)
    .run(g, u, key(name), name || null, profs.join(',')) && touch(g),
  forUser: (g, u) => db.prepare('SELECT * FROM profession_claims WHERE guild_id=? AND user_id=?').all(g, u),
  all: (g) => db.prepare('SELECT * FROM profession_claims WHERE guild_id=?').all(g),
  drop: (g, u, nameKey) => db.prepare('DELETE FROM profession_claims WHERE guild_id=? AND user_id=? AND name_key=?').run(g, u, nameKey) && touch(g),
};

// Puts a person's remembered professions onto their characters where possible. Returns the characters updated.
function applyClaims(g, u) {
  const updated = [];
  const mine = chars.list(g, u);
  for (const c of claims.forUser(g, u)) {
    const target = c.name_key ? (mine.find((ch) => key(ch.name) === c.name_key) || mine.find((ch) => sameChar(ch.name, c.char_name))) : chars.main(g, u);
    if (!target) continue;
    setOn(target.id, list(c.professions));
    claims.drop(g, u, c.name_key);
    updated.push(target.name);
  }
  return updated;
}

// Applies one person's reading of one post: onto the character if it exists, otherwise remembered for later.
function record(g, u, reading) {
  const out = { applied: [], waiting: [] };
  if (reading.mine) {
    const main = chars.main(g, u);
    if (main) { setOn(main.id, reading.mine); out.applied.push(`${main.name}: ${reading.mine.join(', ')}`); }
    else { claims.put(g, u, '', reading.mine); out.waiting.push(reading.mine.join(', ')); }
  }
  for (const n of reading.named) {
    const c = chars.list(g, u).find((ch) => key(ch.name) === key(n.name)) || chars.list(g, u).find((ch) => sameChar(ch.name, n.name));
    if (c) { setOn(c.id, n.professions); out.applied.push(`${c.name}: ${n.professions.join(', ')}`); }
    else { claims.put(g, u, n.name, n.professions); out.waiting.push(`${n.name}: ${n.professions.join(', ')}`); }
  }
  return out;
}

// What a person currently has on file, for "instead of" swaps.
function currentFor(g, u) {
  const main = chars.main(g, u);
  if (main) return list(main.professions);
  return list(claims.forUser(g, u).find((c) => !c.name_key)?.professions);
}

/**
 * Reads the whole channel, oldest post first, so later posts win.
 * fetchPage(before) must return up to 100 messages newest-first (Discord's order).
 */
async function scan(g, fetchPage) {
  const all = [];
  let before;
  for (let page = 0; page < 20; page++) {
    const batch = await fetchPage(before);
    if (!batch.length) break;
    all.push(...batch);
    before = batch[batch.length - 1].id;
    if (batch.length < 100) break;
  }
  all.reverse();
  // Work out each person's final answer first, then save it once.
  const people = new Map();
  for (const m of all) {
    if (m.author?.bot) continue;
    const p = people.get(m.author.id) || { mine: null, named: new Map(), name: m.author.username };
    const r = readPost(m.content, p.mine || currentFor(g, m.author.id));
    if (r.mine) p.mine = r.mine;
    for (const n of r.named) p.named.set(key(n.name), n);
    people.set(m.author.id, p);
  }
  const report = { applied: [], waiting: [], skipped: [] };
  for (const [u, p] of people) {
    if (!p.mine && !p.named.size) { report.skipped.push(p.name); continue; }
    const out = record(g, u, { mine: p.mine, named: [...p.named.values()] });
    out.applied.forEach((t) => report.applied.push(`<@${u}> → ${t}`));
    out.waiting.forEach((t) => report.waiting.push(`<@${u}> → ${t}`));
  }
  return { ...report, posts: all.length };
}

// A single new or edited post in the professions channel.
function onPost(message) {
  const g = message.guildId;
  if (!g || message.author?.bot || settings.get(g).professions_channel_id !== message.channelId) return null;
  const r = readPost(message.content, currentFor(g, message.author.id));
  if (!r.mine && !r.named.length) return null;
  return record(g, message.author.id, r);
}

// Everyone's professions for the guild: [{ profession, people: [{ user_id, name|null }] }]
function overview(g) {
  const by = new Map(ALL.map((p) => [p, []]));
  for (const c of chars.all(g)) for (const p of list(c.professions)) by.get(p)?.push({ user_id: c.user_id, name: c.name, is_main: c.is_main });
  for (const c of claims.all(g)) for (const p of list(c.professions)) by.get(p)?.push({ user_id: c.user_id, name: c.char_name || null, waiting: true });
  return [...by.entries()].map(([profession, people]) => ({ profession, people }));
}

module.exports = { onChange, touch, readPost, find, scan, onPost, applyClaims, record, overview, list, setOn, claims, ALL };
