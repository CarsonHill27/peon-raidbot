// All saved data lives in one SQLite file: data/raidbot.db. Back that file up and you've backed up everything.
// Uses the SQLite that ships inside Node itself, so there is nothing extra to compile or install.
const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

const file = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'raidbot.db');
if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });

const raw = new DatabaseSync(file);
let inTransaction = false;
const db = {
  exec: (sql) => raw.exec(sql),
  prepare: (sql) => {
    const st = raw.prepare(sql);
    st.setAllowUnknownNamedParameters(true); // lets us pass a whole row and use only the columns named in the SQL
    return st;
  },
  // Runs a function as one all-or-nothing change.
  transaction: (fn) => (...args) => {
    if (inTransaction) return fn(...args);
    raw.exec('BEGIN');
    inTransaction = true;
    try {
      const result = fn(...args);
      raw.exec('COMMIT');
      return result;
    } catch (e) {
      raw.exec('ROLLBACK');
      throw e;
    } finally {
      inTransaction = false;
    }
  },
};
if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');
db.exec('PRAGMA busy_timeout = 5000'); // wait briefly instead of failing if something else (a backup, a sync tool) touches the file

db.exec(`
CREATE TABLE IF NOT EXISTS characters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  class TEXT NOT NULL,
  spec TEXT NOT NULL,
  role TEXT NOT NULL,
  is_main INTEGER NOT NULL DEFAULT 0,
  attunes TEXT NOT NULL DEFAULT '',
  UNIQUE (guild_id, user_id, name COLLATE NOCASE)
);
CREATE TABLE IF NOT EXISTS raids (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  message_id TEXT,
  thread_id TEXT,
  event_id TEXT,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  start_ts INTEGER NOT NULL,
  duration_min INTEGER NOT NULL DEFAULT 180,
  size INTEGER NOT NULL,
  cap_tank INTEGER NOT NULL,
  cap_healer INTEGER NOT NULL,
  cap_dps INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  leader_id TEXT NOT NULL,
  notes TEXT,
  repeat_days INTEGER NOT NULL DEFAULT 0,
  deadline_min INTEGER NOT NULL DEFAULT 0,
  deadline_done INTEGER NOT NULL DEFAULT 0,
  sr_count INTEGER NOT NULL DEFAULT 0,
  mention_role_id TEXT,
  want_thread INTEGER NOT NULL DEFAULT 0,
  reminded TEXT NOT NULL DEFAULT '',
  started INTEGER NOT NULL DEFAULT 0,
  voice_channel_id TEXT,
  created_ts INTEGER,
  quests_msg_id TEXT
);
CREATE TABLE IF NOT EXISTS voice_pool (
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  use TEXT NOT NULL DEFAULT 'both',
  PRIMARY KEY (guild_id, channel_id)
);
CREATE TABLE IF NOT EXISTS signups (
  raid_id INTEGER NOT NULL REFERENCES raids(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  char_id INTEGER REFERENCES characters(id) ON DELETE SET NULL,
  status TEXT NOT NULL,
  auto_bench INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  group_no INTEGER,
  signed_at INTEGER NOT NULL,
  PRIMARY KEY (raid_id, user_id)
);
CREATE TABLE IF NOT EXISTS reserves (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  raid_id INTEGER NOT NULL REFERENCES raids(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  item TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS loot (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  raid_id INTEGER REFERENCES raids(id) ON DELETE SET NULL,
  user_id TEXT NOT NULL,
  char_name TEXT,
  item TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'ms',
  cost INTEGER NOT NULL DEFAULT 0,
  by_id TEXT NOT NULL,
  ts INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS dkp_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  amount INTEGER NOT NULL,
  reason TEXT,
  raid_id INTEGER,
  by_id TEXT,
  ts INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS attendance (
  raid_id INTEGER NOT NULL REFERENCES raids(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  char_name TEXT,
  status TEXT NOT NULL,
  PRIMARY KEY (raid_id, user_id)
);
CREATE TABLE IF NOT EXISTS away (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  from_ts INTEGER NOT NULL,
  to_ts INTEGER NOT NULL,
  reason TEXT
);
CREATE TABLE IF NOT EXISTS wcl_reports (
  code TEXT PRIMARY KEY,
  start_ms INTEGER NOT NULL,
  end_ms INTEGER NOT NULL,
  zone_name TEXT,
  title TEXT,
  seen_at INTEGER NOT NULL,
  posted INTEGER NOT NULL DEFAULT 0,
  summary TEXT
);
CREATE TABLE IF NOT EXISTS wcl_kills (
  encounter_id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  zone_id INTEGER,
  zone_name TEXT,
  first_ms INTEGER NOT NULL,
  report_code TEXT,
  best_ms INTEGER
);
CREATE TABLE IF NOT EXISTS bot_state (
  key TEXT PRIMARY KEY,
  value TEXT
);
CREATE TABLE IF NOT EXISTS polls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  message_id TEXT,
  title TEXT NOT NULL,
  options TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  creator_id TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS poll_votes (
  poll_id INTEGER NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  option_idx INTEGER NOT NULL,
  PRIMARY KEY (poll_id, user_id, option_idx)
);
CREATE TABLE IF NOT EXISTS guild_settings (
  guild_id TEXT PRIMARY KEY,
  officer_role_id TEXT,
  log_channel_id TEXT,
  calendar_channel_id TEXT,
  calendar_message_id TEXT,
  reminders TEXT,
  dm_reminders INTEGER NOT NULL DEFAULT 1,
  discord_events INTEGER NOT NULL DEFAULT 1,
  dkp_per_raid INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS craft_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  message_id TEXT,
  requester_id TEXT NOT NULL,
  item TEXT NOT NULL,
  profession TEXT NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  claimed_by TEXT,
  ts INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS user_prefs (
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  dm INTEGER NOT NULL DEFAULT 1,
  tz TEXT,
  PRIMARY KEY (guild_id, user_id)
);
`);

