// Offline checks for the roster rules, party builder, lockout weeks and time parsing. No Discord connection needed.
process.env.DB_PATH = ':memory:';
const assert = require('assert');
const { chars, raids, signups } = require('../src/db');
const roster = require('../src/roster');
const { raidMessage, groupsEmbed } = require('../src/view');
const { parseWhen, resetWeek } = require('../src/time');
const config = require('../src/config');

const G = 'g1';
const mk = (u, name, cls, spec, role) => chars.upsert(G, u, { name, cls, spec, role });
const base = { guild_id: G, channel_id: 'c', leader_id: 'lead', start_ts: 2e9 };
const raidId = raids.create({ ...base, kind: 'barrow', title: 'Barrow Deeps', size: 10, cap_tank: 2, cap_healer: 3, cap_dps: 5, notes: 'Bring fire res', repeat_days: 7 });
const raid = () => raids.get(raidId);
const status = (u) => signups.get(raidId, u)?.status;

// Every class/spec in config maps to real roles.
for (const [cls, c] of Object.entries(config.classes)) {
  assert.strictEqual(Object.keys(c.specs).length, 3, `${cls} has 3 specs`);
  for (const rolesFor of Object.values(c.specs)) assert.ok(rolesFor.length && rolesFor.every((r) => config.roles[r]));
}
for (const r of Object.values(config.raids)) assert.strictEqual(r.comp.tank + r.comp.healer + r.comp.dps, r.size);
for (const [n, c] of Object.entries(config.customComps)) assert.strictEqual(c.tank + c.healer + c.dps, Number(n));

// First char auto-main; second doesn't steal it.
const a = mk('u1', 'Bronzebeard', 'Warrior', 'Protection', 'tank');
mk('u1', 'Altie', 'Mage', 'Frost', 'ranged');
assert.strictEqual(chars.main(G, 'u1').name, 'Bronzebeard');

// Tanks: cap 2, third gets auto-benched.
const t2 = mk('u2', 'Bear', 'Druid', 'Feral', 'tank');
const t3 = mk('u3', 'Pally', 'Paladin', 'Protection', 'tank');
roster.signUp(raid(), 'u1', a, 'confirmed');
roster.signUp(raid(), 'u2', t2, 'late'); // late still takes a slot
const r3 = roster.signUp(raid(), 'u3', t3, 'confirmed');
assert.deepStrictEqual([r3.status, r3.autoBench], ['bench', true]);

// Re-clicking Sign Up keeps you confirmed (doesn't count yourself against the cap).
assert.strictEqual(roster.signUp(raid(), 'u1', a, 'confirmed').status, 'confirmed');

// Tank drops to tentative → benched tank auto-promotes.
const drop = roster.signUp(raid(), 'u2', t2, 'tentative');
assert.deepStrictEqual(drop.promoted, ['u3']);
assert.strictEqual(status('u3'), 'confirmed');

// Voluntary bench never gets auto-promoted.
const h = mk('u4', 'Heals', 'Priest', 'Holy', 'healer');
roster.signUp(raid(), 'u4', h, 'bench');
assert.strictEqual(status('u4'), 'bench');

// Locked raid: no auto-promotion.
raids.update(raidId, { status: 'locked' });
roster.signUp(raid(), 'u2', t2, 'confirmed'); // tank full → bench
roster.remove(raid(), 'u3');
assert.strictEqual(status('u2'), 'bench');
raids.update(raidId, { status: 'open' });
assert.deepStrictEqual(roster.promote(raid()), ['u2']);

// Officer force-add ignores caps.
const t5 = mk('u5', 'Tankthree', 'Warrior', 'Protection', 'tank');
roster.signUp(raid(), 'u5', t5, 'confirmed', { force: true });
assert.strictEqual(status('u5'), 'confirmed');

// Deleting a character keeps the signup, just with no char.
chars.remove(G, 'u5', t5.id);
assert.strictEqual(signups.get(raidId, 'u5').char_id, null);

