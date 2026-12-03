// The official roster board, start to finish, against a pretend Discord.
process.env.DB_PATH = ':memory:';
const assert = require('assert');
const { makeWorld, check } = require('./fake');
const { handle } = require('../src/handlers');
const { chars, settings } = require('../src/db');
const prof = require('../src/professions');
const rb = require('../src/rosterboard');

const w = makeWorld();
const run = async (kind, user, spec) => { const i = w.interaction(kind, user, spec); await handle(i); return i; };
const G = 'G1';
const settle = () => new Promise((r) => setTimeout(r, 2300)); // the board waits 2s to batch changes

(async () => {
  rb.start(w.client);
  assert.ok((await run('command', 'pleb', { command: 'setup', sub: 'roster', opts: { channel: 'roster' } })).text().includes('Only server admins'));
  let i = await run('command', 'carson', { command: 'setup', sub: 'roster', admin: true, opts: { channel: 'roster' } });
  assert.ok(i.text().includes('official roster is up in <#roster>'), i.text());
  const ch = w.channel('roster');
  const board = () => ch.sent.find((m) => m.id === settings.get(G).roster_msg_id).payload;
  assert.strictEqual(ch.sent.length, 1);
  assert.ok(board().embeds[0].description.includes('Nobody is on the roster yet'));
  assert.ok(board().embeds[0].description.includes('<@139874509455884289> for updating the roster'), 'Logan gets his line');
  assert.deepStrictEqual(board().allowedMentions, { parse: [] }, 'the roster never pings (not even Logan)');
  assert.deepStrictEqual(board().components[0].components.map((b) => b.label), ['Add a character', 'My characters']);

  // ---- add a character with the buttons ----
  i = await run('button', 'logan', { customId: 'rs:add' });
  assert.strictEqual(i.out[0].components[0].components[0].custom_id, 'rs:cls');
  i = await run('select', 'logan', { customId: 'rs:cls', values: ['Priest'] });
  const specs = i.out[0].components[0].components[0].options.map((o) => o.value);
  assert.ok(specs.includes('Shadow|ranged'));
  i = await run('select', 'logan', { customId: 'rs:spec:Priest', values: ['Shadow|ranged'] });
  assert.strictEqual(i.modal.custom_id, 'rs:name:Priest:Shadow:ranged');
  i = await run('modal', 'logan', { customId: 'rs:name:Priest:Shadow:ranged', fields: { name: 'aluzu', main: '' } });
  assert.ok(i.text().includes('Added **Aluzu** — Shadow Priest, your main'), i.text());
  // characters added anywhere else show up too (here: like /char add or a raid signup would)
  chars.upsert(G, 'carson', { name: 'Carsonchills', cls: 'Shaman', spec: 'Restoration', role: 'healer' });
  chars.upsert(G, 'm3tro', { name: 'Metro', cls: 'Warrior', spec: 'Protection', role: 'tank' });
  i = await run('modal', 'logan', { customId: 'rs:name:Rogue:Combat:melee', fields: { name: 'Logrog', main: 'no' } });
  assert.ok(i.text().includes('an alt'));
  prof.setOn(chars.main(G, 'logan').id, ['Herbalism', 'Alchemy']);
  await settle();
  assert.strictEqual(ch.sent.length, 1, 'edits the same message, never posts a new one');
  const e = board().embeds[0];
  assert.ok(e.description.includes('**3 members** · 🛡️ 1 tanks · 💚 1 healers · ⚔️ 1 dps'), e.description);
  const field = (start) => e.fields.find((f) => f.name.includes(start)).value;
  assert.ok(field('Ranged').includes('**Aluzu** · Shadow Priest · <@logan>') && field('Ranged').includes('-# Herbalism · Alchemy — alts:') && field('Ranged').includes('Logrog'), field('Ranged'));
  assert.ok(field('Tank').includes('**Metro**') && field('Heal').includes('**Carsonchills**'));
  assert.ok(!field('Melee').includes('Logrog'), 'alts are listed under their main, not as members');

  // same name again = update the spec
  await run('modal', 'logan', { customId: 'rs:name:Priest:Discipline:healer', fields: { name: 'Aluzu', main: '' } });
  assert.strictEqual(chars.main(G, 'logan').spec, 'Discipline');
  assert.strictEqual(chars.list(G, 'logan').length, 2);

  // ---- my characters: set main, remove (with a second ask) ----
  i = await run('button', 'logan', { customId: 'rs:mine' });
  assert.ok(i.out[0].content.includes('⭐ main'));
  const ids = Object.fromEntries(chars.list(G, 'logan').map((c) => [c.name, c.id]));
  assert.ok((await run('select', 'carson', { customId: 'rs:main', values: [String(ids.Logrog)] })).text().includes('isn\'t one of your characters'));
  i = await run('select', 'logan', { customId: 'rs:main', values: [String(ids.Logrog)] });
  assert.ok(i.out[0].content.includes('**Logrog** is your main'));
  assert.strictEqual(chars.main(G, 'logan').name, 'Logrog');
  i = await run('select', 'logan', { customId: 'rs:rm', values: [String(ids.Aluzu)] });
  assert.ok(i.out[0].content.includes('Remove **Aluzu**') && chars.list(G, 'logan').length === 2, 'nothing removed until confirmed');
  assert.ok((await run('button', 'carson', { customId: `rs:rmok:${ids.Aluzu}` })).text().includes('isn\'t one of your characters'));
  i = await run('button', 'logan', { customId: `rs:rmok:${ids.Aluzu}` });
  assert.ok(i.out[0].content.includes('Removed **Aluzu**') && chars.list(G, 'logan').length === 1);
  await settle();
  assert.ok(!board().embeds[0].description.includes('Aluzu') && board().embeds[0].fields.find((f) => f.name.includes('Melee')).value.includes('**Logrog**'));

  // ---- a deleted roster message comes back; a full guild still fits ----
  ch.sent.length = 0;
  await rb.update(G);
  assert.strictEqual(ch.sent.length, 1);
  for (let n = 0; n < 40; n++) {
    chars.upsert(G, `u${n}`, { name: `Somewhatlongname${n}`, cls: 'Mage', spec: 'Frost', role: 'ranged' });
    chars.upsert(G, `u${n}`, { name: `Altname${n}`, cls: 'Rogue', spec: 'Combat', role: 'melee' });
  }
  check(rb.boardMessage(G), 'big roster');

  console.log('✅ official roster works start to finish');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
