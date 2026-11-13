// The professions reader, checked against the real posts from <peon>'s #professions channel.
process.env.DB_PATH = ':memory:';
const assert = require('assert');
const { chars, settings } = require('../src/db');
const prof = require('../src/professions');

const G = 'G1';
const posts = [ // oldest first, exactly as posted
  ['alumnu', 'list your professions here @everyone'], ['alumnu', 'mining herbalism'], ['anxelic', 'skinning leatherworking'],
  ['isza22', 'Azorius Skylance: enchanting and taloring\nBianca Davri: smith and mineing'], ['zillux', 'mining and blacksmithing'],
  ['tacticalshrub', 'Tailoring and enchanting'], ['trox', 'skinning/leather'], ['crabcakes', 'herbalism/alchemy'],
  ['carson', 'Skinning leatherworking'], ['wind', 'herbalism/alchemy'], ['wind', 'we need an engineer huh?'],
  ['sylasas', 'tailoring/enchanting'], ['brodyst', 'I haven’t picked yet, should I do engineer'], ['brodyst', 'I’m mage'],
  ['wind', 'i think im gonna go engineer instead of alchemy since this is my pvp toon'], ['nillyj', 'herbalism and alchemy'],
  ['wayyfarer', 'herbalism and alchemy'], ['wayyfarer', 'forgor'], ['brodyst', 'engineer mining'], ['lavus', 'blacksmithing mining'],
];
// Who already had characters when the scan ran (anxelic has two; the main gets the professions).
const add = (u, name, cls, spec, role, makeMain) => chars.upsert(G, u, { name, cls, spec, role, makeMain });
add('alumnu', 'AluMinu', 'Priest', 'Shadow', 'ranged');
add('anxelic', 'AeloriaMoondancer', 'Druid', 'Feral', 'melee');
add('anxelic', 'Aeloria', 'Druid', 'Restoration', 'healer');
add('zillux', 'BoomWaddup', 'Warrior', 'Protection', 'tank');
add('carson', 'YumiZumi', 'Shaman', 'Restoration', 'healer');
add('wind', 'Wind', 'Druid', 'Feral', 'tank');
add('brodyst', 'DannyTransmission', 'Mage', 'Frost', 'ranged');
add('nillyj', 'BogartBingle', 'Warlock', 'Affliction', 'ranged');

(async () => {
  const msgs = posts.map(([u, content], n) => ({ id: String(1000 + n), author: { id: u, username: u }, content })).reverse();
  const report = await prof.scan(G, async (before) => (before ? [] : msgs));
  const of = (u, name) => prof.list(chars.byName(G, u, name).professions);

  assert.deepStrictEqual(of('alumnu', 'AluMinu'), ['Mining', 'Herbalism']);
  assert.deepStrictEqual(of('anxelic', 'AeloriaMoondancer'), ['Skinning', 'Leatherworking']);
  assert.deepStrictEqual(of('anxelic', 'Aeloria'), [], 'alt untouched');
  assert.deepStrictEqual(of('zillux', 'BoomWaddup'), ['Mining', 'Blacksmithing']);
  assert.deepStrictEqual(of('carson', 'YumiZumi'), ['Skinning', 'Leatherworking']);
  assert.deepStrictEqual(of('wind', 'Wind'), ['Herbalism', 'Engineering'], '"engineer instead of alchemy" swaps; the question is ignored');
  assert.deepStrictEqual(of('brodyst', 'DannyTransmission'), ['Engineering', 'Mining'], '"should I do engineer" is not an answer');
  assert.deepStrictEqual(of('nillyj', 'BogartBingle'), ['Herbalism', 'Alchemy']);
  assert.strictEqual(report.applied.length, 7);

  // People with no character yet are remembered, by character name where they gave one.
  const waiting = Object.fromEntries(prof.claims.all(G).map((c) => [`${c.user_id}:${c.char_name || ''}`, c.professions]));
  assert.deepStrictEqual(waiting, {
    'isza22:Azorius Skylance': 'Enchanting,Tailoring', 'isza22:Bianca Davri': 'Blacksmithing,Mining',
    'tacticalshrub:': 'Tailoring,Enchanting', 'trox:': 'Skinning,Leatherworking', 'crabcakes:': 'Herbalism,Alchemy',
    'sylasas:': 'Tailoring,Enchanting', 'wayyfarer:': 'Herbalism,Alchemy', 'lavus:': 'Blacksmithing,Mining',
  });

  // …and attached the moment they add the character.
  add('isza22', 'Bianca Davri', 'Paladin', 'Holy', 'healer');
  assert.deepStrictEqual(prof.applyClaims(G, 'isza22'), ['Bianca Davri']);
  assert.deepStrictEqual(of('isza22', 'Bianca Davri'), ['Blacksmithing', 'Mining']);
  // "Azorius Skylance" was posted; a character called just "Azorius" still gets it
  add('isza22', 'Azorius', 'Mage', 'Fire', 'ranged');
  assert.deepStrictEqual(prof.applyClaims(G, 'isza22'), ['Azorius']);
  assert.deepStrictEqual(of('isza22', 'Azorius'), ['Enchanting', 'Tailoring']);
  add('lavus', 'Lavus', 'Warrior', 'Fury', 'melee');
  prof.applyClaims(G, 'lavus');
  assert.deepStrictEqual(of('lavus', 'Lavus'), ['Blacksmithing', 'Mining']);

  // Live posts once the channel is set.
  settings.set(G, { professions_channel_id: 'prof-chan' });
  const live = (u, content, channelId = 'prof-chan') => prof.onPost({ guildId: G, channelId, author: { id: u }, content });
  live('alumnu', 'dropped mining for tailoring');
  assert.deepStrictEqual(of('alumnu', 'AluMinu'), ['Mining', 'Tailoring'], 'a plain new post replaces the list');
  live('alumnu', 'going enchanting instead of mining');
  assert.deepStrictEqual(of('alumnu', 'AluMinu'), ['Tailoring', 'Enchanting']);
  assert.strictEqual(live('alumnu', 'anyone got a herbalist?'), null, 'questions ignored');
  assert.strictEqual(live('alumnu', 'mining', 'general'), null, 'other channels ignored');

  // Spellings people use.
  assert.deepStrictEqual(prof.find('LW, BS, engi, alch, ench, herb, skin, tayloring, first aid, cooking, fishin'),
    ['Leatherworking', 'Blacksmithing', 'Engineering', 'Alchemy', 'Enchanting', 'Herbalism', 'Skinning', 'Tailoring', 'First Aid', 'Cooking', 'Fishing']);
  assert.deepStrictEqual(prof.find('this is mine, im mining'), ['Mining'], '"mine" the word is not mining');

  const ov = Object.fromEntries(prof.overview(G).map((r) => [r.profession, r.people.length]));
  assert.ok(ov.Herbalism >= 4 && ov.Engineering === 2);
  console.log('✅ professions reader handles the real #professions posts');
})().catch((e) => { console.error(e); process.exit(1); });