// Party builder on a full 40-man.
const classes = [['tank', 4], ['healer', 10], ['melee', 12], ['ranged', 14]];
const players = classes.flatMap(([role, n]) => Array.from({ length: n }, (_, k) => ({ role, name: `${role}${k}` })));
const groups = roster.buildGroups(players);
assert.strictEqual(groups.length, 8);
assert.ok(groups.every((g) => g.length === 5));
assert.ok(groups.every((g) => g.some((p) => p.role === 'healer')), 'every group has a healer');
assert.ok(groups[0].some((p) => p.role === 'tank') && groups[0].some((p) => p.role === 'melee'));
assert.ok(groups[7].every((p) => p.role !== 'melee'), 'last group is ranged/healers');
assert.strictEqual(roster.buildGroups([]).length, 1);
// Pinned players stay where an officer put them, and nobody is lost.
const pinned = players.map((p, k) => (k === 39 ? { ...p, group_no: 1 } : k === 0 ? { ...p, group_no: 8 } : p));
const pg = roster.buildGroups(pinned);
assert.ok(pg[0].some((p) => p.name === 'ranged13') && pg[7].some((p) => p.name === 'tank0'));
assert.strictEqual(pg.flat().length, 40);
assert.ok(pg.every((g) => g.length <= 5));
// Six people pinned to one group: the sixth overflows instead of vanishing.
assert.strictEqual(roster.buildGroups(Array.from({ length: 6 }, (_, k) => ({ role: 'melee', name: `m${k}`, group_no: 1 }))).flat().length, 6);

// Embeds render and stay under Discord limits even with a stuffed 40-man and long notes.
const big = raids.create({ ...base, kind: 'onyxia', title: "Onyxia's Lair", size: 40, cap_tank: 4, cap_healer: 10, cap_dps: 26, notes: 'x'.repeat(500), sr_count: 2 });
for (let k = 0; k < 120; k++) {
  const [cls, spec, role] = [['Warrior', 'Protection', 'tank'], ['Priest', 'Holy', 'healer'], ['Rogue', 'Combat', 'melee'], ['Mage', 'Fire', 'ranged']][k % 4];
  const c = mk(`p${k}`, `Player${k}longername`, cls, spec, role);
  roster.signUp(raids.get(big), `p${k}`, c, k % 7 === 0 ? 'tentative' : k % 5 === 0 ? 'late' : 'confirmed');
  signups.setNote(big, `p${k}`, 'a fairly long note about being late tonight');
}
const m = raidMessage(raids.get(big));
const e = m.embeds[0].toJSON();
const len = e.title.length + e.description.length + (e.footer?.text.length || 0) + e.fields.reduce((n, f) => n + f.name.length + f.value.length, 0);
assert.ok(len <= 6000, `embed too long: ${len}`);
assert.ok(e.fields.every((f) => f.value.length <= 1024));
assert.ok(e.description.includes('🔑'), 'attunement legend shows for Onyxia');
assert.strictEqual(m.components.length, 3, 'raids get a third row: Raid guide + My consumes');
assert.strictEqual(m.components[0].components.length, 5);
assert.deepStrictEqual(m.components[2].components.map((b) => b.data.label), ['Raid guide', 'My consumes', 'Shopping list', 'Guest pass']);
groupsEmbed(raids.get(big)).toJSON();
raids.update(big, { status: 'done' });
assert.strictEqual(raidMessage(raids.get(big)).components.length, 0);

// Repeat path: create() accepts a spread raid row and starts clean.
const copy = raids.create({ ...raid(), start_ts: raid().start_ts + 604800 });
assert.strictEqual(raids.get(copy).title, 'Barrow Deeps');
assert.strictEqual(raids.get(copy).status, 'open');
assert.strictEqual(raids.get(copy).message_id, null);

