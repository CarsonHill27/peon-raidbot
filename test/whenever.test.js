// "Whenever" posts: dungeons, raids and events with no time yet, just to gauge interest.
process.env.DB_PATH = ':memory:';
const assert = require('assert');
const { makeWorld } = require('./fake');
const { handle } = require('../src/handlers');
const { chars, raids, signups, settings } = require('../src/db');
const scheduler = require('../src/scheduler');
const { parseWhen, FLEX_DAYS } = require('../src/time');

const w = makeWorld();
const run = async (kind, user, spec) => { const i = w.interaction(kind, user, spec); await handle(i); return i; };
const cmd = (user, command, sub, opts = {}, extra = {}) => run('command', user, { command, sub, opts, ...extra });
const now = () => Math.floor(Date.now() / 1000);

(async () => {
  const G = 'G1';
  chars.upsert(G, 'carson', { name: 'Carson', cls: 'Paladin', spec: 'Holy', role: 'healer' });
  chars.upsert(G, 'logan', { name: 'Logan', cls: 'Mage', spec: 'Frost', role: 'ranged' });
  chars.upsert(G, 'zillux', { name: 'Zillux', cls: 'Warrior', spec: 'Protection', role: 'tank' });
  await cmd('carson', 'setup', 'events', { on: true }, { admin: true });
  await cmd('carson', 'setup', 'voice', { channel: 'VC1' }, { admin: true });
  await cmd('carson', 'setup', 'channels', { dungeons: 'dungeons', raids: 'raids', chat: 'lfg' }, { admin: true });

  // the words people use
  for (const word of ['whenever', 'Whenever!', 'tbd', 'TBA', 'anytime', 'any time', 'flexible', 'idk', '?']) assert.ok(parseWhen(word, { whenever: true }).flexible, word);
  assert.ok(parseWhen('whenever').error, 'only where the command allows it');
  assert.ok(!parseWhen('friday 8pm', { whenever: true }).flexible);

  // ---- /lfg whenever ----
  let i = await cmd('carson', 'lfg', null, { dungeon: 'Scholomance', when: 'whenever' });
  assert.ok(i.text().includes('whenever** interest check'), i.text());
  const run1 = raids.upcoming(G).find((r) => r.title === 'Scholomance');
  assert.ok(run1.flexible === 1 && run1.voice_channel_id === null && run1.event_id === null, 'no voice channel or Events entry yet');
  assert.ok(Math.abs(run1.start_ts - (now() + FLEX_DAYS * 86400)) < 5);
  const card = () => w.channel('dungeons').sent.find((m) => m.id === raids.get(run1.id).message_id).payload;
  let d = card().embeds[0].description;
  assert.ok(d.includes('🕓 Whenever — no time yet') && d.includes('the leader sets a time') && !d.includes('Starts <t:'), d);
  assert.ok(d.includes('interested'), 'counts read as interest');
  assert.strictEqual(card().components[1].components[0].label, 'Set a time');
  assert.ok(w.channel('lfg').sent.at(-1).payload.content.includes('is gauging interest in **Scholomance** — no time yet'));

  // people show interest
  i = await run('button', 'logan', { customId: `su:${run1.id}:confirmed` });
  // a character that never answered the professions question gets asked with the signup (the signup still counts)
  const ask = i.out.at(-1);
  assert.ok(ask.content.includes('Last step — Logan\'s professions?') && ask.components[0].components[0].custom_id.startsWith('rs:setup:'), JSON.stringify(ask));
  assert.ok(signups.get(run1.id, 'logan'));
  await run('select', 'logan', { customId: ask.components[0].components[0].custom_id, values: ['__none__'] });
  i = await run('button', 'logan', { customId: `su:${run1.id}:confirmed` });
  assert.ok(!JSON.stringify(i.out).includes('rs:setup:'), 'answered once, never asked again');
  await run('button', 'zillux', { customId: `su:${run1.id}:tentative` });
  assert.ok(signups.forRaid(run1.id).length === 3);

  // ---- nothing time-based happens to it ----
  await scheduler.tick(w.client);
  assert.strictEqual(raids.get(run1.id).status, 'open');
  assert.ok(!w.channel('lfg').sent.some((m) => (m.payload.content || '').startsWith('⏰')), 'no reminders');
  i = await cmd('carson', 'raid', 'list');
  assert.ok(i.out[0].embeds[0].description.includes('🕓 Whenever — gauging interest'));

  // ---- only the leader (or an officer) sets the time ----
  assert.ok((await run('button', 'logan', { customId: `when:${run1.id}` })).text().includes('Only <@carson>'));
  i = await run('button', 'carson', { customId: `when:${run1.id}` });
  assert.strictEqual(i.modal.custom_id, `whenm:${run1.id}`);
  assert.ok((await run('modal', 'carson', { customId: `whenm:${run1.id}`, fields: { when: 'the blue moon' } })).text().includes('Couldn\'t read'));
  assert.ok((await run('modal', 'carson', { customId: `whenm:${run1.id}`, fields: { when: 'tbd' } })).text().includes('already a "whenever" post'));
  i = await run('modal', 'carson', { customId: `whenm:${run1.id}`, fields: { when: 'tomorrow 8pm' } });
  const set = raids.get(run1.id);
  assert.ok(set.flexible === 0 && set.start_ts > now() && set.voice_channel_id === 'VC1', 'a time brings a voice channel');
  assert.ok(set.event_id, 'and an Events entry');
  const ping = i.out[0].content;
  assert.ok(ping.includes('📅 **Scholomance** is happening <t:') && ping.includes('<@logan>') && ping.includes('<@zillux>') && !ping.includes('<@carson>'), ping);
  d = card().embeds[0].description;
  assert.ok(d.includes(`**<t:${set.start_ts}:F>**`) && !d.includes('Whenever'));
  assert.ok(!card().components.flatMap((r) => r.components).some((b) => b.label === 'Set a time'));

  // ---- and back to whenever ----
  i = await cmd('carson', 'raid', 'reschedule', { raid: run1.id, when: 'whenever' });
  assert.ok(i.out[0].content.includes('back to gauging interest'));
  assert.ok(raids.get(run1.id).flexible === 1 && !raids.get(run1.id).voice_channel_id && !raids.get(run1.id).event_id);

  // ---- /raid create and /event too ----
  i = await cmd('carson', 'raid', 'create', { raid: 'onyxia', when: 'tbd', repeat: 7, deadline: 2, soft_reserves: 1 }, { admin: true });
  assert.ok(i.text().includes('interest check'), i.text());
  const mc = raids.upcoming(G).find((r) => r.kind === 'onyxia');
  assert.ok(mc.flexible && mc.repeat_days === 0 && mc.deadline_min === 0, 'nothing to repeat or close early without a time');
  const mcCard = w.channel('raids').sent.find((m) => m.id === mc.message_id).payload;
  assert.ok(mcCard.components[1].components.length <= 5 && mcCard.components[1].components[0].label === 'Set a time');
  i = await cmd('logan', 'event', null, { title: 'Gnomeregan transmog run', when: 'whenever' });
  assert.ok(i.text().includes('whenever** interest check'));
  const ev = raids.upcoming(G).find((r) => r.kind === 'casual');
  const evCard = w.channel('lfg').sent.find((m) => m.id === ev.message_id).payload;
  assert.ok(evCard.embeds[0].description.includes('the host sets a time') && evCard.components[1].components[0].label === 'Set a time');
  assert.strictEqual(raids.upcoming(G).at(-1).flexible, 1, 'whenever posts list after timed ones');

  // ---- an interest check nobody scheduled closes after two weeks, and the leader hears how it went ----
  w.dms.length = 0;
  const realNow = Date.now;
  Date.now = () => realNow() + (FLEX_DAYS * 86400 + 120) * 1000;
  await scheduler.tick(w.client);
  Date.now = realNow;
  assert.strictEqual(raids.get(mc.id).status, 'done');
  assert.ok(w.channel('raids').sent.find((m) => m.id === mc.message_id).payload.embeds[0].description.includes('Interest check — closed'));
  const note = w.dms.find((x) => x.id === 'carson' && x.content.includes("Onyxia's Lair"));
  assert.ok(note && note.content.includes('closed after two weeks'), JSON.stringify(w.dms));
  assert.ok(settings.get(G));

  // ---- "sunday whenever": the day is set, the time isn't ----
  const { dayName } = require('../src/time');
  i = await cmd('carson', 'raid', 'create', { raid: 'barrow', when: 'sunday whenever' }, { admin: true });
  assert.ok(i.text().includes('time TBD**'), i.text());
  const bd = raids.upcoming(G).find((r) => r.kind === 'barrow');
  assert.ok(bd.flexible === 1 && bd.flex_day && !bd.voice_channel_id && !bd.event_id);
  const sunday = dayName(bd.flex_day);
  assert.ok(sunday.startsWith('Sunday, '), sunday);
  assert.strictEqual(bd.start_ts, bd.flex_day + 86399, 'closes at the end of that day if no time is set');
  const bdCard = () => w.channel('raids').sent.find((m) => m.id === raids.get(bd.id).message_id).payload;
  assert.ok(bdCard().embeds[0].description.includes(`**🕓 ${sunday} — time TBD**`), bdCard().embeds[0].description);
  assert.ok(w.channel('lfg').sent.at(-1).payload.content.includes(`for **${sunday}** — time TBD`));
  i = await cmd('carson', 'raid', 'list');
  assert.ok(i.out[0].embeds[0].description.includes(`🕓 ${sunday} — time TBD`));
  await run('button', 'logan', { customId: `su:${bd.id}:confirmed` });
  i = await run('button', 'carson', { customId: `when:${bd.id}` });
  assert.ok(i.modal.components[0].components[0].placeholder.includes('"8pm" (Sunday)'));
  assert.ok((await run('modal', 'carson', { customId: `whenm:${bd.id}`, fields: { when: 'sunday tbd' } })).text().includes(`already set for ${sunday} with no time`));
  // just "8pm" = that Sunday at 8pm
  i = await run('modal', 'carson', { customId: `whenm:${bd.id}`, fields: { when: '8pm' } });
  const set8 = raids.get(bd.id);
  const { DateTime } = require('luxon');
  const at = DateTime.fromSeconds(set8.start_ts, { zone: require('../src/config').timezone });
  assert.ok(set8.flexible === 0 && !set8.flex_day && at.weekday === 7 && at.hour === 20, at.toISO());
  assert.ok(set8.voice_channel_id && i.out[0].content.includes('📅 **The Barrow Deeps** is happening') || i.out[0].content.includes('is happening <t:'), i.out[0].content);
  // and a "whenever" post can be narrowed to a day
  i = await cmd('carson', 'raid', 'reschedule', { raid: bd.id, when: 'whenever' });
  i = await cmd('carson', 'raid', 'reschedule', { raid: bd.id, when: 'friday tbd' });
  assert.ok(raids.get(bd.id).flex_day && dayName(raids.get(bd.id).flex_day).startsWith('Friday') && i.out[0].content.includes('time TBD'), JSON.stringify(i.out));
  // a day that's already over is refused
  assert.ok(parseWhen('monday whenever', { whenever: true, nowMs: Date.parse('2026-12-08T23:59:59-05:00') }).day, 'next monday is fine');
  // nobody set a time → it closes after that day, and the leader hears about it
  w.dms.length = 0;
  const realNow2 = Date.now;
  Date.now = () => (raids.get(bd.id).start_ts + 120) * 1000;
  await scheduler.tick(w.client);
  Date.now = realNow2;
  assert.strictEqual(raids.get(bd.id).status, 'done');
  assert.ok(w.dms.some((x) => x.id === 'carson' && x.content.includes('closed without a time')), JSON.stringify(w.dms.map((x) => x.content)));

  console.log('✅ "whenever" interest checks work start to finish');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
