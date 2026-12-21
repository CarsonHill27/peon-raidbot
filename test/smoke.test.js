// Plays through a whole guild week against a pretend Discord: every command, button, menu and pop-up.
process.env.DB_PATH = ':memory:';
process.env.TIMEZONE = 'America/New_York';
const assert = require('assert');
const { makeWorld } = require('./fake');
const { handle } = require('../src/handlers');
const { db, chars, raids, signups, reserves, attendance, dkp, settings, loot } = require('../src/db');
const scheduler = require('../src/scheduler');
const commands = require('../src/commands');

const w = makeWorld();
const run = async (kind, user, spec) => { const i = w.interaction(kind, user, spec); await handle(i); return i; };
const cmd = (user, command, sub, opts = {}, extra = {}) => run('command', user, { command, sub, opts, ...extra });
const officer = (command, sub, opts = {}, extra = {}) => cmd('lead', command, sub, opts, { admin: true, ...extra });
const press = (user, customId) => {
  const r = raids.get(Number(customId.split(':')[1]));
  const message = r?.message_id ? w.channel(r.channel_id).sent.find((m) => m.id === r.message_id) : undefined;
  return run('button', user, { customId, message });
};
const status = (raidId, u) => signups.get(raidId, u)?.status;
const card = (raid) => w.channel(raid.channel_id).sent.find((m) => m.id === raid.message_id).payload;
const now = () => Math.floor(Date.now() / 1000);

