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
  assert.deepStrictEqual(board().components[0].components.map((b) => b.label), ['Add a character', 'Add an alt', 'Edit character', 'Off-spec']);

  // ---- add a character with the buttons ----
  i = await run('button', 'logan', { customId: 'rs:add' });
  assert.strictEqual(i.out[0].components[0].components[0].custom_id, 'rs:cls');
  i = await run('select', 'logan', { customId: 'rs:cls', values: ['Priest'] });
  const specs = i.out[0].components[0].components[0].options.map((o) => o.value);
  assert.ok(specs.includes('Shadow|ranged'));
  i = await run('select', 'logan', { customId: 'rs:spec:Priest', values: ['Shadow|ranged'] });
  assert.strictEqual(i.modal.custom_id, 'rs:name:Priest:Shadow:ranged');
  assert.strictEqual(i.modal.components[2].components[0].label, 'Level (optional)');
  assert.ok((await run('modal', 'logan', { customId: 'rs:name:Priest:Shadow:ranged', fields: { name: 'aluzu', main: '', level: '99' } })).text().includes('isn\'t a level'));
  assert.ok(!chars.main(G, 'logan'), 'nothing saved on a bad level');
  i = await run('modal', 'logan', { customId: 'rs:name:Priest:Shadow:ranged', fields: { name: 'aluzu', main: '', level: '42' } });
  assert.ok(i.text().includes('Added **Aluzu** — Shadow Priest, your main'), i.text());
  // setup isn't finished until professions are answered
  assert.ok(i.text().includes('Last step — Aluzu\'s professions?'));
  const step = i.out[0].components[0].components[0];
  assert.ok(step.custom_id === `rs:setup:${chars.main(G, 'logan').id}` && step.min_values === 1 && step.options[0].label === 'None yet — just leveling');
  assert.strictEqual(chars.main(G, 'logan').level, 42);
  i = await run('select', 'logan', { customId: step.custom_id, values: ['__none__'] });
  assert.ok(i.out[0].content.includes('**Aluzu** is all set — no professions yet'), i.out[0].content);
  assert.ok(chars.main(G, 'logan').prof_set === 1 && chars.main(G, 'logan').professions === '');
  assert.deepStrictEqual(i.out[0].components[0].components.map((b) => b.label), ['Levels', 'More edits']);
  // characters added anywhere else show up too (here: like /char add or a raid signup would)
  chars.upsert(G, 'carson', { name: 'Carsonchills', cls: 'Shaman', spec: 'Restoration', role: 'healer' });
  chars.upsert(G, 'm3tro', { name: 'Metro', cls: 'Warrior', spec: 'Protection', role: 'tank' });
  i = await run('modal', 'logan', { customId: 'rs:name:Rogue:Combat:melee', fields: { name: 'Logrog', main: 'no' } });
  assert.ok(i.text().includes('an alt'));
  // picking professions in setup: too many primaries refused; "None yet" alongside real ones is ignored
  const rogue = chars.byName(G, 'logan', 'Logrog');
  assert.ok((await run('select', 'logan', { customId: `rs:setup:${rogue.id}`, values: ['Mining', 'Skinning', 'Herbalism'] })).text().includes('only have 2 primary'));
  assert.ok((await run('select', 'randy', { customId: `rs:setup:${rogue.id}`, values: ['Mining'] })).text().includes('isn\'t one of your characters'));
  i = await run('select', 'logan', { customId: `rs:setup:${rogue.id}`, values: ['__none__', 'Mining', 'Skinning'] });
  assert.ok(i.out[0].content.includes('all set — Mining, Skinning'));
  prof.setOn(chars.main(G, 'logan').id, ['Herbalism', 'Alchemy']);
  // levels: character level + profession skill, all optional
  const al = chars.main(G, 'logan').id;
  i = await run('button', 'logan', { customId: `rs:ed:lv:${al}` });
  assert.deepStrictEqual(i.modal.components.map((r) => r.components[0].label), ['Character level (1–60, optional)', 'Herbalism skill (1–300, optional)', 'Alchemy skill (1–300, optional)', 'Cooking skill (1–300, optional)', 'Fishing skill (1–300, optional)'], 'Cooking and Fishing are always offered');
  assert.strictEqual(i.modal.components[0].components[0].value, '42');
  assert.ok((await run('modal', 'logan', { customId: `rs:lv:${al}`, fields: { level: '47', 'sk:Herbalism': '301', 'sk:Alchemy': '' } })).text().includes('isn\'t a Herbalism skill'));
  await run('modal', 'logan', { customId: `rs:lv:${al}`, fields: { level: '47', 'sk:Herbalism': '300', 'sk:Alchemy': '265' } });
  assert.ok(chars.get(al).level === 47 && chars.get(al).prof_skill === 'Herbalism:300,Alchemy:265');
  await run('modal', 'logan', { customId: `rs:lv:${al}`, fields: { level: '', 'sk:Herbalism': '300', 'sk:Alchemy': '' } });
  assert.ok(chars.get(al).level === null && chars.get(al).prof_skill === 'Herbalism:300', 'blank clears');
  await run('modal', 'logan', { customId: `rs:lv:${al}`, fields: { level: '47', 'sk:Herbalism': '300', 'sk:Alchemy': '265' } });
  // a Cooking/Fishing skill typed in the Levels form adds that profession
  const cs = chars.main(G, 'carson');
  i = await run('button', 'carson', { customId: `rs:ed:lv:${cs.id}` });
  assert.deepStrictEqual(i.modal.components.map((r) => r.components[0].custom_id), ['level', 'sk:Cooking', 'sk:Fishing']);
  await run('modal', 'carson', { customId: `rs:lv:${cs.id}`, fields: { level: '', 'sk:Cooking': '', 'sk:Fishing': '225' } });
  assert.ok(chars.get(cs.id).professions === 'Fishing' && chars.get(cs.id).prof_skill === 'Fishing:225' && chars.get(cs.id).prof_set === 1, JSON.stringify(chars.get(cs.id)));
  await run('modal', 'carson', { customId: `rs:lv:${cs.id}`, fields: { level: '', 'sk:Cooking': '', 'sk:Fishing': '' } });
  assert.ok(chars.get(cs.id).professions === 'Fishing' && chars.get(cs.id).prof_skill === '', 'blank clears the skill but keeps the profession');
  await run('modal', 'carson', { customId: `rs:lv:${cs.id}`, fields: { level: '', 'sk:Cooking': '', 'sk:Fishing': '225' } });
  await settle();
  assert.strictEqual(ch.sent.length, 1, 'edits the same message, never posts a new one');
  const e = board().embeds[0];
  assert.ok(e.description.includes('**3 members**\n🛡️ 1 tanks · 💚 1 healers · ⚔️ 1 dps'), e.description);
  const field = (start) => e.fields.find((f) => f.name.includes(start)).value;
  assert.ok(field('Ranged').includes('**Aluzu** · Shadow Priest · 47\n-# <@logan> · Herbalism 300 · Alchemy 265\n-# └ ') && field('Ranged').includes('**Logrog** · Combat Rogue · Mining · Skinning'), field('Ranged'));
  assert.ok(field('Tank').includes('**Metro**') && field('Heal').includes('**Carsonchills**'));
  assert.ok(!field('Melee').includes('Logrog'), 'alts are listed under their main, not as members');

  // ---- Add an alt: no "main?" question, lands under the main ----
  assert.ok((await run('button', 'stranger', { customId: 'rs:alt' })).text().includes('Add your main first'));
  i = await run('button', 'carson', { customId: 'rs:alt' });
  assert.ok(i.out[0].content.includes('New alt for **Carsonchills**') && i.out[0].components[0].components[0].custom_id === 'rs:cls:alt');
  i = await run('select', 'carson', { customId: 'rs:cls:alt', values: ['Mage'] });
  assert.strictEqual(i.out[0].components[0].components[0].custom_id, 'rs:spec:Mage:alt');
  i = await run('select', 'carson', { customId: 'rs:spec:Mage:alt', values: ['Frost|ranged'] });
  assert.ok(i.modal.custom_id === 'rs:name:Mage:Frost:ranged:alt' && i.modal.title === 'Alt: Frost Mage');
  assert.deepStrictEqual(i.modal.components.map((r) => r.components[0].custom_id), ['name', 'level'], 'no main question for an alt');
  assert.ok((await run('modal', 'carson', { customId: 'rs:name:Mage:Frost:ranged:alt', fields: { name: 'carsonchills', level: '' } })).text().includes('is your main — give your alt a different name'));
  i = await run('modal', 'carson', { customId: 'rs:name:Mage:Frost:ranged:alt', fields: { name: 'Frostychills', level: '22' } });
  assert.ok(i.text().includes('Added **Frostychills** — Frost Mage, an alt') && i.text().includes('Last step'), i.text());
  assert.strictEqual(chars.main(G, 'carson').name, 'Carsonchills', 'main unchanged');
  await run('select', 'carson', { customId: `rs:setup:${chars.byName(G, 'carson', 'Frostychills').id}`, values: ['Tailoring', 'Enchanting'] });
  await settle();
  const heal = board().embeds[0].fields.find((f) => f.name.includes('Heal')).value;
  assert.ok(heal.includes('**Carsonchills** · Restoration Shaman\n-# <@carson> · Fishing 225\n-# └ ') && heal.includes('**Frostychills** · Frost Mage · 22 · Tailoring · Enchanting'), heal);
  assert.ok(!board().embeds[0].fields.find((f) => f.name.includes('Ranged')).value.includes('Frostychills'), 'alts aren\'t counted as members');

  // same name again = update the spec
  await run('modal', 'logan', { customId: 'rs:name:Priest:Discipline:healer', fields: { name: 'Aluzu', main: '' } });
  assert.strictEqual(chars.main(G, 'logan').spec, 'Discipline');
  assert.strictEqual(chars.list(G, 'logan').length, 2);

  // ---- edit character: pick which one, then spec / off-spec / professions / rename / main / remove ----
  assert.ok((await run('button', 'nobody', { customId: 'rs:edit' })).text().includes('not on the roster yet'));
  i = await run('button', 'logan', { customId: 'rs:edit' });
  const picker = i.out[0].components[0].components[0];
  assert.strictEqual(picker.custom_id, 'rs:pick:edit');
  const ids = Object.fromEntries(chars.list(G, 'logan').map((c) => [c.name, c.id]));
  const aluzu = ids.Aluzu;
  assert.ok((await run('select', 'randy', { customId: 'rs:pick:edit', values: [String(aluzu)] })).text().includes('isn\'t one of your characters'));
  i = await run('select', 'logan', { customId: 'rs:pick:edit', values: [String(aluzu)] });
  let p = i.out[0];
  assert.ok(p.content.includes('**Aluzu** — Discipline Priest · ⭐ main') && p.content.includes('Level: **47** · Off-spec: **none**') && p.content.includes('Professions: **Herbalism 300, Alchemy 265**'), p.content);
  assert.deepStrictEqual(p.components.map((r) => r.components[0].custom_id), [`rs:ed:spec:${aluzu}`, `rs:ed:off:${aluzu}:edit`, `rs:ed:prof:${aluzu}`, `rs:ed:gear:${aluzu}`, `rs:ed:lv:${aluzu}`]);
  assert.deepStrictEqual(p.components[3].components[0].options.map((o) => o.label), ['Herbalist\'s Gloves', 'Enchant Gloves - Herbalism', 'Enchant Gloves - Advanced Herbalism'], 'gear only for their gathering professions');
  assert.ok(p.components[2].components[0].options.filter((o) => o.default).map((o) => o.value).join() === 'Alchemy,Herbalism', 'current professions are pre-ticked');
  assert.ok(!p.components[1].components[0].options.some((o) => o.value === 'Discipline|healer'), 'off-spec menu leaves out the main spec');
  const ed = (what, values, user = 'logan', mode = '') => run('select', user, { customId: `rs:ed:${what}:${aluzu}${mode}`, values });
  // main spec back to Shadow
  i = await ed('spec', ['Shadow|ranged']);
  assert.ok(i.out[0].content.includes('— Shadow Priest') && chars.get(aluzu).role === 'ranged');
  // off-spec: Holy healer
  i = await ed('off', ['Holy|healer'], 'logan', ':edit');
  assert.ok(i.out[0].content.includes('Off-spec: **Holy (Healer)**'), i.out[0].content);
  assert.ok((await ed('off', ['Holy|healer'], 'randy', ':edit')).text().includes('isn\'t one of your characters'));
  // professions: too many primaries is refused; secondaries are fine
  assert.ok((await ed('prof', ['Alchemy', 'Herbalism', 'Mining'])).text().includes('only have 2 primary'));
  i = await ed('prof', ['Alchemy', 'Herbalism', 'Cooking', 'First Aid']);
  assert.ok(i.out[0].content.includes('Professions: **Alchemy 265, Herbalism 300, Cooking, First Aid**'));
  // switching the main spec to the off-spec clears the off-spec
  await ed('spec', ['Holy|healer']);
  assert.ok(chars.get(aluzu).spec === 'Holy' && !chars.get(aluzu).offspec);
  await ed('spec', ['Shadow|ranged']);
  await ed('off', ['Holy|healer'], 'logan', ':edit');
  // rename
  i = await run('button', 'logan', { customId: `rs:ed:name:${aluzu}` });
  assert.ok(i.modal.custom_id === `rs:nm:${aluzu}` && i.modal.components[0].components[0].value === 'Aluzu');
  assert.ok((await run('modal', 'logan', { customId: `rs:nm:${aluzu}`, fields: { name: 'logrog' } })).text().includes('already have a character called **Logrog**'));
  await run('modal', 'logan', { customId: `rs:nm:${aluzu}`, fields: { name: 'aluzu the great' } });
  assert.strictEqual(chars.get(aluzu).name, 'Aluzu The Great');
  // the quick Off-spec button
  i = await run('select', 'logan', { customId: 'rs:pick:off', values: [String(ids.Logrog)] });
  assert.ok(i.out[0].content.includes('Off-spec: **none**') && i.out[0].components.length === 1);
  // skill gear: Logrog skins with Pip's Skinner + a glove enchant (only the best glove enchant counts)
  const lr = ids.Logrog;
  i = await run('select', 'logan', { customId: 'rs:pick:edit', values: [String(lr)] });
  const gearMenu = i.out[0].components.find((r) => r.components[0].custom_id === `rs:ed:gear:${lr}`).components[0];
  assert.ok(gearMenu.options.some((o) => o.value === 'pips' && o.description === '+10 Skinning · The Beast, UBRS · also a skinning knife'));
  assert.ok(gearMenu.options.some((o) => o.value === 'mhelm') && gearMenu.min_values === 0);
  i = await run('select', 'logan', { customId: `rs:ed:gear:${lr}`, values: ['pips', 'gskin', 'gskin2', 'mhelm'] });
  assert.ok(i.out[0].content.includes('Mining (+5 gear), Skinning (+20 gear)'), i.out[0].content);
  await run('modal', 'logan', { customId: `rs:lv:${lr}`, fields: { level: '60', 'sk:Mining': '280', 'sk:Skinning': '300' } });
  assert.ok(chars.get(lr).prof_skill === 'Mining:280,Skinning:300');
  assert.ok((await run('select', 'randy', { customId: `rs:ed:gear:${lr}`, values: [] })).text().includes('isn\'t one of your characters'));
  i = await run('select', 'logan', { customId: `rs:ed:off:${ids.Logrog}:off`, values: ['Subtlety|melee'] });
  assert.ok(i.out[0].content.includes('Off-spec: **Subtlety (Melee)**') && i.out[0].components.length === 1, 'stays on the small off-spec panel');
  // make main, then remove (asks first)
  i = await run('button', 'logan', { customId: `rs:ed:main:${ids.Logrog}` });
  assert.strictEqual(chars.main(G, 'logan').name, 'Logrog');
  assert.ok(i.out[0].components.at(-1).components[2].disabled, 'make-main greys out once it is the main');
  i = await run('button', 'logan', { customId: `rs:ed:rm:${aluzu}` });
  assert.ok(i.out[0].content.includes('Remove **Aluzu The Great**') && chars.list(G, 'logan').length === 2, 'nothing removed until confirmed');
  i = await run('button', 'logan', { customId: `rs:ed:back:${aluzu}` });
  assert.ok(i.out[0].content.includes('Off-spec: **Holy (Healer)**'), 'Keep it goes back to the panel');
  assert.ok((await run('button', 'randy', { customId: `rs:rmok:${aluzu}` })).text().includes('isn\'t one of your characters'));
  chars.setOffspec(G, 'carson', chars.main(G, 'carson').id, 'Elemental', 'ranged'); // a healer who can also dps
  await settle();
  const fe = board().embeds[0];
  assert.ok(fe.description.includes('💚 1 healers · ⚔️ 1 dps\n-# Off-specs: +1 dps'), fe.description);
  assert.ok(!fe.description.includes('Aluzu'), 'only mains count');
  assert.ok(fe.fields.find((f) => f.name.includes('Melee')).value.includes('-# off-spec Subtlety ⚔️'), JSON.stringify(fe.fields));
  assert.ok(fe.fields.find((f) => f.name.includes('Melee')).value.includes('Mining 280 +5 → 285 · Skinning 300 +20 → 320'));
  assert.ok(fe.description.includes('🔪 **Can skin raid bosses** (315+)\n-# Logrog (320)'), fe.description);
  // dropping Skinning drops its gear too
  prof.setOn(lr, ['Mining']);
  assert.strictEqual(chars.get(lr).prof_gear, 'mhelm');
  prof.setOn(lr, ['Mining', 'Skinning']);
  i = await run('button', 'logan', { customId: `rs:rmok:${aluzu}` });
  assert.ok(i.out[0].content.includes('Removed **Aluzu The Great**') && chars.list(G, 'logan').length === 1);
  await settle();
  assert.ok(!board().embeds[0].description.includes('Aluzu') && board().embeds[0].fields.find((f) => f.name.includes('Melee')).value.includes('**Logrog**'));

  // ---- officers can edit anyone's characters ----
  i = await run('button', 'randy', { customId: 'rs:edit' });
  assert.ok(i.text().includes('not on the roster yet'), 'regular members only get their own');
  i = await run('button', 'carson', { customId: 'rs:edit' });
  const whoMenu = i.out[0].components.at(-1).components[0];
  assert.strictEqual(whoMenu.custom_id, 'rs:who:edit', 'officers get an "edit someone else\'s" picker');
  assert.ok((await run('select', 'randy', { customId: 'rs:who:edit', values: ['logan'] })).text().includes('Only officers'));
  i = await run('select', 'carson', { customId: 'rs:who:edit', values: ['logan'] });
  const lone = chars.list(G, 'logan');
  const target = lone[0];
  assert.ok(i.out[0].content.includes(`🛡️ Editing <@logan>'s character`) || i.out[0].content.includes('Which of <@logan>'), i.out[0].content);
  i = await run('modal', 'carson', { customId: `rs:lv:${target.id}`, fields: { level: '60' } });
  assert.strictEqual(chars.get(target.id).level, 60);
  assert.ok(i.out[0].content.includes('Level: **60**') && i.out[0].content.includes("Editing <@logan>'s character"), 'panel refreshed for the officer');
  assert.ok(w.interaction('button', 'logan', { customId: 'x' }).member.roles.cache.some((r) => r.name === 'Level 60'), 'the owner got the role, not the officer');
  await run('modal', 'carson', { customId: `rs:nm:${target.id}`, fields: { name: 'Logrog The Bold' } });
  assert.strictEqual(chars.get(target.id).name, 'Logrog The Bold');
  assert.strictEqual(chars.get(target.id).user_id, 'logan', 'still theirs');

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