// Upgrades a database made by the first version of the bot (adds any columns it didn't have).
function addMissingColumns(table, columns) {
  const have = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name));
  for (const [name, ddl] of Object.entries(columns)) if (!have.has(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${ddl}`);
}
addMissingColumns('characters', { attunes: "TEXT NOT NULL DEFAULT ''", professions: "TEXT NOT NULL DEFAULT ''" });
db.exec(`CREATE TABLE IF NOT EXISTS profession_claims (
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  name_key TEXT NOT NULL DEFAULT '',
  char_name TEXT,
  professions TEXT NOT NULL,
  PRIMARY KEY (guild_id, user_id, name_key)
);`);
addMissingColumns('raids', {
  thread_id: 'TEXT', event_id: 'TEXT', duration_min: 'INTEGER NOT NULL DEFAULT 180', repeat_days: 'INTEGER NOT NULL DEFAULT 0',
  deadline_min: 'INTEGER NOT NULL DEFAULT 0', deadline_done: 'INTEGER NOT NULL DEFAULT 0', sr_count: 'INTEGER NOT NULL DEFAULT 0',
  mention_role_id: 'TEXT', want_thread: 'INTEGER NOT NULL DEFAULT 0', reminded: "TEXT NOT NULL DEFAULT ''",
});
addMissingColumns('signups', { note: 'TEXT', group_no: 'INTEGER' });
addMissingColumns('raids', { started: 'INTEGER NOT NULL DEFAULT 0', voice_channel_id: 'TEXT', created_ts: 'INTEGER', quests_msg_id: 'TEXT' });
addMissingColumns('user_prefs', { tz: 'TEXT' });
addMissingColumns('characters', { offspec: 'TEXT', offspec_role: 'TEXT' }); // a second spec they can play (shown on the roster)
// level: character level (optional). prof_skill: "Alchemy:265,Herbalism:300" (optional). prof_set: they've answered the
// professions question — "none yet" counts — so we stop asking.
addMissingColumns('characters', { level: 'INTEGER', prof_skill: "TEXT NOT NULL DEFAULT ''", prof_set: 'INTEGER NOT NULL DEFAULT 0' });
addMissingColumns('characters', { prof_gear: "TEXT NOT NULL DEFAULT ''" }); // skill-boosting gear they have (ids from config.skillGear)
db.exec("UPDATE characters SET prof_set=1 WHERE prof_set=0 AND professions <> ''");
addMissingColumns('raids', { flexible: 'INTEGER NOT NULL DEFAULT 0' }); // 1 = "whenever": no time yet, gauging interest
addMissingColumns('raids', { flex_day: 'INTEGER' }); // "sunday whenever": the day (start, unix seconds) is set, the time isn't
addMissingColumns('raids', { squad_role_id: 'TEXT', squad_given: "TEXT NOT NULL DEFAULT ''" }); // the temporary "who's signed up" role, and who has it
addMissingColumns('guild_settings', {
  raid_channel_id: 'TEXT', dungeon_channel_id: 'TEXT', chat_channel_id: 'TEXT', professions_channel_id: 'TEXT', professions_panel_id: 'TEXT', commissions_channel_id: 'TEXT', commissions_panel_id: 'TEXT',
  orders_forum_id: 'TEXT', orders_board_id: 'TEXT', archive_channel_id: 'TEXT', wishlist_post_id: 'TEXT', wishlist_msg_id: 'TEXT',
  roster_channel_id: 'TEXT', roster_msg_id: 'TEXT',
  log_channel_id: 'TEXT', calendar_channel_id: 'TEXT', calendar_message_id: 'TEXT', reminders: 'TEXT',
  dm_reminders: 'INTEGER NOT NULL DEFAULT 1', discord_events: 'INTEGER NOT NULL DEFAULT 1', dkp_per_raid: 'INTEGER NOT NULL DEFAULT 0',
});

const now = () => Math.floor(Date.now() / 1000);
const LIVE = "('open','locked')";

// ---------- characters ----------
const chars = {
  list: (g, u) => db.prepare('SELECT * FROM characters WHERE guild_id=? AND user_id=? ORDER BY is_main DESC, name').all(g, u),
  get: (id) => db.prepare('SELECT * FROM characters WHERE id=?').get(id),
  byName: (g, u, name) => db.prepare('SELECT * FROM characters WHERE guild_id=? AND user_id=? AND name=? COLLATE NOCASE').get(g, u, name),
  main: (g, u) => db.prepare('SELECT * FROM characters WHERE guild_id=? AND user_id=? ORDER BY is_main DESC, id LIMIT 1').get(g, u),
  mains: (g) => db.prepare('SELECT * FROM characters WHERE guild_id=? AND is_main=1 ORDER BY class, name').all(g),
  all: (g) => db.prepare('SELECT * FROM characters WHERE guild_id=? ORDER BY name').all(g),

  // Adds or updates a character. First character becomes main automatically.
  upsert: db.transaction((g, u, { name, cls, spec, role, makeMain }) => {
    const existing = chars.byName(g, u, name);
    const hasAny = chars.list(g, u).length > 0;
    let id;
    if (existing) {
      db.prepare('UPDATE characters SET name=?, class=?, spec=?, role=? WHERE id=?').run(name, cls, spec, role, existing.id);
      id = existing.id;
    } else {
      id = db.prepare('INSERT INTO characters (guild_id,user_id,name,class,spec,role) VALUES (?,?,?,?,?,?)').run(g, u, name, cls, spec, role).lastInsertRowid;
    }
    if (makeMain || !hasAny) chars.setMain(g, u, id);
    return chars.get(id);
  }),
  setMain: (g, u, id) => db.prepare('UPDATE characters SET is_main = (id = ?) WHERE guild_id=? AND user_id=?').run(id, g, u),
  // Character level and profession skill levels; null/missing = not given.
  setLevels: (g, u, id, { level, skills }) => db.prepare('UPDATE characters SET level=?, prof_skill=? WHERE id=? AND guild_id=? AND user_id=?')
    .run(level ?? null, Object.entries(skills || {}).filter(([, n]) => n).map(([p, n]) => `${p}:${n}`).join(','), id, g, u),
  setGear: (g, u, id, ids) => db.prepare('UPDATE characters SET prof_gear=? WHERE id=? AND guild_id=? AND user_id=?').run(ids.join(','), id, g, u),
  setOffspec: (g, u, id, spec, role) => db.prepare('UPDATE characters SET offspec=?, offspec_role=? WHERE id=? AND guild_id=? AND user_id=?').run(spec || null, spec ? role : null, id, g, u),
  // Renames a character; false if they already have another one with that name.
  rename: (g, u, id, name) => {
    const clash = chars.byName(g, u, name);
    if (clash && clash.id !== id) return false;
    db.prepare('UPDATE characters SET name=? WHERE id=? AND guild_id=? AND user_id=?').run(name, id, g, u);
    return true;
  },
  setAttune: (id, key, done) => {
    const c = chars.get(id);
    const set = new Set(c.attunes.split(',').filter(Boolean));
    if (done) set.add(key); else set.delete(key);
    db.prepare('UPDATE characters SET attunes=? WHERE id=?').run([...set].join(','), id);
  },
  remove: db.transaction((g, u, id) => {
    const c = chars.get(id);
    if (!c || c.guild_id !== g || c.user_id !== u) return false;
    db.prepare('DELETE FROM characters WHERE id=?').run(id);
    if (c.is_main) {
      const next = db.prepare('SELECT id FROM characters WHERE guild_id=? AND user_id=? ORDER BY id LIMIT 1').get(g, u);
      if (next) chars.setMain(g, u, next.id);
    }
    return true;
  }),
};

// ---------- raids ----------
const RAID_DEFAULTS = {
  notes: null, repeat_days: 0, deadline_min: 0, sr_count: 0, mention_role_id: null, want_thread: 0, duration_min: 180, flexible: 0, flex_day: null,
};
// Anyone who wants to know when characters change (the roster board) registers here.
const charListeners = [];
chars.onChange = (fn) => { charListeners.push(fn); };
for (const k of ['upsert', 'setMain', 'remove', 'setOffspec', 'rename', 'setLevels', 'setGear']) {
  const inner = chars[k];
  chars[k] = (g, ...rest) => {
    const out = inner(g, ...rest);
    for (const fn of charListeners) { try { fn(g); } catch (e) { console.warn('Character listener failed:', e.message); } }
    return out;
  };
}

const raids = {
  create: (r) =>
    db.prepare(`INSERT INTO raids (guild_id,channel_id,kind,title,start_ts,duration_min,size,cap_tank,cap_healer,cap_dps,leader_id,notes,
                  repeat_days,deadline_min,sr_count,mention_role_id,want_thread,flexible,flex_day,created_ts)
                VALUES (@guild_id,@channel_id,@kind,@title,@start_ts,@duration_min,@size,@cap_tank,@cap_healer,@cap_dps,@leader_id,@notes,
                  @repeat_days,@deadline_min,@sr_count,@mention_role_id,@want_thread,@flexible,@flex_day,@created_ts)`)
      .run({ ...RAID_DEFAULTS, ...r, created_ts: now() }).lastInsertRowid,
  get: (id) => db.prepare('SELECT * FROM raids WHERE id=?').get(id),
  byMessage: (messageId) => db.prepare('SELECT * FROM raids WHERE message_id=?').get(messageId),
  // Live raids holding a voice channel whose time window overlaps the given one.
  voiceClashes: (g, from, to, exceptId) =>
    db.prepare(`SELECT * FROM raids WHERE guild_id=? AND id != ? AND status IN ${LIVE} AND voice_channel_id IS NOT NULL
                  AND start_ts < ? AND start_ts + duration_min * 60 > ?`).all(g, exceptId, to, from),
  // Only the listed columns can be changed this way.
  update: (id, fields) => {
    const ok = ['message_id', 'thread_id', 'event_id', 'title', 'start_ts', 'duration_min', 'size', 'cap_tank', 'cap_healer', 'cap_dps',
      'status', 'notes', 'repeat_days', 'deadline_min', 'deadline_done', 'sr_count', 'mention_role_id', 'reminded', 'leader_id', 'started', 'voice_channel_id', 'quests_msg_id', 'flexible', 'flex_day', 'squad_role_id', 'squad_given'];
    const keys = Object.keys(fields).filter((k) => ok.includes(k));
    if (!keys.length) return;
    db.prepare(`UPDATE raids SET ${keys.map((k) => `${k}=@${k}`).join(', ')} WHERE id=@id`).run({ ...fields, id });
  },
  upcoming: (g) => db.prepare(`SELECT * FROM raids WHERE guild_id=? AND status IN ${LIVE} ORDER BY (flexible AND flex_day IS NULL), start_ts`).all(g), // open-ended "whenever" posts last; "sunday whenever" sorts by its day
  recent: (g, limit = 25) => db.prepare("SELECT * FROM raids WHERE guild_id=? AND status != 'cancelled' ORDER BY start_ts DESC LIMIT ?").all(g, limit),
  live: () => db.prepare(`SELECT * FROM raids WHERE status IN ${LIVE} ORDER BY start_ts`).all(),
  withSquadRole: () => db.prepare('SELECT * FROM raids WHERE squad_role_id IS NOT NULL').all(),
  // Other posts of the same raid in the same lockout week where this character already has a spot.
  sameLockout: (raid, charId, from, to) =>
    db.prepare(`SELECT r.* FROM raids r JOIN signups s ON s.raid_id = r.id
                WHERE s.char_id=? AND r.id != ? AND r.guild_id=? AND r.kind=? AND r.status != 'cancelled'
                  AND r.start_ts >= ? AND r.start_ts < ? AND s.status IN ('confirmed','late')`)
      .all(charId, raid.id, raid.guild_id, raid.kind, from, to),
};

// ---------- signups ----------
const signups = {
  // Joined with character info, oldest signup first (that's bench priority too).
  forRaid: (raidId) =>
    db.prepare(`SELECT s.*, c.name, c.class, c.spec, c.role, c.attunes
                FROM signups s LEFT JOIN characters c ON c.id = s.char_id
                WHERE s.raid_id=? ORDER BY s.signed_at, s.rowid`).all(raidId),
  get: (raidId, u) => db.prepare('SELECT * FROM signups WHERE raid_id=? AND user_id=?').get(raidId, u),
  put: (raidId, u, charId, status, autoBench, keepTime) => {
    const existing = signups.get(raidId, u);
    const signedAt = keepTime && existing ? existing.signed_at : now();
    db.prepare(`INSERT INTO signups (raid_id,user_id,char_id,status,auto_bench,signed_at) VALUES (?,?,?,?,?,?)
                ON CONFLICT(raid_id,user_id) DO UPDATE SET char_id=excluded.char_id, status=excluded.status,
                auto_bench=excluded.auto_bench, signed_at=excluded.signed_at`)
      .run(raidId, u, charId, status, autoBench ? 1 : 0, signedAt);
  },
  setNote: (raidId, u, note) => db.prepare('UPDATE signups SET note=? WHERE raid_id=? AND user_id=?').run(note || null, raidId, u),
  setGroup: (raidId, u, n) => db.prepare('UPDATE signups SET group_no=? WHERE raid_id=? AND user_id=?').run(n, raidId, u),
  clearGroups: (raidId) => db.prepare('UPDATE signups SET group_no=NULL WHERE raid_id=?').run(raidId),
  remove: (raidId, u) => db.prepare('DELETE FROM signups WHERE raid_id=? AND user_id=?').run(raidId, u).changes > 0,
};

// ---------- soft reserves ----------
const reserves = {
  forRaid: (raidId) => db.prepare('SELECT * FROM reserves WHERE raid_id=? ORDER BY item COLLATE NOCASE, id').all(raidId),
  forUser: (raidId, u) => db.prepare('SELECT * FROM reserves WHERE raid_id=? AND user_id=? ORDER BY id').all(raidId, u),
  set: db.transaction((raidId, u, items) => {
    db.prepare('DELETE FROM reserves WHERE raid_id=? AND user_id=?').run(raidId, u);
    const ins = db.prepare('INSERT INTO reserves (raid_id,user_id,item) VALUES (?,?,?)');
    items.forEach((item) => ins.run(raidId, u, item));
  }),
  clear: (raidId, u) => (u
    ? db.prepare('DELETE FROM reserves WHERE raid_id=? AND user_id=?').run(raidId, u).changes
    : db.prepare('DELETE FROM reserves WHERE raid_id=?').run(raidId).changes),
};

// ---------- loot ----------
const loot = {
  add: (row) => db.prepare(`INSERT INTO loot (guild_id,raid_id,user_id,char_name,item,kind,cost,by_id,ts)
                            VALUES (@guild_id,@raid_id,@user_id,@char_name,@item,@kind,@cost,@by_id,@ts)`).run({ ts: now(), ...row }).lastInsertRowid,
  get: (id) => db.prepare('SELECT * FROM loot WHERE id=?').get(id),
  remove: (id) => db.prepare('DELETE FROM loot WHERE id=?').run(id).changes > 0,
  history: (g, { userId, raidId, item, limit = 20 } = {}) => {
    const where = ['guild_id=?']; const args = [g];
    if (userId) { where.push('user_id=?'); args.push(userId); }
    if (raidId) { where.push('raid_id=?'); args.push(raidId); }
    if (item) { where.push('item LIKE ?'); args.push(`%${item}%`); }
    return db.prepare(`SELECT * FROM loot WHERE ${where.join(' AND ')} ORDER BY ts DESC, id DESC LIMIT ?`).all(...args, limit);
  },
  counts: (g) => db.prepare('SELECT user_id, COUNT(*) AS n FROM loot WHERE guild_id=? AND kind != \'de\' GROUP BY user_id ORDER BY n DESC').all(g),
};

// ---------- DKP ----------
const dkp = {
  add: (g, u, amount, reason, { raidId = null, byId = null } = {}) =>
    db.prepare('INSERT INTO dkp_log (guild_id,user_id,amount,reason,raid_id,by_id,ts) VALUES (?,?,?,?,?,?,?)').run(g, u, amount, reason, raidId, byId, now()),
  balance: (g, u) => db.prepare('SELECT COALESCE(SUM(amount),0) AS n FROM dkp_log WHERE guild_id=? AND user_id=?').get(g, u).n,
  standings: (g) => db.prepare('SELECT user_id, SUM(amount) AS n FROM dkp_log WHERE guild_id=? GROUP BY user_id ORDER BY n DESC').all(g),
  history: (g, u, limit = 15) => db.prepare('SELECT * FROM dkp_log WHERE guild_id=? AND user_id=? ORDER BY ts DESC, id DESC LIMIT ?').all(g, u, limit),
};

// ---------- attendance ----------
const attendance = {
  set: (raidId, u, charName, status) =>
    db.prepare(`INSERT INTO attendance (raid_id,user_id,char_name,status) VALUES (?,?,?,?)
                ON CONFLICT(raid_id,user_id) DO UPDATE SET status=excluded.status, char_name=COALESCE(excluded.char_name, char_name)`)
      .run(raidId, u, charName, status),
  forRaid: (raidId) => db.prepare('SELECT * FROM attendance WHERE raid_id=?').all(raidId),
  // Finished raids (not dungeons) since a timestamp, each with this user's record if any.
  userHistory: (g, u, since) =>
    db.prepare(`SELECT r.id, r.title, r.start_ts, a.status, a.char_name FROM raids r
                LEFT JOIN attendance a ON a.raid_id = r.id AND a.user_id = ?
                WHERE r.guild_id=? AND r.status='done' AND r.kind != 'dungeon' AND r.start_ts >= ? ORDER BY r.start_ts DESC`).all(u, g, since),
  users: (g) => db.prepare(`SELECT DISTINCT a.user_id FROM attendance a JOIN raids r ON r.id=a.raid_id WHERE r.guild_id=?`).all(g).map((r) => r.user_id),
};

// ---------- away (leave of absence) ----------
const away = {
  add: (g, u, from, to, reason) => db.prepare('INSERT INTO away (guild_id,user_id,from_ts,to_ts,reason) VALUES (?,?,?,?,?)').run(g, u, from, to, reason || null).lastInsertRowid,
  current: (g, ts) => db.prepare('SELECT * FROM away WHERE guild_id=? AND to_ts >= ? ORDER BY from_ts').all(g, ts),
  covering: (g, ts) => db.prepare('SELECT * FROM away WHERE guild_id=? AND from_ts <= ? AND to_ts >= ?').all(g, ts, ts),
  clear: (g, u) => db.prepare('DELETE FROM away WHERE guild_id=? AND user_id=?').run(g, u).changes,
};

// baseline = learned from the first history read, so not a "first kill" worth a shoutout
addMissingColumns('wcl_kills', { baseline: 'INTEGER NOT NULL DEFAULT 0', best_code: 'TEXT', prev_best_ms: 'INTEGER' }); // best_code/prev_best_ms: who set the record, and the time it beat
// ---------- Warcraft Logs cache (src/reports.js) ----------
const wcl = {
  report: (code) => db.prepare('SELECT * FROM wcl_reports WHERE code=?').get(code),
  // Insert or note that the log grew (end time moved), which restarts the "is it done?" clock.
  saw: (r, t) => {
    const have = db.prepare('SELECT end_ms FROM wcl_reports WHERE code=?').get(r.code);
    if (!have) db.prepare('INSERT INTO wcl_reports (code,start_ms,end_ms,zone_name,title,seen_at) VALUES (?,?,?,?,?,?)').run(r.code, r.startTime, r.endTime, r.zone?.name || null, r.title || null, t);
    else if (have.end_ms !== r.endTime) db.prepare('UPDATE wcl_reports SET end_ms=?, seen_at=?, zone_name=COALESCE(?,zone_name) WHERE code=?').run(r.endTime, t, r.zone?.name || null, r.code);
  },
  unposted: () => db.prepare('SELECT * FROM wcl_reports WHERE posted=0 ORDER BY start_ms').all(),
  done: (code, summary, posted = 1) => db.prepare('UPDATE wcl_reports SET posted=?, summary=? WHERE code=?').run(posted, summary ? JSON.stringify(summary) : null, code),
  between: (fromMs, toMs) => db.prepare('SELECT * FROM wcl_reports WHERE start_ms>=? AND start_ms<? AND summary IS NOT NULL ORDER BY start_ms').all(fromMs, toMs)
    .map((r) => ({ ...r, summary: JSON.parse(r.summary) })),
  count: () => db.prepare('SELECT COUNT(*) n FROM wcl_reports').get().n,
  kill: (encounterId) => db.prepare('SELECT * FROM wcl_kills WHERE encounter_id=?').get(encounterId),
  kills: () => db.prepare('SELECT * FROM wcl_kills ORDER BY first_ms').all(),
  // Returns true the first time a boss dies. Also keeps the fastest kill time.
  recordKill: (b, zone, atMs, code, baseline = false) => {
    const have = db.prepare('SELECT * FROM wcl_kills WHERE encounter_id=?').get(b.encounterID);
    if (!have) {
      db.prepare('INSERT INTO wcl_kills (encounter_id,name,zone_id,zone_name,first_ms,report_code,best_ms,baseline,best_code) VALUES (?,?,?,?,?,?,?,?,?)').run(b.encounterID, b.name, zone?.id ?? null, zone?.name ?? null, atMs, code, b.killMs, baseline ? 1 : 0, code);
      return true;
    }
    // A faster kill from a different log is a new record (the same log re-read, e.g. in-progress → final, just updates it).
    if (b.killMs != null && (have.best_ms == null || b.killMs < have.best_ms)) {
      if (have.best_code === code) db.prepare('UPDATE wcl_kills SET best_ms=? WHERE encounter_id=?').run(b.killMs, b.encounterID);
      else db.prepare('UPDATE wcl_kills SET best_ms=?, prev_best_ms=?, best_code=? WHERE encounter_id=?').run(b.killMs, have.best_ms, code, b.encounterID);
    }
    return false;
  },
};
const state = {
  get: (k) => db.prepare('SELECT value FROM bot_state WHERE key=?').get(k)?.value ?? null,
  set: (k, v) => db.prepare('INSERT INTO bot_state (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, v == null ? null : String(v)),
};

// ---------- schedule polls ----------
const polls = {
  create: (p) => db.prepare('INSERT INTO polls (guild_id,channel_id,title,options,creator_id) VALUES (@guild_id,@channel_id,@title,@options,@creator_id)').run(p).lastInsertRowid,
  get: (id) => {
    const p = db.prepare('SELECT * FROM polls WHERE id=?').get(id);
    return p ? { ...p, options: JSON.parse(p.options) } : undefined;
  },
  open: (g) => db.prepare("SELECT * FROM polls WHERE guild_id=? AND status='open' ORDER BY id DESC").all(g),
  update: (id, fields) => {
    const keys = Object.keys(fields).filter((k) => ['message_id', 'status'].includes(k));
    db.prepare(`UPDATE polls SET ${keys.map((k) => `${k}=@${k}`).join(', ')} WHERE id=@id`).run({ ...fields, id });
  },
  vote: db.transaction((pollId, u, idxs) => {
    db.prepare('DELETE FROM poll_votes WHERE poll_id=? AND user_id=?').run(pollId, u);
    const ins = db.prepare('INSERT INTO poll_votes (poll_id,user_id,option_idx) VALUES (?,?,?)');
    idxs.forEach((n) => ins.run(pollId, u, n));
  }),
  votes: (pollId) => db.prepare('SELECT * FROM poll_votes WHERE poll_id=? ORDER BY rowid').all(pollId),
};

// ---------- craft requests ----------
const crafts = {
  create: (r) => db.prepare(`INSERT INTO craft_requests (guild_id,channel_id,requester_id,item,profession,note,ts)
                             VALUES (@guild_id,@channel_id,@requester_id,@item,@profession,@note,@ts)`).run({ note: null, ts: now(), ...r }).lastInsertRowid,
  get: (id) => db.prepare('SELECT * FROM craft_requests WHERE id=?').get(id),
  update: (id, fields) => {
    const keys = Object.keys(fields).filter((k) => ['message_id', 'status', 'claimed_by'].includes(k));
    db.prepare(`UPDATE craft_requests SET ${keys.map((k) => `${k}=@${k}`).join(', ')} WHERE id=@id`).run({ ...fields, id });
  },
};

// ---------- voice channels the bot may hand out ----------
const voice = {
  list: (g) => db.prepare('SELECT * FROM voice_pool WHERE guild_id=? ORDER BY rowid').all(g),
  add: (g, channelId, use) => db.prepare(`INSERT INTO voice_pool (guild_id,channel_id,use) VALUES (?,?,?)
                                           ON CONFLICT(guild_id,channel_id) DO UPDATE SET use=excluded.use`).run(g, channelId, use),
  remove: (g, channelId) => db.prepare('DELETE FROM voice_pool WHERE guild_id=? AND channel_id=?').run(g, channelId).changes > 0,
};

// ---------- settings ----------
const SETTING_KEYS = ['commissions_channel_id', 'commissions_panel_id', 'orders_forum_id', 'orders_board_id', 'archive_channel_id', 'wishlist_post_id', 'wishlist_msg_id', 'roster_channel_id', 'roster_msg_id', 'professions_channel_id', 'professions_panel_id', 'raid_channel_id', 'dungeon_channel_id', 'chat_channel_id', 'officer_role_id', 'log_channel_id', 'calendar_channel_id', 'calendar_message_id', 'reminders', 'dm_reminders', 'discord_events', 'dkp_per_raid'];
const settings = {
  get: (g) => db.prepare('SELECT * FROM guild_settings WHERE guild_id=?').get(g)
    || { guild_id: g, dm_reminders: 1, discord_events: 1, dkp_per_raid: 0 },
  set: (g, fields) => {
    db.prepare('INSERT OR IGNORE INTO guild_settings (guild_id) VALUES (?)').run(g);
    const keys = Object.keys(fields).filter((k) => SETTING_KEYS.includes(k));
    if (keys.length) db.prepare(`UPDATE guild_settings SET ${keys.map((k) => `${k}=@${k}`).join(', ')} WHERE guild_id=@g`).run({ ...fields, g });
  },
  withRoster: () => db.prepare('SELECT * FROM guild_settings WHERE roster_channel_id IS NOT NULL').all(),
  withCommissions: () => db.prepare('SELECT * FROM guild_settings WHERE commissions_channel_id IS NOT NULL OR orders_forum_id IS NOT NULL').all(),
  withProfessions: () => db.prepare('SELECT * FROM guild_settings WHERE professions_channel_id IS NOT NULL').all(),
  withCalendar: () => db.prepare('SELECT * FROM guild_settings WHERE calendar_channel_id IS NOT NULL').all(),
};

const prefs = {
  wantsDm: (g, u) => (db.prepare('SELECT dm FROM user_prefs WHERE guild_id=? AND user_id=?').get(g, u)?.dm ?? 1) === 1,
  tz: (g, u) => db.prepare('SELECT tz FROM user_prefs WHERE guild_id=? AND user_id=?').get(g, u)?.tz || null,
  setTz: (g, u, tz) => db.prepare(`INSERT INTO user_prefs (guild_id,user_id,tz) VALUES (?,?,?)
                                   ON CONFLICT(guild_id,user_id) DO UPDATE SET tz=excluded.tz`).run(g, u, tz),
  setDm: (g, u, on) => db.prepare(`INSERT INTO user_prefs (guild_id,user_id,dm) VALUES (?,?,?)
                                   ON CONFLICT(guild_id,user_id) DO UPDATE SET dm=excluded.dm`).run(g, u, on ? 1 : 0),
};

module.exports = { db, crafts, voice, chars, raids, signups, wcl, state, reserves, loot, dkp, attendance, away, polls, settings, prefs, now };
