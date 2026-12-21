// #raid-reports with a fake Warcraft Logs API: first-run history read (quiet), recap + first-kill posts, waiting for a
// log to stop growing, the Tuesday weekly report (with and without a key), and /logs.
process.env.DB_PATH = ':memory:';
const assert = require('assert');
const { makeWorld } = require('./fake');
const { handle } = require('../src/handlers');
const config = require('../src/config');
const { wcl: cache, state, raids, chars } = require('../src/db');
const wcl = require('../src/wcl');
const reports = require('../src/reports');

const w = makeWorld();
const CH = config.reports.channelId;
const posts = () => w.channel(CH).sent.map((m) => m.payload);
const embed = (p) => (p.embeds[0].toJSON ? p.embeds[0].toJSON() : p.embeds[0].data || p.embeds[0]);
const H = 3600_000, D = 24 * H;
const NOW = Date.UTC(2026, 11, 22, 16, 0); // Tue Dec 22, 11:00 AM New York

// ---- fake Warcraft Logs ----
const logs = {}; // code → report
let calls = [];
const fight = (id, enc, name, kill, start, mins, pct = 0) => ({ id, encounterID: enc, name, kill, startTime: start, endTime: start + mins * 60_000, fightPercentage: pct, bossPercentage: pct, size: 10, difficulty: 3 });
function addLog(code, startMs, fights, extra = {}) {
  logs[code] = { code, title: `Barrow ${code}`, startTime: startMs, endTime: startMs + 3 * H, zone: { id: 1101, name: 'Barrow Deeps' }, fights,
    masterData: { actors: ['Boom', 'Yumi', 'Wind', 'Logan'].map((n, i) => ({ id: i + 1, name: n, subType: ['Rogue', 'Shaman', 'Mage', 'Warrior'][i] })) }, ...extra };
}
const table = (entries, totalTime = 600_000) => ({ data: { entries, totalTime } });
function respond(body) {
  const { query, variables } = body;
  calls.push(query.replace(/\s+/g, ' ').slice(0, 40));
  if (query.includes('guildData')) return { guildData: { guild: { id: 844340, name: 'peon', server: { name: 'Forever-East' }, faction: { name: 'Alliance' } } }, rateLimitData: { limitPerHour: 3600, pointsSpentThisHour: 12 } };
  if (query.includes('worldData')) return { worldData: { zone: { id: 1101, name: 'Barrow Deeps', encounters: [{ id: 1, name: 'Ala\'ro' }, { id: 2, name: 'Elder Minderel' }, { id: 3, name: 'The Wild King' }] } } };
  if (query.includes('reports(guildID')) return { reportData: { reports: { data: Object.values(logs).filter((r) => r.startTime >= variables.s).map(({ code, title, startTime, endTime, zone }) => ({ code, title, startTime, endTime, zone })) } } };
  const r = logs[variables.c];
  if (query.includes('deaths: table')) {
    const killIds = new Set(variables.k);
    const killed = r.fights.filter((f) => killIds.has(f.id));
    return { reportData: { report: {
      deaths: table([{ name: 'Boom', type: 'Rogue', killingBlow: { name: 'Flame Wave' } }, { name: 'Boom', type: 'Rogue', killingBlow: { name: 'Flame Wave' } }, { name: 'Wind', type: 'Mage', killingBlow: { name: 'Thorns' } }]),
      damage: table([{ name: 'Boom', type: 'Rogue', total: 600_000 }, { name: 'Wind', type: 'Mage', total: 540_000 }, { name: 'Logan', type: 'Warrior', total: 300_000 }]),
      healing: table([{ name: 'Yumi', type: 'Shaman', total: 420_000 }]),
      rankings: { data: killed.map((f) => ({ fightID: f.id, encounter: { id: f.encounterID, name: f.name }, roles: {
        dps: { characters: [{ name: 'Boom', class: 'Rogue', spec: 'Combat', rankPercent: r.boomPct ?? 96.4, amount: 1000 }, { name: 'Wind', class: 'Mage', spec: 'Frost', rankPercent: 61, amount: 900 }] },
        healers: { characters: [{ name: 'Yumi', class: 'Shaman', spec: 'Restoration', rankPercent: 88, amount: 700 }] } } })) },
    } } };
  }
  return { reportData: { report: r } };
}
wcl._setFetch(async (url, opts) => ({
  ok: true, status: 200,
  json: async () => (url.endsWith('/oauth/token') ? { access_token: 'fake', expires_in: 3600 } : { data: respond(JSON.parse(opts.body)) }),
}));