// Time parsing in Eastern no matter the machine clock. "Now" = Wed Nov 11 2026 1:57am ET.
const NOW = Date.UTC(2026, 10, 11, 6, 57);
const p = (s, o = {}) => parseWhen(s, { zone: 'America/New_York', nowMs: NOW, ...o });
assert.strictEqual(p('12/9 8pm').ts, Date.UTC(2026, 11, 10, 1, 0) / 1000);     // Dec 9 8pm EST
assert.strictEqual(p('thursday 8:30pm').ts, Date.UTC(2026, 10, 13, 1, 30) / 1000); // Thu Nov 12 8:30pm EST
assert.strictEqual(p('tomorrow 9pm').ts, Date.UTC(2026, 10, 13, 2, 0) / 1000);   // Nov 12 9pm
assert.ok(p('thursday').error);
assert.ok(p('banana').error);
assert.ok(!p('now').error);
assert.ok(p('11/1 8pm').ts > NOW / 1000, 'past dates roll forward');
// No am/pm means evening: "7:15" typed at 1:57am is 7:15 PM today, not 7:15 AM.
assert.strictEqual(p('7:15').ts, Date.UTC(2026, 10, 12, 0, 15) / 1000);
assert.ok(p('thursday 8').error, 'a bare number with no colon still asks for a proper time');
assert.strictEqual(p('12/9 7:30').ts, Date.UTC(2026, 11, 10, 0, 30) / 1000);
assert.strictEqual(p('7:15am').ts, Date.UTC(2026, 10, 11, 12, 15) / 1000, 'explicit am is respected');
assert.strictEqual(p('19:15').ts, Date.UTC(2026, 10, 12, 0, 15) / 1000, '24-hour time is left alone');
assert.strictEqual(p('07:15').ts, Date.UTC(2026, 10, 11, 12, 15) / 1000, 'leading zero = 24-hour style');
assert.strictEqual(p('in 2 hours').ts, NOW / 1000 + 7200);
// 7:15 typed at 9pm → tomorrow evening.
assert.strictEqual(parseWhen('7:15', { zone: 'America/New_York', nowMs: Date.UTC(2026, 10, 12, 2, 0) }).ts, Date.UTC(2026, 10, 13, 0, 15) / 1000);
// Date-only parsing for /away: start of day, end of day.
assert.strictEqual(p('today', { needTime: false }).ts, Date.UTC(2026, 10, 11, 5, 0) / 1000);
assert.strictEqual(p('12/20', { needTime: false, endOfDay: true }).ts, Math.floor(Date.UTC(2026, 11, 21, 4, 59, 59) / 1000));

// Lockout week: Tuesday 10am ET reset. Wed Dec 9 8pm and Mon Dec 14 8pm share a week; Tue Dec 15 8pm doesn't.
const wk = (s) => resetWeek(p(s).ts, 'America/New_York', { weekday: 2, hour: 10 }).start;
assert.strictEqual(wk('12/9 8pm'), wk('12/14 8pm'));
assert.notStrictEqual(wk('12/9 8pm'), wk('12/15 8pm'));
assert.strictEqual(wk('12/15 9am'), wk('12/9 8pm'), 'before the reset hour still counts as last week');
assert.strictEqual(wk('12/9 8pm'), Date.UTC(2026, 11, 8, 15, 0) / 1000);

console.log('✅ all logic checks passed');

// Slash command definitions obey Discord's rules (these are what a failed "npm run deploy" would complain about).
(function checkCommands() {
  const commands = require('../src/commands');
  const walk = (node, path) => {
    assert.ok(/^[-_\p{L}\p{N}]{1,32}$/u.test(node.name) && node.name === node.name.toLowerCase(), `bad name ${path}`);
    assert.ok(node.description.length >= 1 && node.description.length <= 100, `description length at ${path}: ${node.description.length}`);
    const opts = node.options || [];
    assert.ok(opts.length <= 25, `too many options at ${path}`);
    let seenOptional = false;
    for (const o of opts) {
      if (o.type > 2) { // a real option, not a subcommand
        if (o.required) assert.ok(!seenOptional, `required option after optional at ${path}.${o.name}`); else seenOptional = true;
        assert.ok(!(o.choices && o.autocomplete), `choices + autocomplete at ${path}.${o.name}`);
        assert.ok((o.choices || []).length <= 25);
        for (const c of o.choices || []) assert.ok(c.name.length <= 100);
      }
      walk(o, `${path}.${o.name}`);
    }
  };
  commands.forEach((c) => walk(c, c.name));
  assert.ok(JSON.stringify(commands).length < 60000);
})();
console.log('✅ command definitions look valid');
