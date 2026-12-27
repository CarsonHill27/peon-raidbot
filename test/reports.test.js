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
let lastKillIds = null;
let calls = [];
const fight = (id, enc, name, kill, start, mins, pct = 0) => ({ id, encounterID: enc, name, kill, startTime: start, endTime: start + mins * 60_000, fightPercentage: pct, bossPercentage: pct, size: 10, difficulty: 3, friendlyPlayers: [1, 2, 3, 4, 5] });
function addLog(code, startMs, fights, extra = {}) {
  logs[code] = { code, title: `Barrow ${code}`, startTime: startMs, endTime: startMs + 3 * H, zone: { id: 1101, name: 'Barrow Deeps' }, fights,
    masterData: { actors: [...['Boom', 'Yumi', 'Wind', 'Logan', 'Randy'].map((n, i) => ({ id: i + 1, name: n, subType: ['Rogue', 'Shaman', 'Mage', 'Warrior', 'Hunter'][i] })), { id: 99, name: 'Townie', subType: 'Priest' }] }, ...extra };
}
const table = (entries, totalTime = 600_000) => ({ data: { entries, totalTime } });
function respond(body) {
  const { query, variables } = body;
  calls.push(query.replace(/\s+/g, ' ').slice(0, 40));
  if (query.includes('members(')) return { guildData: { guild: { members: { has_more_pages: false, data: ['Boom', 'Yumi', 'Wind', 'Logan'].map((name) => ({ name })) } } } };
  if (query.includes('guildData')) return { guildData: { guild: { id: 844340, name: 'peon', server: { name: 'Forever-East' }, faction: { name: 'Alliance' } } }, rateLimitData: { limitPerHour: 3600, pointsSpentThisHour: 12 } };
  if (query.includes('zones {')) return { worldData: { zones: [
    { id: 1101, name: 'Barrow Deeps', encounters: [{ id: 1, name: 'Ala\'ro' }, { id: 2, name: 'Elder Minderel' }, { id: 3, name: 'The Wild King' }, { id: 9, name: 'Umbrinoth' }] }, // the optional boss is listed but never counted
    { id: 1102, name: 'Onyxia\'s Lair', encounters: [{ id: 4, name: 'Onyxia' }] },
    { id: 3000, name: 'Dungeons', encounters: [{ id: 10250, name: 'Lower Blackrock Spire' }, { id: 10255, name: 'Upper Blackrock Spire' }, { id: 3489, name: 'Khalith the Dreadspinner' }] }] } };
  if (query.includes('worldData')) return { worldData: { zone: { id: 1101, name: 'Barrow Deeps', encounters: [{ id: 1, name: 'Ala\'ro' }, { id: 2, name: 'Elder Minderel' }, { id: 3, name: 'The Wild King' }, { id: 9, name: 'Umbrinoth' }] } } };
  if (query.includes('reports(guildID')) return { reportData: { reports: { data: Object.values(logs).filter((r) => r.startTime >= variables.s).map(({ code, title, startTime, endTime, zone }) => ({ code, title, startTime, endTime, zone })) } } };
  const r = logs[variables.c];
  if (query.includes('deaths: table')) lastKillIds = variables.k;
  if (query.includes('deaths: table')) {
    const killIds = new Set(variables.k);
    const killed = r.fights.filter((f) => killIds.has(f.id));
    return { reportData: { report: {
      deaths: table([{ name: 'Randy', type: 'Hunter', killingBlow: { name: 'Void Bolt' } }, { name: 'Randy', type: 'Hunter', killingBlow: { name: 'Void Bolt' } }, { name: 'Randy', type: 'Hunter', killingBlow: { name: 'Void Bolt' } },
        { name: 'Boom', type: 'Rogue', killingBlow: { name: 'Flame Wave' } }, { name: 'Boom', type: 'Rogue', killingBlow: { name: 'Flame Wave' } }, { name: 'Wind', type: 'Mage', killingBlow: { name: 'Thorns' } }]),
      damage: table([{ name: 'Randy', type: 'Hunter', total: 900_000 }, { name: 'Boom', type: 'Rogue', total: 600_000 }, { name: 'Wind', type: 'Mage', total: 540_000 }, { name: 'Logan', type: 'Warrior', total: 300_000 }]),
      healing: table([{ name: 'Yumi', type: 'Shaman', total: 420_000 }]),
      // buffs at the pull: Boom has it all, Yumi flask+food, Wind an elixir only, Logan nothing (and the townie isn't checked)
      combatants: { data: killed.flatMap((f) => [[1, ['Battle Stance', 'Flask of the Titans', 'Elixir of the Mongoose', 'Well Fed']], [2, ['Distilled Wisdom', 'Well Fed', 'Well Fed XP Boost']], [3, ['Elixir of the Owl']], [4, ['Prayer of Fortitude']], [5, []]]
        .map(([src, names]) => ({ type: 'combatantinfo', fight: f.id, sourceID: src, auras: names.map((n) => ({ name: n })) }))) },
      rankings: { data: killed.map((f) => ({ fightID: f.id, encounter: { id: f.encounterID, name: f.name }, roles: {
        dps: { characters: [{ name: 'Randy', class: 'Hunter', spec: 'Marksmanship', rankPercent: 100, amount: 2000 }, { name: 'Boom', class: 'Rogue', spec: 'Combat', rankPercent: r.boomPct ?? 96.4, amount: 1000 }, { name: 'Wind', class: 'Mage', spec: 'Frost', rankPercent: 61, amount: 900 }] },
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
  chars.upsert('G1', 'u-boom', { name: 'Boom', cls: 'Rogue', spec: 'Combat', role: 'melee' }); // exact name
  chars.upsert('G1', 'u-wind', { name: 'Wind Wildhardt', cls: 'Mage', spec: 'Frost', role: 'ranged' }); // first name matches "Wind"
  const evId = raids.create({ guild_id: 'G1', channel_id: 'C1', title: 'Barrow Deeps', kind: 'barrow', start_ts: Math.floor((NOW - 30 * H) / 1000), duration_min: 180, leader_id: 'lead', size: 10, cap_tank: 2, cap_healer: 2, cap_dps: 6 });
  await reports.poll(w.client, NOW);
  assert.ok(state.get('wcl_seeded'));
  assert.strictEqual(cache.kills().length, 2, 'Ala\'ro (old) + Minderel (new)');
  assert.strictEqual(cache.kill(1).report_code, 'old1', 'first kill credited to the old log');
  let p = posts();
  assert.strictEqual(p.length, 1, 'first read: just the recap (kills from the first read are the baseline, no 🏆)');
  const recap = embed(p[0]);
  assert.ok(recap.title.startsWith('🧾 Barrow Deeps · '), recap.title);
  assert.ok(recap.url.endsWith('/reports/new1'));
  assert.ok(/\*\*2\/3 bosses\*\* · 2 wipes/.test(recap.description), recap.description);
  assert.ok(/^.*\n4 raiders \(\+1 pug\) · 3 deaths/.test(recap.description), 'our 4 + the pug noted; the townie isn\'t counted; the pug\'s deaths aren\'t ours');
  assert.ok(!JSON.stringify(recap).includes('Randy'), 'the pug is nowhere in the recap');
  assert.ok(new RegExp(`Bot event: \\*\\*Barrow Deeps\\*\\* \\(#${evId}\\)`).test(recap.description), 'linked to the bot event');
  const f = Object.fromEntries(recap.fields.map((x) => [x.name, x.value]));
  assert.ok(/✅ \*\*Ala'ro\*\* · 3:00/.test(f['🗡️ Bosses']));
  assert.ok(/✅ \*\*Elder Minderel\*\* · 5:00 · 2 pulls/.test(f['🗡️ Bosses']) && !/FIRST KILL/.test(f['🗡️ Bosses']), f['🗡️ Bosses']);
  assert.ok(/❌ The Wild King · best 22% · 1 pull/.test(f['🗡️ Bosses']));
  assert.ok(/🥇 <@u-boom> \(Boom\) · 1,000 dps/.test(f['💥 Damage (kills)']), f['💥 Damage (kills)']);
  assert.ok(/🥈 <@u-wind> \(Wind\)/.test(f['💥 Damage (kills)']) && /🥇 Yumi · 700 hps/.test(f['💚 Healing (kills)']), 'unmatched names stay plain');
  const cons = f['🧪 Consumables (at the pull)'];
  assert.ok(/Flask \*\*2\/4\*\* · Elixirs \*\*2\/4\*\* · Well Fed \*\*2\/4\*\*/.test(cons), cons);
  assert.ok(/🚫 No flask: <@u-wind> \(Wind\) 0\/2 · Logan 0\/2/.test(cons) && /🚫 No elixirs: Yumi 0\/2 · Logan 0\/2/.test(cons) && /🚫 Not fed: <@u-wind> \(Wind\) 0\/2 · Logan 0\/2/.test(cons), cons);
  assert.ok(/🔥 \*\*record\*\* \(was 4:00\)/.test(f['🗡️ Bosses']), 'Ala\'ro 3:00 beat the old log\'s 4:00');
  assert.ok(/🥇 Yumi · 700 hps/.test(f['💚 Healing (kills)']));
  assert.ok(/🟠 <@u-boom> \(Boom\) · \*\*96\*\*/.test(f['🎯 Best parses']), f['🎯 Best parses']);
  assert.ok(/Floor inspector: \*\*<@u-boom> \(Boom\)\*\* \(2\)/.test(f['🪦 Deaths']) && /Top killer: \*\*Flame Wave\*\* \(2\)/.test(f['🪦 Deaths']), f['🪦 Deaths']);

  // buttons under the recap: links to the log/guild, plus the bot's own guide + consumes for that raid
  const btn = (p) => p.components.flatMap((r) => (r.toJSON ? r.toJSON() : r).components);
  const rb = btn(p[0]);
  const byLabel = Object.fromEntries(rb.map((b) => [b.label, b]));
  assert.ok(byLabel['Full log'].url.endsWith('/reports/new1') && /type=damage-done/.test(byLabel.Damage.url) && /type=deaths/.test(byLabel.Deaths.url));
  assert.ok(byLabel['Guild page'].url.endsWith('/guild/id/844340'));
  assert.ok(!byLabel['Raid guide'] && !byLabel['My consumes'] && rb.every((b) => b.url), 'link buttons only');
  assert.ok(!byLabel['Raid post'], 'no button to a raid post that was never posted');

  // ---- a log that's still growing waits; once it settles it's posted ----
  addLog('live1', NOW + 10 * 60_000, [fight(1, 1, 'Ala\'ro', true, 60_000, 2), fight(2, 2, 'Elder Minderel', true, 300_000, 4), fight(3, 3, 'The Wild King', true, 700_000, 6)], { boomPct: 99.2 });
  logs.live1.endTime = NOW + 40 * 60_000;
  let t = NOW + 41 * 60_000;
  await reports.poll(w.client, t);
  assert.strictEqual(posts().length, 1, 'still going → not yet');
  logs.live1.endTime = NOW + 70 * 60_000; // it grew
  t += 11 * 60_000; await reports.poll(w.client, t);
  t += 11 * 60_000; await reports.poll(w.client, t);
  assert.strictEqual(posts().length, 1, 'grew recently → wait');
  t += 45 * 60_000; await reports.poll(w.client, t);
  p = posts();
  assert.strictEqual(p.length, 3, 'settled → recap + Wild King first kill (a real first, after the baseline)');
  assert.ok(/\*\*3\/3 bosses\*\* · 0 wipes/.test(embed(p[1]).description));
  assert.ok(/🏆 \*\*The Wild King\*\* · 6:00 · \*\*FIRST KILL!\*\*/.test(embed(p[1]).fields[0].value), embed(p[1]).fields[0].value);
  assert.ok(/✅ \*\*Ala'ro\*\* · 2:00 · 🔥 \*\*record\*\* \(was 3:00\)/.test(embed(p[1]).fields[0].value) && /Elder Minderel\*\* · 4:00 · 🔥 \*\*record\*\* \(was 5:00\)/.test(embed(p[1]).fields[0].value), embed(p[1]).fields[0].value);
  const shout = embed(p[2]);
  assert.strictEqual(shout.title, '🏆 FIRST KILL: The Wild King!');
  assert.ok(btn(p[2]).some((b) => b.label === 'Watch the kill' && /\/reports\/live1\?fight=3$/.test(b.url)));
  assert.ok(/after 1 pull/.test(shout.description) && /Boom · Logan · Wind · Yumi/.test(shout.description) && !/Townie/.test(shout.description));
  await reports.poll(w.client, t + 60 * 60_000);
  assert.strictEqual(posts().length, 3, 'never posted twice');

  // ---- a dungeon night: no x/34, no 🏆 spam, unfinished runs read "not finished" ----
  logs.dung1 = { code: 'dung1', title: 'Dungeons', startTime: NOW + 5 * H, endTime: NOW + 9 * H, zone: { id: 3000, name: 'Dungeons' },
    masterData: logs.new1.masterData,
    fights: [fight(1, 10250, 'Lower Blackrock Spire', true, 60_000, 20), fight(2, 3489, 'Khalith the Dreadspinner', false, 1_400_000, 2, 60.1),
      fight(3, 3489, 'Khalith the Dreadspinner', true, 1_600_000, 3), fight(4, 10255, 'Upper Blackrock Spire', false, 2_000_000, 22, 0)] };
  t = NOW + 11 * H; await reports.poll(w.client, t); // first seen now…
  t += 35 * 60_000; await reports.poll(w.client, t); // …settled 35 min later
  p = posts();
  assert.strictEqual(p.length, 4, 'one dungeon recap, no first-kill posts');
  const dr = embed(p[3]);
  assert.ok(!/Bot event/.test(dr.description), 'a dungeon night isn\'t linked to a raid event just because the times are close');
  assert.ok(dr.title.startsWith('🧾 Dungeons · ') && /\*\*2 cleared\*\* · 2 wipes/.test(dr.description), `${dr.title} ${dr.description}`);
  const dv = dr.fields.find((x) => x.name === '🗝️ Runs & bosses').value;
  assert.ok(/✅ \*\*Lower Blackrock Spire\*\* · 20:00/.test(dv) && /❌ Upper Blackrock Spire · not finished/.test(dv) && !/🏆/.test(dv), dv);

  // ---- weekly report ----
  const end = NOW + 2 * D; // covers new1 + live1
  wk = embed(await reports.weeklyMessage(w.client, end));
  const wf = Object.fromEntries(wk.fields.map((x) => [x.name, x.value]));
  assert.ok(/\*\*Barrow Deeps\*\* 3\/3 · 🆕 The Wild King ✅/.test(wf['🏰 Progression']), wf['🏰 Progression']);
  assert.ok(/\*\*3\*\* logged sessions · \*\*5\*\* raid boss kills · \*\*2\*\* dungeon clears · 4 wipes/.test(wk.description), wk.description);
  assert.strictEqual(reports._topKiller({ Melee: 9, 'Flame Wave': 2 })[0], 'Flame Wave', 'Melee only wins if nothing else killed anyone');
  assert.ok(/🗝️ Dungeons cleared: Lower Blackrock Spire · Khalith the Dreadspinner/.test(wk.description));
  assert.ok(!/Dungeons/.test(wf['🏰 Progression']), 'no dungeon progression line');
  assert.ok(/⏱️ Barrow Deeps full clear: \*\*/.test(wk.description));
  assert.ok(/Parse of the Week:\*\* <@u-boom> \(Boom\) · 🌸 \*\*99\*\*/.test(wf['🏅 Awards']), wf['🏅 Awards']);
  assert.ok(/Floor Inspector:\*\* <@u-boom> \(Boom\) · 6 deaths/.test(wf['🏅 Awards']));
  assert.ok(/🧪 \*\*Always Flasked:\*\* <@u-boom> \(Boom\) · Yumi/.test(wf['🏅 Awards']) && /🙈 \*\*Flask\? What Flask\?\*\* <@u-wind> \(Wind\) · flasked 0\//.test(wf['🏅 Awards']), wf['🏅 Awards']);
  assert.ok(/🔥 New records: \*\*Ala'ro\*\* 2:00 \(was 3:00\)/.test(wk.description), wk.description);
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
  assert.deepStrictEqual(btn(posts().at(-1)).map((b) => b.label).slice(0, 1), ['Guild page']);
  assert.ok(btn(posts().at(-1)).every((b) => b.url), 'weekly: link buttons only');

  // ---- /logs recap while a log is still going: "in progress" now, the final one automatically later ----
  for (const k of Object.keys(logs)) delete logs[k]; // only this one on the site now
  addLog('live2', Date.now() - 2 * H, [fight(1, 4, 'Onyxia', false, 60_000, 4, 35)], { zone: { id: 1102, name: 'Onyxia\'s Lair' } });
  logs.live2.endTime = Date.now() - 5 * 60_000; // last event 5 minutes ago
  let n = posts().length;
  let r0 = w.interaction('command', 'lead', { command: 'logs', sub: 'recap', opts: {}, admin: true });
  await handle(r0);
  assert.ok(/Posted the recap/.test(r0.text()), r0.text());
  const ip = embed(posts().at(-1));
  assert.ok(/· in progress$/.test(ip.title) && /final recap posts/.test(ip.footer.text), ip.title);
  assert.strictEqual(cache.report('live2').posted, 0, 'stays open for the final recap');
  logs.live2.fights.push(fight(2, 4, 'Onyxia', true, 600_000, 6));
  logs.live2.endTime = Date.now() + 10 * 60_000;
  state.set('wcl_last_poll', 0);
  await reports.poll(w.client, Date.now() + 15 * 60_000); // sees it grew
  assert.strictEqual(posts().length, n + 1, 'not settled yet');
  state.set('wcl_last_poll', 0);
  await reports.poll(w.client, Date.now() + 50 * 60_000);
  assert.strictEqual(posts().length, n + 3, 'final recap + Onyxia first kill');
  assert.ok(!/in progress/.test(embed(posts().at(-2)).title) && /🏆 \*\*Onyxia\*\*/.test(embed(posts().at(-2)).fields[0].value));
  assert.strictEqual(cache.report('live2').posted, 1);

  // ---- a night tagged "Dungeons" (LBRS first) that's really a raid: reads as the raid ----
  for (const k of Object.keys(logs)) delete logs[k];
  const mixAt = Date.now() + 3 * D;
  logs.mix1 = { code: 'mix1', title: 'Dungeons', startTime: mixAt, endTime: mixAt + 4 * H, zone: { id: 3000, name: 'Dungeons' }, masterData: { actors: [{ id: 1, name: 'Boom', subType: 'Rogue' }] },
    fights: [fight(1, 10250, 'Lower Blackrock Spire', true, 60_000, 20), fight(2, 1, 'Ala\'ro', true, 3_000_000, 3), fight(3, 2, 'Elder Minderel', false, 3_600_000, 2, 12), fight(4, 2, 'Elder Minderel', true, 4_000_000, 4)] };
  n = posts().length;
  state.set('wcl_last_poll', 0); await reports.poll(w.client, mixAt + 5 * H);
  state.set('wcl_last_poll', 0); await reports.poll(w.client, mixAt + 6 * H);
  assert.strictEqual(posts().length, n + 1);
  const mx = embed(posts().at(-1));
  assert.ok(mx.title.startsWith('🧾 Barrow Deeps · ') && /\*\*2\/3 bosses\*\* · 1 wipe/.test(mx.description), `${mx.title} | ${mx.description}`);
  assert.deepStrictEqual(mx.fields.slice(0, 2).map((x) => x.name), ['🗡️ Bosses', '🗝️ Dungeons too']);
  assert.ok(/Ala'ro/.test(mx.fields[0].value) && /Lower Blackrock Spire/.test(mx.fields[1].value) && !/Lower Blackrock/.test(mx.fields[0].value));
  assert.deepStrictEqual(lastKillIds, [2, 4], 'damage/healing from the raid kills only, not the LBRS run');
  assert.ok(mx.fields.some((x) => x.name === '💥 Damage (raid kills)'));

  // ---- a guildie's pug run (1 of us + 4 randoms) uploaded to the guild: no recap, no progression ----
  for (const k of Object.keys(logs)) delete logs[k];
  const pugAt = Date.now() + 5 * D;
  logs.pugrun = { code: 'pugrun', title: 'Onyxia pug', startTime: pugAt, endTime: pugAt + H, zone: { id: 1102, name: 'Onyxia\'s Lair' },
    masterData: { actors: [{ id: 1, name: 'Boom', subType: 'Rogue' }, ...[6, 7, 8, 9].map((id) => ({ id, name: `Rando${id}`, subType: 'Hunter' }))] },
    fights: [{ ...fight(1, 4, 'Onyxia', true, 60_000, 5), friendlyPlayers: [1, 6, 7, 8, 9] }] };
  const killsBefore = cache.kills().length;
  n = posts().length;
  state.set('wcl_last_poll', 0); await reports.poll(w.client, pugAt + 2 * H);
  state.set('wcl_last_poll', 0); await reports.poll(w.client, pugAt + 3 * H);
  assert.strictEqual(posts().length, n, 'mostly randoms → no recap');
  assert.strictEqual(cache.kills().length, killsBefore, '…and it doesn\'t count toward progression');
  assert.ok(JSON.parse(cache.report('pugrun').summary).notOurs);

  // ---- /logs ----
  let i = w.interaction('command', 'yumi', { command: 'logs', sub: 'status', opts: {} });
  await handle(i);
  assert.ok(/connected\*\* to \*\*peon\*\*/.test(i.text()) && /Read 7 log/.test(i.text()), i.text());
  i = w.interaction('command', 'yumi', { command: 'logs', sub: 'weekly', opts: { post: true } });
  await handle(i);
  assert.ok(/Only officers/.test(i.text()));
  i = w.interaction('command', 'lead', { command: 'logs', sub: 'weekly', opts: {}, admin: true });
  await handle(i);
  assert.ok(/Preview/.test(i.text()) && i.out.at(-1).embeds, 'preview is private');

  // ---- the optional boss (Umbrinoth): a full clear is still 3/3, and he's a bonus on top ----
  assert.deepStrictEqual(config.reports.optionalBosses, ['Umbrinoth']);
  for (const k of Object.keys(logs)) delete logs[k];
  const umAt = Date.now() + 20 * D;
  addLog('umb1', umAt, [fight(1, 1, 'Ala\'ro', true, 60_000, 4), fight(2, 2, 'Elder Minderel', true, 600_000, 5), fight(3, 3, 'The Wild King', true, 1_200_000, 6), fight(4, 9, 'Umbrinoth', true, 2_400_000, 8)]);
  n = posts().length;
  state.set('wcl_last_poll', 0); await reports.poll(w.client, umAt + 4 * H);
  state.set('wcl_last_poll', 0); await reports.poll(w.client, umAt + 5 * H);
  assert.strictEqual(posts().length, n + 2, 'recap + his first kill still gets a shoutout');
  const um = embed(posts().at(-2));
  assert.ok(/\*\*3\/3 bosses\*\* \+ Umbrinoth 😈 · 0 wipes/.test(um.description), um.description);
  assert.ok(/🏆 \*\*Umbrinoth\*\*/.test(um.fields[0].value) && embed(posts().at(-1)).title === '🏆 FIRST KILL: Umbrinoth!');
  const uw = embed(await reports.weeklyMessage(w.client, umAt + 2 * D));
  assert.ok(/\*\*Barrow Deeps\*\* 3\/3 \+ Umbrinoth 😈 · 🆕 Umbrinoth ✅/.test(uw.fields.find((x) => x.name === '🏰 Progression').value), uw.fields[0].value);
  assert.ok(/⏱️ Barrow Deeps full clear/.test(uw.description));
  // skipping a real boss and killing him instead isn't a full clear
  for (const k of Object.keys(logs)) delete logs[k];
  const um2 = umAt + 20 * D;
  addLog('umb2', um2, [fight(1, 1, 'Ala\'ro', true, 60_000, 4), fight(2, 2, 'Elder Minderel', true, 600_000, 5), fight(4, 9, 'Umbrinoth', true, 2_400_000, 9)]);
  state.set('wcl_last_poll', 0); await reports.poll(w.client, um2 + 4 * H);
  state.set('wcl_last_poll', 0); await reports.poll(w.client, um2 + 5 * H);
  assert.ok(/\*\*2\/3 bosses\*\* \+ Umbrinoth 😈/.test(embed(posts().at(-1)).description), embed(posts().at(-1)).description);
  assert.ok(!/full clear/.test(embed(await reports.weeklyMessage(w.client, um2 + 2 * D)).description));

  console.log('✅ #raid-reports work (history read, recaps, first kills, settling, weekly report, /logs)');
})().catch((e) => { console.error(e); process.exit(1); });