(async () => {
  // ---- no key: the weekly report still posts the bot's side ----
  delete process.env.WCL_CLIENT_ID; delete process.env.WCL_CLIENT_SECRET;
  await reports.poll(w.client, NOW);
  assert.strictEqual(calls.length, 0, 'no key → no API calls');
  let wk = embed(await reports.weeklyMessage(w.client, NOW));
  assert.ok(/isn't hooked up yet/.test(wk.description), wk.description);

  process.env.WCL_CLIENT_ID = 'id'; process.env.WCL_CLIENT_SECRET = 'secret';

  // ---- first run: an old log is read quietly (kill recorded, no post); a recent one gets a recap ----
  addLog('old1', NOW - 20 * D, [fight(1, 1, 'Ala\'ro', true, 60_000, 4)]);
  addLog('new1', NOW - 30 * H, [
    fight(1, 1, 'Ala\'ro', true, 60_000, 3),
    fight(2, 2, 'Elder Minderel', false, 600_000, 2, 41.5),
    fight(3, 2, 'Elder Minderel', true, 900_000, 5),
    fight(4, 3, 'The Wild King', false, 1_500_000, 3, 22),
  ]);
  // a bot event that night, to link to
  chars.upsert('G1', 'lead', { name: 'Lead', cls: 'Warrior', spec: 'Protection', role: 'tank' });
  const evId = raids.create({ guild_id: 'G1', channel_id: 'C1', title: 'Barrow Deeps', kind: 'barrow', start_ts: Math.floor((NOW - 30 * H) / 1000), duration_min: 180, leader_id: 'lead', size: 10, cap_tank: 2, cap_healer: 2, cap_dps: 6 });
  await reports.poll(w.client, NOW);
  assert.ok(state.get('wcl_seeded'));
  assert.strictEqual(cache.kills().length, 2, 'Ala\'ro (old) + Minderel (new)');
  assert.strictEqual(cache.kill(1).report_code, 'old1', 'first kill credited to the old log');
  let p = posts();
  assert.strictEqual(p.length, 2, 'one recap + one first-kill shoutout (Minderel only; Ala\'ro was killed before)');
  const recap = embed(p[0]);
  assert.ok(recap.title.startsWith('🧾 Barrow Deeps · '), recap.title);
  assert.ok(recap.url.endsWith('/reports/new1'));
  assert.ok(/\*\*2\/3 bosses\*\* · 2 wipes/.test(recap.description), recap.description);
  assert.ok(new RegExp(`Bot event: \\*\\*Barrow Deeps\\*\\* \\(#${evId}\\)`).test(recap.description), 'linked to the bot event');
  const f = Object.fromEntries(recap.fields.map((x) => [x.name, x.value]));
  assert.ok(/✅ \*\*Ala'ro\*\* · 3:00/.test(f['🗡️ Bosses']));
  assert.ok(/🏆 \*\*Elder Minderel\*\* · 5:00 · 2 pulls · \*\*FIRST KILL!\*\*/.test(f['🗡️ Bosses']), f['🗡️ Bosses']);
  assert.ok(/❌ The Wild King · best 22% · 1 pull/.test(f['🗡️ Bosses']));
  assert.ok(/🥇 Boom · 1,000 dps/.test(f['💥 Damage (kills)']), f['💥 Damage (kills)']);
  assert.ok(/🥇 Yumi · 700 hps/.test(f['💚 Healing (kills)']));
  assert.ok(/🟠 Boom · \*\*96\*\*/.test(f['🎯 Best parses']), f['🎯 Best parses']);
  assert.ok(/Floor inspector: \*\*Boom\*\* \(2\)/.test(f['🪦 Deaths']) && /Top killer: \*\*Flame Wave\*\* \(2\)/.test(f['🪦 Deaths']), f['🪦 Deaths']);
  const shout = embed(p[1]);
  assert.strictEqual(shout.title, '🏆 FIRST KILL: Elder Minderel!');
  assert.ok(/after 2 pulls/.test(shout.description) && /Boom · Logan · Wind · Yumi/.test(shout.description));

  // ---- a log that's still growing waits; once it settles it's posted ----
  addLog('live1', NOW + 10 * 60_000, [fight(1, 1, 'Ala\'ro', true, 60_000, 2), fight(2, 2, 'Elder Minderel', true, 300_000, 4), fight(3, 3, 'The Wild King', true, 700_000, 6)], { boomPct: 99.2 });
  logs.live1.endTime = NOW + 40 * 60_000;
  let t = NOW + 41 * 60_000;
  await reports.poll(w.client, t);
  assert.strictEqual(posts().length, 2, 'still going → not yet');
  logs.live1.endTime = NOW + 70 * 60_000; // it grew
  t += 11 * 60_000; await reports.poll(w.client, t);
  t += 11 * 60_000; await reports.poll(w.client, t);
  assert.strictEqual(posts().length, 2, 'grew recently → wait');
  t += 45 * 60_000; await reports.poll(w.client, t);
  p = posts();
  assert.strictEqual(p.length, 4, 'settled → recap + Wild King first kill');
  assert.ok(/\*\*3\/3 bosses\*\* · 0 wipes/.test(embed(p[2]).description));
  assert.strictEqual(embed(p[3]).title, '🏆 FIRST KILL: The Wild King!');
  await reports.poll(w.client, t + 60 * 60_000);
  assert.strictEqual(posts().length, 4, 'never posted twice');

  // ---- a dungeon night: no x/34, no 🏆 spam, unfinished runs read "not finished" ----
  logs.dung1 = { code: 'dung1', title: 'Dungeons', startTime: NOW + 5 * H, endTime: NOW + 9 * H, zone: { id: 3000, name: 'Dungeons' },
    masterData: logs.new1.masterData,
    fights: [fight(1, 10250, 'Lower Blackrock Spire', true, 60_000, 20), fight(2, 3489, 'Khalith the Dreadspinner', false, 1_400_000, 2, 60.1),
      fight(3, 3489, 'Khalith the Dreadspinner', true, 1_600_000, 3), fight(4, 10255, 'Upper Blackrock Spire', false, 2_000_000, 22, 0)] };
  t = NOW + 11 * H; await reports.poll(w.client, t); // first seen now…
  t += 35 * 60_000; await reports.poll(w.client, t); // …settled 35 min later
  p = posts();
  assert.strictEqual(p.length, 5, 'one dungeon recap, no first-kill posts');
  const dr = embed(p[4]);
  assert.ok(dr.title.startsWith('🧾 Dungeon night · ') && /\*\*2 cleared\*\* · 2 wipes/.test(dr.description), `${dr.title} ${dr.description}`);
  const dv = dr.fields.find((x) => x.name === '🗝️ Runs & bosses').value;
  assert.ok(/✅ \*\*Lower Blackrock Spire\*\* · 20:00/.test(dv) && /❌ Upper Blackrock Spire · not finished/.test(dv) && !/🏆/.test(dv), dv);

  // ---- weekly report ----
  const end = NOW + 2 * D; // covers new1 + live1
  wk = embed(await reports.weeklyMessage(w.client, end));
  const wf = Object.fromEntries(wk.fields.map((x) => [x.name, x.value]));
  assert.ok(/\*\*Barrow Deeps\*\* 3\/3 · 🆕 Elder Minderel, The Wild King ✅/.test(wf['🏰 Progression']), wf['🏰 Progression']);
  assert.ok(/\*\*3\*\* logged sessions · \*\*7\*\* boss kills · 4 wipes/.test(wk.description), wk.description);
  assert.ok(/🗝️ Dungeons cleared: Lower Blackrock Spire · Khalith the Dreadspinner/.test(wk.description));
  assert.ok(!/Dungeons/.test(wf['🏰 Progression']), 'no dungeon progression line');
  assert.ok(/⏱️ Barrow Deeps full clear: \*\*/.test(wk.description));
  assert.ok(/Parse of the Week:\*\* Boom · 🌸 \*\*99\*\*/.test(wf['🏅 Awards']), wf['🏅 Awards']);
  assert.ok(/Floor Inspector:\*\* Boom · 6 deaths/.test(wf['🏅 Awards']));
  assert.ok(/Public Enemy #1:\*\* Flame Wave/.test(wf['🏅 Awards']));
  assert.ok(/Iron Raider:\*\*/.test(wf['🏅 Awards']));

  // posts once, on Tuesday at/after 11 AM New York
  const before = posts().length;
  assert.strictEqual(await reports.weeklyTick(w.client, Date.UTC(2026, 11, 28, 16, 0)), false, 'Monday: no');
  assert.strictEqual(await reports.weeklyTick(w.client, Date.UTC(2026, 11, 29, 15, 30)), false, 'Tuesday 10:30: not yet');
  assert.strictEqual(await reports.weeklyTick(w.client, Date.UTC(2026, 11, 29, 16, 5)), true, 'Tuesday 11:05: yes');
  assert.strictEqual(await reports.weeklyTick(w.client, Date.UTC(2026, 11, 29, 18, 0)), false, 'only once');
  assert.strictEqual(posts().length, before + 1);
  assert.ok(embed(posts().at(-1)).title.startsWith('📈 Weekly report · '));

  // ---- /logs ----
  let i = w.interaction('command', 'yumi', { command: 'logs', sub: 'status', opts: {} });
  await handle(i);
  assert.ok(/connected\*\* to \*\*peon\*\*/.test(i.text()) && /Read 4 log/.test(i.text()), i.text());
  i = w.interaction('command', 'yumi', { command: 'logs', sub: 'weekly', opts: { post: true } });
  await handle(i);
  assert.ok(/Only officers/.test(i.text()));
  i = w.interaction('command', 'lead', { command: 'logs', sub: 'weekly', opts: {}, admin: true });
  await handle(i);
  assert.ok(/Preview/.test(i.text()) && i.out.at(-1).embeds, 'preview is private');

  console.log('✅ #raid-reports work (history read, recaps, first kills, settling, weekly report, /logs)');
})().catch((e) => { console.error(e); process.exit(1); });