(async () => {
  // ---- every slash command and option in commands.js has a handler path we exercise below ----
  assert.strictEqual(commands.length, 19);
  assert.ok(!commands.some((c) => c.name === 'dkp' || c.name === 'attendance'), 'DKP and attendance hidden for a small guild');

  // ---- setup ----
  await officer('setup', 'roles');
  assert.ok(w.guild.roles.cache.some((r) => r.name === 'Raider') && w.guild.roles.cache.some((r) => r.name === 'Shaman'));
  await officer('setup', 'officer', { role: 'R_OFFICER' });
  await officer('setup', 'calendar', { channel: 'calendar' });
  assert.strictEqual(w.channel('calendar').sent.length, 1);
  await officer('setup', 'log', { channel: 'log' });
  assert.ok((await officer('setup', 'reminders', { minutes: 'banana' })).text().includes('whole minutes'));
  await officer('setup', 'reminders', { minutes: '60, 15', dms: true });
  await officer('setup', 'events', { on: true });
  await officer('setup', 'dkp', { points: 10 });
  assert.ok((await officer('setup', 'show')).text().includes('60, 15 minutes'));

  // ---- characters ----
  let i = await cmd('lead', 'char', 'add', { name: 'peonlord', class: 'Warrior', spec: 'Protection' });
  assert.ok(i.text().includes('Peonlord'));
  assert.ok(w.user('lead').member.roles.cache.some((r) => r.name === 'Tank'), 'main gets Discord role tags');
  i = await cmd('lead', 'char', 'add', { name: 'Bearbro', class: 'Druid', spec: 'Feral' });
  assert.strictEqual(chars.byName('G1', 'lead', 'bearbro').role, 'tank');
  assert.ok(i.text().includes('can also be Melee'));
  await cmd('lead', 'char', 'add', { name: 'Bearbro', class: 'Druid', spec: 'Feral', role: 'melee' });
  assert.strictEqual(chars.byName('G1', 'lead', 'bearbro').role, 'melee');
  i = await cmd('lead', 'char', 'add', { name: 'Xyla', class: 'Mage', spec: 'Fire', role: 'tank' });
  assert.ok(i.text().includes('can be: Ranged'));
  i = await cmd('lead', 'char', 'add', { name: 'Xyla', class: 'Mage', spec: 'Holy' });
  assert.ok(i.text().includes("isn't a Mage spec"));
  await cmd('lead', 'char', 'list');
  // names with spaces
  i = await cmd('spacey', 'char', 'add', { name: '  bianca   davri ', class: 'Paladin', spec: 'Holy' });
  assert.ok(i.text().includes('**Bianca Davri**'));
  assert.strictEqual(chars.main('G1', 'spacey').name, 'Bianca Davri');
  assert.ok((await cmd('spacey', 'char', 'add', { name: 'Bad<@123>', class: 'Paladin', spec: 'Holy' })).text().includes('only use letters'));
  assert.ok((await cmd('spacey', 'char', 'add', { name: 'B', class: 'Paladin', spec: 'Holy' })).text().includes('too short'));
  i = await run('autocomplete', 'spacey', { command: 'char', sub: 'main', focused: 'name', opts: { name: 'bianca d' } });
  assert.strictEqual(i.out[0].list[0].value, 'Bianca Davri');
  await cmd('spacey', 'char', 'main', { name: 'Bianca Davri' });
  await cmd('spacey', 'char', 'remove', { name: 'bianca davri' });
  assert.strictEqual(chars.main('G1', 'spacey'), undefined);
  await cmd('lead', 'char', 'list', { user: 'nobody' });
  await cmd('lead', 'char', 'main', { name: 'Bearbro' });
  assert.ok(w.user('lead').member.roles.cache.some((r) => r.name === 'Melee') && !w.user('lead').member.roles.cache.some((r) => r.name === 'Tank'));
  await cmd('lead', 'char', 'main', { name: 'Peonlord' });
  await cmd('lead', 'char', 'attune', { name: 'Peonlord', attunement: 'onyxia' });
  assert.strictEqual(chars.byName('G1', 'lead', 'Peonlord').attunes, 'onyxia');

  // autocomplete
  i = await run('autocomplete', 'lead', { command: 'char', sub: 'add', focused: 'spec', opts: { class: 'Shaman', spec: 'enh' } });
  assert.deepStrictEqual(i.out[0].list.map((x) => x.value), ['Enhancement']);
  i = await run('autocomplete', 'lead', { command: 'lfg', focused: 'dungeon', opts: { dungeon: 'black' } });
  assert.strictEqual(i.out[0].list.length, 4);
  i = await run('autocomplete', 'lead', { command: 'char', sub: 'main', focused: 'name', opts: { name: '' } });
  assert.strictEqual(i.out[0].list.length, 2);

  // ---- personal timezone: a Pacific officer typing "8pm" means 8pm Pacific ----
  w.user('west', { admin: true });
  i = await run('autocomplete', 'west', { command: 'me', sub: 'timezone', focused: 'zone', opts: { zone: 'los ang' } });
  assert.deepStrictEqual(i.out[0].list.map((x) => x.value), ['America/Los_Angeles']);
  assert.ok((await cmd('west', 'me', 'timezone', { zone: 'Narnia/Lamppost' })).text().includes("don't know"));
  await cmd('west', 'me', 'timezone', { zone: 'America/Los_Angeles' });
  // a date a few days out, so this never goes stale (it used to say 12/20)
  const soonDay = require('luxon').DateTime.now().setZone('America/New_York').plus({ days: 4 }).toFormat('M/d');
  await cmd('west', 'raid', 'create', { raid: 'custom', when: `${soonDay} 8pm`, title: 'West coast test' }, { admin: true });
  await officer('raid', 'create', { raid: 'custom', when: `${soonDay} 8pm`, title: 'East coast test' });
  const tzTest = (t) => raids.upcoming('G1').find((r) => r.title === t);
  assert.strictEqual(tzTest('West coast test').start_ts - tzTest('East coast test').start_ts, 3 * 3600);
  i = await run('autocomplete', 'west', { command: 'raid', sub: 'lock', focused: 'raid', opts: { raid: 'west' } });
  assert.ok(/8:00 PM P[SD]T/.test(i.out[0].list[0].name), i.out[0].list[0].name);
  i = await run('autocomplete', 'lead', { command: 'raid', sub: 'lock', focused: 'raid', opts: { raid: 'west' } });
  assert.ok(/11:00 PM E[SD]T/.test(i.out[0].list[0].name));
  await officer('raid', 'cancel', { raid: tzTest('West coast test').id });
  await officer('raid', 'cancel', { raid: tzTest('East coast test').id });

  // ---- raid create ----
  i = await cmd('pleb', 'raid', 'create', { raid: 'barrow', when: 'tomorrow 8pm' });
  assert.ok(i.text().includes('Only officers'));
  i = await officer('raid', 'create', { raid: 'barrow', when: 'the blue moon' });
  assert.ok(i.text().includes("Couldn't read"));
  i = await officer('raid', 'create', {
    raid: 'barrow', when: 'tomorrow 8pm', notes: 'Bring pots', repeat: 7, mention: 'R_RAIDER', deadline: 2, soft_reserves: 2, thread: true, hours: 2.5,
  });
  let raid = raids.upcoming('G1').find((r) => r.kind === 'barrow');
  assert.ok(raid.message_id && raid.thread_id && raid.event_id, 'post, thread and Discord event exist');
  assert.strictEqual(raid.duration_min, 150);
  assert.strictEqual(card(raid).content, '<@&R_RAIDER> — new signup is up!');
  assert.strictEqual(card(raid).components.length, 3, 'signup row, extras row, raid prep row');
  assert.strictEqual(card(raid).components[1].components.length, 5, 'Character, Note, Soft Reserve, Quests, Remove me');
  assert.strictEqual(w.guild.events.length, 1);
  const B = raid.id;

  // ---- signups via buttons ----
  await press('lead', `su:${B}:confirmed`);
  assert.strictEqual(status(B, 'lead'), 'confirmed');

  // brand-new player: class → spec → name pop-up
  i = await press('newbie', `su:${B}:confirmed`);
  assert.strictEqual(i.out[0].components[0].components[0].options.length, 9);
  i = await run('select', 'newbie', { customId: `qc:${B}:confirmed`, values: ['Druid'] });
  const specOpts = i.out[0].components[0].components[0].options.map((o) => o.value);
  assert.ok(specOpts.includes('Feral|tank') && specOpts.includes('Feral|melee') && specOpts.length === 4);
  i = await run('select', 'newbie', { customId: `qs:${B}:confirmed:Druid`, values: ['Feral|tank'] });
  assert.ok(i.modal && i.modal.custom_id === `qn:${B}:confirmed:Druid:Feral:tank`);
  i = await run('modal', 'newbie', { customId: i.modal.custom_id, fields: { name: 'totemtank' } });
  assert.strictEqual(status(B, 'newbie'), 'confirmed');
  assert.strictEqual(chars.main('G1', 'newbie').name, 'Totemtank');
  assert.ok(i.out[0].components[0].components[0].custom_id.startsWith('rs:setup:'), 'first signup finishes with the professions step');
  assert.ok(i.text().includes('soft reserves'), 'SR nudge shown');

  // third tank → auto bench (cap 2)
  await cmd('t3', 'char', 'add', { name: 'Shieldy', class: 'Paladin', spec: 'Protection' });
  i = await press('t3', `su:${B}:confirmed`);
  assert.strictEqual(status(B, 't3'), 'bench');
  assert.ok(i.text().includes('bench'));

  // fill out healers + dps
  const mk = async (u, name, cls, spec, st = 'confirmed') => { await cmd(u, 'char', 'add', { name, class: cls, spec }); return press(u, `su:${B}:${st}`); };
  await mk('h1', 'Healone', 'Priest', 'Holy');
  await mk('h2', 'Healtwo', 'Druid', 'Restoration', 'late');
  await mk('d1', 'Stabby', 'Rogue', 'Combat');
  await mk('d2', 'Pewpew', 'Mage', 'Frost', 'tentative');
  await mk('d3', 'Dots', 'Warlock', 'Affliction', 'absent');
  assert.strictEqual(status(B, 'h2'), 'late');
  i = await press('ghost', `su:${B}:absent`); // absent needs no character
  assert.strictEqual(status(B, 'ghost'), 'absent');

  // late player flips back to on-time without losing their place
  const before = signups.get(B, 'h2').signed_at;
  await press('h2', `su:${B}:confirmed`);
  assert.strictEqual(signups.get(B, 'h2').signed_at, before);

  // character swap
  i = await press('lead', `swap:${B}`);
  assert.strictEqual(i.out[0].components[0].components[0].options.length, 2);
  const bear = chars.byName('G1', 'lead', 'Bearbro');
  i = await run('select', 'lead', { customId: `pick:${B}`, values: [String(bear.id)] });
  assert.strictEqual(signups.get(B, 'lead').char_id, bear.id);
  assert.strictEqual(status(B, 't3'), 'confirmed', 'benched tank auto-promoted when the leader swapped to melee');
  assert.ok(w.channel(raid.thread_id).sent.some((m) => m.payload.content.includes('moved off the bench')));

  // notes
  i = await press('d1', `note:${B}`);
  assert.ok(i.modal);
  i = await run('modal', 'd1', { customId: `notem:${B}`, fields: { note: 'might be 10 late' } });
  assert.strictEqual(signups.get(B, 'd1').note, 'might be 10 late');
  assert.ok(JSON.stringify(card(raids.get(B))).includes('might be 10 late'));
  assert.ok((await press('stranger', `note:${B}`)).text().includes('Pick a signup option first'));

  // soft reserves
  i = await press('d1', `sr:${B}`);
  assert.strictEqual(i.modal.components.length, 2);
  await run('modal', 'd1', { customId: `srm:${B}`, fields: { item0: 'Blade of the Barrow', item1: '' } });
  await run('modal', 'h1', { customId: `srm:${B}`, fields: { item0: 'blade of the barrow', item1: 'Warden Robes' } });
  assert.strictEqual(reserves.forRaid(B).length, 3);
  assert.ok((await press('d3', `sr:${B}`)).text().includes('Sign up first'));
  i = await cmd('d1', 'sr', 'list', { raid: B });
  assert.ok(i.out[0].embeds[0].description.includes('×2'), 'same item grouped regardless of capitals');
  assert.ok(JSON.stringify(card(raids.get(B))).includes('2 in so far'));

  // ---- notes: multi-line and markdown-looking text stays on one tidy line ----
  await run('modal', 'h1', { customId: `notem:${B}`, fields: { note: 'line one\n\nline *two* _x_' } });
  const noteCard = JSON.stringify(card(raids.get(B)));
  assert.ok(noteCard.includes('line one line \\\\*two\\\\* \\\\_x\\\\_'), 'note flattened and escaped');
  assert.ok(card(raids.get(B)).embeds[0].author.name.startsWith('Raid · '), 'card says what kind of event it is');
  assert.strictEqual(card(raids.get(B)).embeds[0].color, 0xe74c3c, 'open raids are red');
  await run('modal', 'h1', { customId: `notem:${B}`, fields: { note: '' } });

  // ---- officer tools ----
  await officer('raid', 'list');
  await cmd('d1', 'me', 'raids');
  i = await officer('raid', 'missing', { raid: B });
  assert.ok(i.text().includes("Everyone") || i.text().includes("haven't answered"));
  await officer('raid', 'groups', { raid: B });
  i = await officer('raid', 'group', { raid: B, user: 'd1', number: 2 });
  assert.ok(i.out[0].embeds[0].fields[1].value.includes('Stabby'));
  await officer('raid', 'group', { raid: B, user: 'd1', number: 0 });
  await officer('raid', 'edit', { raid: B, title: 'Barrow Deeps — farm', tanks: 3, notes: 'New notes' });
  assert.strictEqual(raids.get(B).size, 11);
  assert.ok((await officer('raid', 'edit', { raid: B })).text().includes('Nothing to change'));
  await officer('raid', 'add', { raid: B, user: 'd2', as: 'confirmed' });
  assert.strictEqual(status(B, 'd2'), 'confirmed');
  await officer('raid', 'add', { raid: B, user: 'nochar', as: 'absent' });
  assert.ok((await officer('raid', 'add', { raid: B, user: 'nochar2' })).text().includes('no characters'));
  await officer('raid', 'remove', { raid: B, user: 'nochar' });
  i = await officer('raid', 'ping', { raid: B });
  assert.ok(i.out[0].content.includes('<@d1>'));
  await officer('raid', 'ping', { raid: B, who: 'signed', message: 'pots!' });
  await cmd('lurker', 'char', 'add', { name: 'Lurks', class: 'Hunter', spec: 'Survival' });
  i = await officer('raid', 'ping', { raid: B, who: 'missing' });
  assert.ok(i.out[0].content.includes('<@lurker>'));
  i = await officer('raid', 'export', { raid: B });
  assert.ok(i.out[0].content.includes('/invite Stabby') && i.out[0].files.length === 1);
  i = await cmd('pleb', 'raid', 'lock', { raid: B });
  assert.ok(i.text().includes('Only officers'));
  i = await cmd('offi', 'raid', 'lock', { raid: B }, { }); // officer by role
  w.user('offi').member.roles.cache.set('R_OFFICER', { id: 'R_OFFICER' });
  await cmd('offi', 'raid', 'lock', { raid: B });
  assert.strictEqual(raids.get(B).status, 'locked');
  assert.ok((await press('d2', `su:${B}:tentative`)).text().includes('locked'));
  await press('d2', `su:${B}:absent`);
  assert.strictEqual(status(B, 'd2'), 'absent', 'absent still allowed while locked');
  assert.ok((await press('d1', `sr:${B}`)).text().includes('locked'));
  await officer('raid', 'unlock', { raid: B });
  await press('d2', `leave:${B}`);
  assert.strictEqual(status(B, 'd2'), undefined);
  i = await officer('raid', 'reschedule', { raid: B, when: 'tomorrow 9pm' });
  assert.ok(i.out[0].content.includes('moved to'));
  await officer('sr', 'clear', { raid: B, user: 'h1' });
  assert.strictEqual(reserves.forRaid(B).length, 1);

  // ---- channel routing: signups land in recruitment channels, the LFG chat gets a heads-up ----
  i = await officer('setup', 'channels', { raids: 'raid-recruitment', dungeons: 'dungeon-recruitment', chat: 'lfg-chat' });
  assert.ok(i.text().includes('<#raid-recruitment>') && i.text().includes('<#lfg-chat>'));
  i = await cmd('d1', 'lfg', null, { dungeon: 'Maraudon', when: 'in 8 days at 8pm' }, { channelId: 'lfg-chat' });
  const routed = raids.upcoming('G1').find((r) => r.title === 'Maraudon');
  assert.strictEqual(routed.channel_id, 'dungeon-recruitment');
  assert.ok(w.channel('dungeon-recruitment').sent.some((m) => m.id === routed.message_id));
  const headsUp = w.channel('lfg-chat').sent.at(-1).payload;
  assert.ok(headsUp.content.includes('putting together **Maraudon**') && headsUp.components[0].components[0].url.includes(`/dungeon-recruitment/${routed.message_id}`));
  assert.ok(i.text().includes('<#dungeon-recruitment>'));
  await officer('raid', 'create', { raid: 'custom', when: 'in 8 days at 8pm', title: 'Routed raid' }, { channelId: 'lfg-chat' });
  const routedRaid = raids.upcoming('G1').find((r) => r.title === 'Routed raid');
  assert.strictEqual(routedRaid.channel_id, 'raid-recruitment');
  await officer('raid', 'create', { raid: 'custom', when: 'in 8 days at 8pm', title: 'Hand-placed raid', channel: 'officers' });
  assert.strictEqual(raids.upcoming('G1').find((r) => r.title === 'Hand-placed raid').channel_id, 'officers', 'an explicit channel still wins');
  // quest sheet from the button goes to the chat channel, once
  const routedMsg = w.channel('dungeon-recruitment').sent.find((m) => m.id === routed.message_id);
  i = await run('button', 'h2', { customId: `q:${routed.id}`, message: routedMsg, channelId: 'dungeon-recruitment' });
  assert.ok(i.out[0].flags && i.text().includes('<#lfg-chat>'));
  assert.ok(w.channel('lfg-chat').sent.at(-1).payload.embeds[0].title.includes('Maraudon'));
  i = await run('button', 'h1', { customId: `q:${routed.id}`, message: routedMsg, channelId: 'dungeon-recruitment' });
  assert.ok(i.text().includes('already posted') && i.text().includes('/lfg-chat/'));
  // bench call-ups go to the chat too
  const chatCount = w.channel('lfg-chat').sent.length;
  await run('button', 'lead', { customId: `su:${routed.id}:confirmed`, message: routedMsg, channelId: 'dungeon-recruitment' }); // lead is on Bearbro (melee)
  for (const r of raids.upcoming('G1').filter((x) => ['Maraudon', 'Routed raid', 'Hand-placed raid'].includes(x.title))) await officer('raid', 'cancel', { raid: r.id });
  assert.ok(w.channel('lfg-chat').sent.length >= chatCount);
  await officer('setup', 'channels', { reset: true });
  assert.strictEqual(settings.get('G1').raid_channel_id, null);

  // ---- only admins touch channels: officers and members are turned away ----
  assert.ok((await cmd('offi', 'setup', 'voice', { channel: 'VCX' })).text().includes('Only server admins'));
  assert.ok((await cmd('offi', 'setup', 'channels', { chat: 'somewhere' })).text().includes('Only server admins'));
  assert.ok((await cmd('pleb', 'setup', 'show')).text().includes('Only server admins'));
  assert.strictEqual(settings.get('G1').chat_channel_id, null);
  assert.ok((await cmd('offi', 'raid', 'create', { raid: 'custom', when: 'in 9 days at 8pm', title: 'Sneaky', voice: 'VCX' })).text().includes('Only server admins'));
  assert.ok((await cmd('offi', 'raid', 'create', { raid: 'custom', when: 'in 9 days at 8pm', title: 'Sneaky', channel: 'officers' })).text().includes('Only server admins'));
  assert.ok(!raids.upcoming('G1').some((r) => r.title === 'Sneaky'));
  await cmd('offi', 'raid', 'create', { raid: 'custom', when: 'in 9 days at 6am', title: 'Officer raid' }); // officers can still post normally
  const offRaid = raids.upcoming('G1').find((r) => r.title === 'Officer raid');
  assert.ok(offRaid);
  assert.ok((await cmd('offi', 'raid', 'edit', { raid: offRaid.id, voice: 'VCX' })).text().includes('Only server admins'));
  await cmd('offi', 'raid', 'cancel', { raid: offRaid.id });

  // ---- voice channels: each raid gets a free one for its time slot ----
  i = await officer('setup', 'voice', { channel: 'VC1' });
  await officer('setup', 'voice', { channel: 'VC2' });
  await officer('setup', 'voice', { channel: 'VC-DUNGEON', use: 'dungeons' });
  assert.ok((await officer('setup', 'show')).text().includes('<#VC-DUNGEON> (dungeons only)'));
  const mkRaid = async (title, when, extra = {}) => { await officer('raid', 'create', { raid: 'custom', when, title, ...extra }); return raids.upcoming('G1').find((r) => r.title === title); };
  const v1 = await mkRaid('Voice A', 'in 9 days at 8pm');
  const v2 = await mkRaid('Voice B', 'in 9 days at 9pm');         // overlaps A (3h long)
  const v3 = await mkRaid('Voice C', 'in 9 days at 10pm');        // overlaps A and B → pool is out
  const v4 = await mkRaid('Voice D', 'in 9 days at 11:30pm');     // A is over by then → VC1 is free again
  const v5 = await mkRaid('Voice E', 'in 9 days at 8pm', { voice: 'VC-MANUAL' });
  assert.deepStrictEqual([v1, v2, v3, v4, v5].map((r) => r.voice_channel_id), ['VC1', 'VC2', null, 'VC1', 'VC-MANUAL']);
  assert.ok(card(v1).embeds[0].description.includes('Voice: <#VC1>'));
  assert.ok(w.guild.events.find((e) => e.name === 'Voice A').description.includes('<#VC1>'));
  await cmd('d1', 'lfg', null, { dungeon: 'Uldaman', when: 'in 9 days at 8pm' });
  const v6 = raids.upcoming('G1').find((r) => r.title === 'Uldaman');
  assert.strictEqual(v6.voice_channel_id, 'VC-DUNGEON', 'raid channels are taken, the dungeon-only one is free');
  await officer('raid', 'reschedule', { raid: v4.id, when: 'in 9 days at 8:30pm' }); // now clashes with A on VC1
  assert.strictEqual(raids.get(v4.id).voice_channel_id, null, 'moved onto a busy slot: loses the channel rather than double-booking');
  await officer('raid', 'cancel', { raid: v1.id });
  await officer('raid', 'edit', { raid: v3.id, voice: 'VC1' });
  assert.strictEqual(raids.get(v3.id).voice_channel_id, 'VC1');
  await officer('setup', 'voice', { channel: 'VC2', remove: true });
  for (const r of [v2, v3, v4, v5, v6]) await officer('raid', 'cancel', { raid: r.id });
  for (const ch of ['VC1', 'VC-DUNGEON']) await officer('setup', 'voice', { channel: ch, remove: true });

  // ---- a run posted minutes before start doesn't fire the "60 minutes" reminder straight away ----
  await cmd('d1', 'lfg', null, { dungeon: 'Gnomeregan', when: 'in 20 minutes' });
  const soon = raids.upcoming('G1').find((r) => r.title === 'Gnomeregan');
  assert.strictEqual(soon.reminded, '60');
  const pingsBefore = w.channel('raids').sent.filter((m) => (m.payload.content || '').startsWith('⏰')).length;
  await scheduler.tick(w.client);
  assert.strictEqual(w.channel('raids').sent.filter((m) => (m.payload.content || '').startsWith('⏰')).length, pingsBefore);

  // ---- deleting a signup post cancels the raid and its event ----
  const { refreshRaid } = require('../src/services');
  const gone = w.channel('raids').sent.findIndex((m) => m.id === soon.message_id);
  w.channel('raids').sent.splice(gone, 1);
  await refreshRaid(w.client, soon.id);
  assert.strictEqual(raids.get(soon.id).status, 'cancelled');
  assert.ok(!w.guild.events.some((e) => e.name === 'Gnomeregan'));

  // ---- lockout + attunement warnings ----
  await officer('raid', 'create', { raid: 'barrow', when: 'tomorrow 10pm', title: 'Barrow alt run' });
  const B2 = raids.upcoming('G1').find((r) => r.title === 'Barrow alt run').id;
  i = await press('d1', `su:${B2}:confirmed`);
  // Only clashes when both runs fall inside the same reset week (they do unless the reset lands between them).
  const { resetWeek } = require('../src/time');
  const sameWeek = resetWeek(raids.get(B).start_ts).start === resetWeek(raids.get(B2).start_ts).start;
  assert.strictEqual(i.text().includes('same weekly lockout'), sameWeek);
  await officer('raid', 'cancel', { raid: B2 });
  assert.strictEqual(raids.get(B2).status, 'cancelled');
  assert.strictEqual(card(raids.get(B2)).components.length, 0);

  await officer('raid', 'create', { raid: 'onyxia', when: 'in 3 days at 8pm' });
  const O = raids.upcoming('G1').find((r) => r.kind === 'onyxia').id;
  i = await press('d1', `su:${O}:confirmed`);
  assert.ok(i.text().includes("isn't marked attuned"));
  assert.ok(JSON.stringify(card(raids.get(O))).includes('🔑'));
  await cmd('d1', 'char', 'attune', { name: 'Stabby', attunement: 'onyxia' });
  assert.ok(!JSON.stringify(card(raids.get(O))).includes('🔑'), 'key marker clears after attuning');

  // custom event + lfg
  await officer('raid', 'create', { raid: 'custom', when: 'in 4 days at 7pm', title: 'Stormwind RP night', size: 40 });
  assert.strictEqual(raids.upcoming('G1').find((r) => r.kind === 'custom').size, 40);
  await cmd('d1', 'lfg', null, { dungeon: 'Blackmaw Hold', when: 'now' });
  const D = raids.upcoming('G1').find((r) => r.kind === 'dungeon').id;
  assert.strictEqual(status(D, 'd1'), 'confirmed');
  assert.strictEqual(card(raids.get(D)).embeds[0].color, 0x2ecc71, 'open dungeon runs stay green');
  assert.strictEqual(w.guild.events.length, 3, '"now" dungeon runs stay out of the Events tab; cancelled raid removed');
  await cmd('d1', 'lfg', null, { dungeon: 'Zul\'Farrak', when: 'tomorrow 7pm' });
  const zfEvent = w.guild.events.find((e) => e.name === "Zul'Farrak");
  assert.ok(zfEvent && zfEvent.entityMetadata.location === 'Tanaris' && zfEvent.description.includes('https://discord.com/channels/'), 'scheduled dungeon runs get an event');
  await officer('raid', 'cancel', { raid: raids.upcoming('G1').find((r) => r.title === "Zul'Farrak").id });
  assert.strictEqual(w.guild.events.length, 3);
  assert.strictEqual(w.guild.events.find((e) => e.name === "Onyxia's Lair").entityMetadata.location, 'Dustwallow Marsh');

  // ---- away ----
  i = await cmd('h1', 'away', 'set', { from: 'today', to: 'in 5 days', reason: 'Vacation' });
  assert.ok(i.text().includes('Marked you Absent'));
  assert.strictEqual(status(B, 'h1'), 'absent');
  await officer('raid', 'create', { raid: 'hyjal', when: 'in 2 days at 8pm' });
  const H = raids.upcoming('G1').find((r) => r.kind === 'hyjal').id;
  assert.strictEqual(status(H, 'h1'), 'absent', 'new raids pick up away dates');
  assert.strictEqual(signups.get(H, 'h1').note, 'Away: Vacation');
  assert.ok((await cmd('h1', 'away', 'set', { from: '12/20', to: '12/10' })).text().length > 0);
  await cmd('h1', 'away', 'list');
  await cmd('h1', 'away', 'clear');
  assert.ok((await cmd('h1', 'away', 'list')).text().includes('Nobody'));

  // ---- in progress: the card swaps to a Finished button once the start time passes ----
  settings.set('G1', { dkp_per_raid: 0 }); // keep this side-test out of the DKP and attendance checks further down
  await cmd('fresh1', 'char', 'add', { name: 'Freshone', class: 'Hunter', spec: 'Marksmanship' });
  await cmd('fresh2', 'char', 'add', { name: 'Freshtwo', class: 'Hunter', spec: 'Marksmanship' });
  await press('fresh1', `su:${H}:confirmed`);
  const hEvent = () => w.guild.events.find((e) => e.name === 'Hyjal Summit');
  assert.ok(hEvent());
  db.prepare('UPDATE raids SET start_ts=? WHERE id=?').run(now() - 60, H);
  await scheduler.tick(w.client);
  assert.strictEqual(card(raids.get(H)).components.length, 3, 'posted under 10 minutes ago: normal signup buttons stay a little longer');
  db.prepare('UPDATE raids SET created_ts=? WHERE id=?').run(now() - 3600, H);
  await scheduler.tick(w.client);
  let hCard = card(raids.get(H));
  assert.strictEqual(hCard.components.length, 1);
  assert.deepStrictEqual(hCard.components[0].components.map((b) => b.label), ['Finished', 'Join in', 'Quests', 'Raid guide', 'My consumes']);
  assert.ok(hCard.embeds[0].description.includes('In progress'));
  await press('fresh2', `su:${H}:confirmed`); // late joiner still gets in
  assert.strictEqual(status(H, 'fresh2'), 'confirmed');
  assert.ok((await press('fresh2', `fin:${H}`)).text().includes('Only the raid leader or an officer'));
  assert.strictEqual(raids.get(H).status, 'open');
  i = await press('lead', `fin:${H}`);
  assert.ok(i.text().includes('attendance is recorded'));
  assert.strictEqual(raids.get(H).status, 'done');
  assert.strictEqual(card(raids.get(H)).components.length, 0);
  assert.strictEqual(hEvent().status, 3, 'Discord event marked completed');
  assert.ok((await press('lead', `fin:${H}`)).text().includes('already closed'));
  // dungeon runs: anyone in the group can finish
  db.prepare('UPDATE raids SET start_ts=?, created_ts=? WHERE id=?').run(now() - 60, now() - 3600, D);
  await scheduler.tick(w.client);
  assert.ok((await press('h2', `fin:${D}`)).text().includes('Only someone in the group'));
  assert.ok((await press('d1', `fin:${D}`)).text().includes('GG'));
  assert.strictEqual(raids.get(D).status, 'done');
  db.prepare('UPDATE raids SET start_ts=? WHERE id=?').run(now() - 200 * 86400, H);
  settings.set('G1', { dkp_per_raid: 10 });

  // ---- schedule poll ----
  i = await officer('schedule', 'poll', { title: 'Second Hyjal night?', options: 'tomorrow 8pm, in 2 days at 8pm; in 3 days at 9pm', mention: 'R_RAIDER' });
  assert.strictEqual(i.out[0].embeds[0].fields.length, 3);
  await run('select', 'd1', { customId: 'poll:1', values: ['0', '2'] });
  i = await run('select', 'h1', { customId: 'poll:1', values: ['2'] });
  assert.ok(i.out[0].embeds[0].fields[2].name.includes('⭐') && i.out[0].embeds[0].fields[2].name.includes('2 can make it'));
  i = await run('autocomplete', 'lead', { command: 'schedule', sub: 'close', focused: 'poll', opts: {} });
  assert.strictEqual(i.out[0].list.length, 1);
  i = await officer('schedule', 'close', { poll: 1 });
  assert.ok(i.out[0].content.includes('Best time'));
  assert.ok((await run('select', 'd1', { customId: 'poll:1', values: ['1'] })).text().includes('closed'));

  // ---- scheduler: deadline lock, reminders with DMs, finish → attendance + DKP + weekly repeat ----
  const set = (id, start) => db.prepare("UPDATE raids SET start_ts=?, reminded='', deadline_done=0 WHERE id=?").run(start, id);
  set(B, now() + 100 * 60); // 100 min out, deadline is 120 min → should lock
  await scheduler.tick(w.client);
  assert.strictEqual(raids.get(B).status, 'locked');
  assert.strictEqual(w.dms.length, 0);
  db.prepare('UPDATE raids SET start_ts=? WHERE id=?').run(now() + 50 * 60, B);
  await scheduler.tick(w.client);
  assert.strictEqual(raids.get(B).reminded, '60,-1');
  const thread = w.channel(raids.get(B).thread_id);
  assert.ok(thread.sent.some((m) => m.payload.content.startsWith('⏰')));
  const dmCount = w.dms.length;
  assert.ok(dmCount >= 4, 'first reminder DMs the roster');
  await cmd('d1', 'me', 'dms', { on: false });
  db.prepare('UPDATE raids SET start_ts=? WHERE id=?').run(now() + 10 * 60, B);
  await scheduler.tick(w.client);
  assert.strictEqual(raids.get(B).reminded, '60,-1,15');
  assert.strictEqual(w.dms.length, dmCount, 'second reminder is channel-only');
  await scheduler.tick(w.client);
  assert.strictEqual(thread.sent.filter((m) => m.payload.content.startsWith('⏰')).length, 2, 'no duplicate reminders');

  db.prepare('UPDATE raids SET start_ts=? WHERE id=?').run(now() - 3 * 3600, B);
  await scheduler.tick(w.client);
  assert.strictEqual(raids.get(B).status, 'done');
  assert.strictEqual(card(raids.get(B)).components.length, 0);
  const att = Object.fromEntries(attendance.forRaid(B).map((a) => [a.user_id, a.status]));
  assert.strictEqual(att.d1, 'present');
  assert.strictEqual(att.h1, 'absent');
  assert.strictEqual(dkp.balance('G1', 'd1'), 10);
  assert.strictEqual(dkp.balance('G1', 'h1'), 0);
  const repeat = raids.upcoming('G1').find((r) => r.title === 'Barrow Deeps — farm');
  assert.ok(repeat && repeat.id !== B && repeat.repeat_days === 7 && repeat.sr_count === 2 && repeat.message_id, 'weekly repeat posted');
  assert.ok(repeat.start_ts > now());
  assert.strictEqual(signups.forRaid(repeat.id).length, 0);

  // ---- attendance ----
  i = await cmd('d1', 'attendance', 'show');
  assert.ok(i.out[0].embeds[0].title.includes('100%'));
  i = await cmd('h1', 'attendance', 'show');
  assert.ok(i.out[0].embeds[0].title.includes('0%'));
  await officer('attendance', 'mark', { raid: B, user: 'h1', status: 'excused' });
  assert.ok((await cmd('h1', 'attendance', 'show')).out[0].embeds[0].title.includes('null') === false);
  await officer('attendance', 'mark', { raid: B, user: 'd1', status: 'noshow' });
  assert.ok((await cmd('d1', 'attendance', 'show')).out[0].embeds[0].title.includes('0%'));
  await officer('attendance', 'standings');
  assert.ok((await officer('attendance', 'mark', { raid: O, user: 'd1', status: 'present' })).text().includes('once the raid is finished'));
  await cmd('nobody', 'attendance', 'show');

  // ---- loot + DKP ----
  i = await run('autocomplete', 'lead', { command: 'loot', sub: 'add', focused: 'raid', opts: {} });
  assert.ok(i.out[0].list.some((x) => x.value === B), 'finished raids offered for loot');
  i = await cmd('pleb', 'loot', 'add', { item: 'Thing', user: 'd1' });
  assert.ok(i.text().includes('Only officers'));
  i = await officer('loot', 'add', { item: 'Blade of the Barrow', user: 'd1', raid: B, type: 'dkp', cost: 4 });
  assert.ok(i.out[0].content.includes('soft-reserved') && i.out[0].content.includes('Stabby'));
  assert.strictEqual(dkp.balance('G1', 'd1'), 6);
  await officer('loot', 'add', { item: 'Warden Robes', user: 'h1' });
  i = await cmd('d1', 'loot', 'history', { item: 'blade' });
  assert.ok(i.out[0].embeds[0].description.includes('Blade of the Barrow'));
  await cmd('d1', 'loot', 'history', { user: 'h1' });
  await officer('loot', 'remove', { id: loot.history('G1', { userId: 'd1' })[0].id });
  assert.strictEqual(dkp.balance('G1', 'd1'), 10, 'deleting loot refunds DKP');
  await officer('dkp', 'award', { amount: 5, reason: 'First kill', raid: B });
  assert.strictEqual(dkp.balance('G1', 't3'), 15);
  await officer('dkp', 'award', { amount: -3, reason: 'Stood in fire', user: 't3' });
  assert.strictEqual(dkp.balance('G1', 't3'), 12);
  assert.ok((await officer('dkp', 'award', { amount: 5, reason: 'x' })).text().includes('Pick either'));
  await cmd('t3', 'dkp', 'show');
  await cmd('t3', 'dkp', 'standings');

  // ---- quest sheets ----
  const questData = require('../src/quests');
  const { questMessage } = require('../src/view');
  const { check } = require('./fake');
  for (const key of Object.keys(questData.instances)) check(questMessage(key), `quest sheet ${key}`); // all fit Discord's limits
  for (const d of require('../src/config').dungeons) assert.ok(questData.lookup(d).length, `no quest sheet for ${d}`);
  assert.deepStrictEqual(questData.lookup('Dire Maul'), ['dm_east', 'dm_west', 'dm_north']);
  assert.deepStrictEqual(questData.lookup('BRD lava run'), ['brd']);
  assert.deepStrictEqual(questData.lookup('Stormwind RP night'), []);
  assert.deepStrictEqual(questData.lookup('whatever farm title', 'onyxia'), ['onyxia']);
  i = await press('d1', `q:${O}`);
  assert.ok(i.out[0].embeds[0].description.includes('Drakefire Amulet') && i.out[0].embeds[0].description.includes('11. '));
  assert.ok(!i.out[0].flags, 'quest sheet from the button is posted for everyone');
  i = await press('h2', `q:${O}`);
  assert.ok(i.out[0].flags && i.text().includes('already posted'), 'second press just links to it');
  i = await press('d1', `q:${D}`); // the Blackmaw Hold /lfg post
  assert.ok(i.out[0].embeds[0].title.includes('Blackmaw Hold'));
  i = await run('autocomplete', 'd1', { command: 'quests', focused: 'instance', opts: { instance: 'deadm' } });
  assert.deepStrictEqual(i.out[0].list.map((x) => x.value), ['deadmines']);
  i = await cmd('d1', 'quests', null, { instance: 'deadmines' });
  assert.ok(i.out[0].embeds[0].description.includes('Gryan Stoutmantle') && i.out[0].components[0].components[0].url.includes('warcrafttavern'));
  i = await cmd('d1', 'quests', null, { instance: 'stratholme', share: true });
  assert.strictEqual(i.out.length, 2, 'both Stratholme wings');
  assert.ok((await cmd('d1', 'quests', null, { instance: 'karazhan' })).text().includes("don't have"));

  // ---- professions ----
  assert.ok((await cmd('d1', 'char', 'professions', { name: 'Stabby', first: 'Mining', second: 'Herbalism', third: 'Skinning' })).text().includes('only have two'));
  await cmd('d1', 'char', 'professions', { name: 'Stabby', first: 'Mining', second: 'Herbalism', third: 'Fishing' });
  assert.ok((await cmd('d1', 'char', 'list')).out[0].embeds[0].description.includes('⚒️ Mining, Herbalism, Fishing'));
  i = await cmd('h1', 'professions', null, {});
  assert.ok(i.out[0].embeds[0].fields.some((f) => f.name === 'Mining — 1' && f.value.includes('Stabby')));
  i = await cmd('h1', 'professions', null, { profession: 'Herbalism' });
  assert.ok(i.out[0].embeds[0].description.includes('Stabby'));
  assert.ok((await cmd('h1', 'professions', null, { profession: 'Alchemy' })).text().includes('Nobody has listed Alchemy'));
  await cmd('h1', 'professions', null, { user: 'd1' });
  // admin scan of a channel; officers can't
  assert.ok((await cmd('offi', 'setup', 'professions', { channel: 'professions' })).text().includes('Only server admins'));
  await w.channel('professions').send({ content: 'x' }); // make sure it exists
  w.channel('professions').messages.fetch = async () => new Map([['1', { id: '1', author: { id: 'h2', username: 'h2' }, content: 'alchemy and herbalism' }],
    ['2', { id: '2', author: { id: 'nochar9', username: 'nochar9' }, content: 'tailoring/enchanting' }]]);
  i = await officer('setup', 'professions', { channel: 'professions' });
  assert.ok(i.text().includes('Read 2 posts') && i.text().includes('Healtwo: Alchemy, Herbalism') && i.text().includes('<@nochar9> → Tailoring, Enchanting'));
  assert.strictEqual(settings.get('G1').professions_channel_id, 'professions');
  await cmd('nochar9', 'char', 'add', { name: 'Stitchy', class: 'Mage', spec: 'Frost' });
  assert.ok((await cmd('nochar9', 'char', 'list')).out[0].embeds[0].description.includes('Tailoring, Enchanting'), 'picked up on /char add');

  // ---- the registration panel in #professions ----
  const { updateProfessionPanel } = require('../src/services');
  const panelMsg = () => w.channel('professions').sent.find((m) => m.id === settings.get('G1').professions_panel_id);
  assert.ok(panelMsg(), 'panel posted by /setup professions');
  assert.deepStrictEqual(panelMsg().payload.components[0].components.map((b) => b.label), ['Set my professions', 'Find a crafter', 'Clear mine']);
  // one character → straight to the picker, current ones pre-ticked
  i = await run('button', 'nochar9', { customId: 'pp:set' });
  const pickMenu = i.out[0].components[0].components[0];
  assert.strictEqual(pickMenu.custom_id, `pp:pick:${chars.main('G1', 'nochar9').id}`);
  assert.deepStrictEqual(pickMenu.options.filter((o) => o.default).map((o) => o.value), ['Enchanting', 'Tailoring']);
  // three main professions → told off, nothing saved
  i = await run('select', 'nochar9', { customId: pickMenu.custom_id, values: ['Mining', 'Herbalism', 'Skinning'] });
  assert.ok(i.text().includes('only have two'));
  i = await run('select', 'nochar9', { customId: pickMenu.custom_id, values: ['Mining', 'Herbalism', 'Fishing'] });
  assert.ok(i.text().includes('Saved — **Stitchy**: Mining, Herbalism, Fishing'));
  // someone else can't use your picker
  assert.ok((await run('select', 'd1', { customId: pickMenu.custom_id, values: ['Mining'] })).text().includes("isn't yours"));
  // two characters → choose which first
  i = await run('button', 'lead', { customId: 'pp:set' });
  assert.strictEqual(i.out[0].components[0].components[0].custom_id, 'pp:char');
  i = await run('select', 'lead', { customId: 'pp:char', values: [String(chars.byName('G1', 'lead', 'Bearbro').id)] });
  assert.ok(i.text().includes('Professions for **Bearbro**'));
  // no character yet → saved for later
  i = await run('button', 'brandnew', { customId: 'pp:set' });
  assert.strictEqual(i.out[0].components[0].components[0].custom_id, 'pp:pick:0');
  i = await run('select', 'brandnew', { customId: 'pp:pick:0', values: ['Alchemy', 'Herbalism'] });
  assert.ok(i.text().includes('first character you add'));
  // find a crafter
  i = await run('button', 'd2', { customId: 'pp:find' });
  i = await run('select', 'd2', { customId: 'pp:find', values: ['Alchemy'] });
  assert.ok(i.out[0].embeds[0].title.includes('Alchemy') && i.out[0].embeds[0].description.includes('<@brandnew>'));
  // board follows the changes
  await updateProfessionPanel(w.client, 'G1');
  assert.ok(panelMsg().payload.embeds[0].fields.some((f) => f.name.startsWith('Fishing') && f.value.includes('Stitchy')));
  // clear mine
  assert.ok((await run('button', 'nochar9', { customId: 'pp:clear' })).text().includes('Cleared'));
  assert.deepStrictEqual(require('../src/professions').list(chars.main('G1', 'nochar9').professions), []);
  // panel deleted by someone → a fresh one is posted
  w.channel('professions').sent = w.channel('professions').sent.filter((m) => m.id !== settings.get('G1').professions_panel_id);
  await updateProfessionPanel(w.client, 'G1');
  assert.ok(panelMsg(), 're-posted after being deleted');

  // ---- /event: casual, no roles, no characters ----
  i = await cmd('host', 'event', null, { title: 'Goldshire RP night', when: 'in 3 days at 9pm', notes: 'Meet at the inn' });
  const ev = raids.upcoming('G1').find((r) => r.title === 'Goldshire RP night');
  assert.ok(ev && ev.kind === 'casual' && status(ev.id, 'host') === 'confirmed', 'host is going');
  let evCard = card(ev);
  assert.deepStrictEqual(evCard.components[0].components.map((b) => b.label), ['Going', 'Maybe', "Can't", 'Add note']);
  assert.strictEqual(evCard.embeds[0].color, 0x9b59b6);
  await press('nocharpal', `su:${ev.id}:confirmed`); // no character needed
  await press('d1', `su:${ev.id}:tentative`);
  await press('h2', `su:${ev.id}:absent`);
  evCard = card(raids.get(ev.id));
  assert.ok(evCard.embeds[0].description.includes('2 going') && evCard.embeds[0].fields.map((f) => f.name).join('|').includes('Maybe — 1'));
  assert.ok(evCard.embeds[0].fields[0].value.includes('<@nocharpal>') && evCard.embeds[0].fields[0].value.includes('<@d1>') === false);
  db.prepare('UPDATE raids SET start_ts=?, created_ts=? WHERE id=?').run(now() - 60, now() - 3600, ev.id);
  await scheduler.tick(w.client);
  assert.deepStrictEqual(card(raids.get(ev.id)).components[0].components.map((b) => b.label), ['Finished', 'Join in']);
  assert.ok((await press('nocharpal', `fin:${ev.id}`)).text().includes('GG'), 'anyone going can wrap it up');
  assert.strictEqual(attendance.forRaid(ev.id).length, 0, 'events don\'t count as raid attendance');

  // ---- /craft: pings the people with that profession ----
  await cmd('d1', 'char', 'professions', { name: 'Stabby', first: 'Enchanting' });
  i = await cmd('h2', 'craft', null, { item: 'Enchant Chest - Greater Stats', profession: 'Enchanting', note: 'have mats' });
  assert.ok(i.text().includes('Asked 1 crafter'));
  const craftMsg = w.channel('professions').sent.at(-1);
  assert.ok(craftMsg.payload.content.includes('<@d1>') && !craftMsg.payload.content.includes('<@h2>'));
  assert.deepStrictEqual(craftMsg.payload.allowedMentions, { users: ['d1'] });
  const crId = Number(craftMsg.payload.components[0].components[0].custom_id.split(':')[2]);
  const crPress = (u, action) => run('button', u, { customId: `cr:${action}:${crId}`, message: craftMsg });
  assert.ok((await crPress('h2', 'take')).text().includes('your own request'));
  i = await crPress('d1', 'take');
  assert.ok(i.out[1].content.includes('<@h2>') && i.out[1].content.includes('can make your'));
  assert.ok(craftMsg.payload.embeds[0].description.includes('<@d1> is on it'));
  assert.ok((await crPress('t3', 'take')).text().includes('already grabbed'));
  assert.ok((await crPress('t3', 'done')).text().includes('Only the crafter'));
  await crPress('d1', 'done');
  assert.ok(craftMsg.payload.embeds[0].description.includes('✅ Done') && craftMsg.payload.components.length === 0);
  i = await cmd('h2', 'craft', null, { item: 'Gnomish Cloaking Device', profession: 'Engineering' });
  assert.ok(i.text().includes('Nobody has registered Engineering'));

  // ---- /lockouts: who's saved this week ----
  const { lockoutsFor } = require('../src/handlers/fun');
  const wk = require('../src/time').resetWeek(now());
  await officer('raid', 'create', { raid: 'onyxia', when: 'in 2 days at 8pm', title: 'Ony lockout test' });
  const ony = raids.upcoming('G1').find((r) => r.title === 'Ony lockout test');
  await press('d1', `su:${ony.id}:confirmed`);
  db.prepare('UPDATE raids SET start_ts=?, created_ts=? WHERE id=?').run(Math.max(wk.start + 60, now() - 7200), now() - 9000, ony.id);
  await scheduler.tick(w.client);
  assert.ok([...lockoutsFor('G1').saved.get('onyxia').values()].some((p) => p.user_id === 'd1' && p.name === 'Stabby'), 'in-progress run counts');
  await officer('raid', 'finish', { raid: ony.id });
  assert.ok([...lockoutsFor('G1').saved.get('onyxia').values()].some((p) => p.user_id === 'd1'), 'finished run counts via attendance');
  i = await cmd('h1', 'lockouts', null, {});
  const onyField = i.out[0].embeds[0].fields.find((f) => f.name.startsWith("Onyxia's Lair"));
  assert.ok(onyField.value.includes('**Stabby** <@d1>') && onyField.value.includes('Still free'));
  i = await cmd('h1', 'lockouts', null, { user: 'd1' });
  assert.ok(i.out[0].embeds[0].title.includes("user_d1's lockouts"));
  // a run from before this week's reset doesn't count
  db.prepare('UPDATE raids SET start_ts=? WHERE id=?').run(wk.start - 3600, ony.id);
  assert.ok(![...lockoutsFor('G1').saved.get('onyxia').values()].some((p) => p.user_id === 'd1'));

  // ---- finish by hand, roster, help, char remove ----
  await officer('raid', 'finish', { raid: O });
  assert.strictEqual(raids.get(O).status, 'done');
  assert.ok((await officer('raid', 'lock', { raid: O })).text().includes('already done'));
  assert.ok((await press('d1', `su:${O}:confirmed`)).text().includes('closed'));
  await officer('raid', 'export', { raid: O });
  i = await cmd('d1', 'roster', null, {});
  assert.ok(i.out[0].embeds[0].title.includes('mains'));
  assert.ok(i.out[0].embeds[0].fields.some((f) => f.value.includes('**Stabby** <@d1>')), 'roster shows character and @');
  await cmd('d1', 'roster', null, { class: 'Druid', alts: true });
  i = await cmd('d1', 'help');
  assert.strictEqual(i.out[0].embeds[0].fields.length, 8);
  await cmd('lead', 'char', 'remove', { name: 'Peonlord' });
  assert.strictEqual(chars.main('G1', 'lead').name, 'Bearbro');

  // calendar message got created once and edited in place (debounced edits may still be pending)
  await new Promise((r) => setTimeout(r, 4500));
  assert.strictEqual(w.channel('calendar').sent.length, 1);
  assert.ok(w.channel('calendar').sent[0].edits >= 1);
  assert.ok(w.channel('log').sent.length > 20, 'audit log filled in');
  assert.strictEqual(settings.get('G1').dkp_per_raid, 10);

  console.log('✅ full walkthrough passed (commands, buttons, menus, pop-ups, timer)');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
