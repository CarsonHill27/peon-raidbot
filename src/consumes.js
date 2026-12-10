// Raid consumables per class and spec for WoW: Forever, with Wowhead links. Shown by the "My consumes" button on raid
// posts and /consumes. Built from Wowhead's Forever consumables guide and swingtimer.com's Forever sims (Dec 2026) —
// edit freely as the guild learns what works.
//
// raidFlask: the new Natural Flasks (+30 Stamina plus a bonus) that only work in Hyjal Summit, Barrow Deeps and
// Mount Hyjal. Their recipes are expected to drop in those raids.
const link = (name) => `https://www.wowhead.com/forever/search?q=${encodeURIComponent(name)}`;

const HEALER = {
  role: 'healer',
  flask: ['Flask of Distilled Wisdom'],
  raidFlask: 'Natural Flask of Aggression or Natural Flask of Swiftness',
  elixirs: ['Greater Mageblood Elixir', 'Greater Cleric\'s Elixir'],
  food: ['Sage\'s Tea', 'Nightfin Soup'],
  weapon: ['Brilliant Mana Oil'],
  potions: ['Major Mana Potion'],
  extras: ['Demonic Rune', 'Dark Rune', 'Cerebral Cortex Compound'],
};
const CASTER = (school) => ({
  role: 'caster',
  flask: ['Flask of Supreme Power'],
  raidFlask: 'Natural Flask of Accuracy (if you\'re short on hit — Supreme Power is still the bigger number)',
  elixirs: ['Greater Arcane Elixir', ...school],
  food: ['Lobster Stew', 'Baked Salmon'],
  weapon: ['Brilliant Wizard Oil'],
  potions: ['Major Mana Potion', 'Major Spellblasting Potion'],
  extras: ['Demonic Rune', 'Cerebral Cortex Compound'],
});
const TANK = (weapon) => ({
  role: 'tank',
  flask: ['Flask of the Titans', 'Flask of Chromatic Resistance (magic-heavy fights)'],
  elixirs: ['Elixir of the Phalanx', 'Gift of Arthas', 'Elixir of the Mongoose', 'Juju Power'],
  food: ['Savory Turtle Stew', 'Dragonbreath Chili'],
  weapon,
  potions: ['Greater Stoneshield Potion', 'Major Healing Potion'],
  extras: ['Lung Juice Cocktail', 'Rumsey Rum Black Label', 'Major Healthstone'],
});

const builds = {
  warrior_dps: {
    label: 'Warrior — Arms / Fury', cls: 'Warrior', role: 'melee',
    flask: ['Flask of the Titans'], raidFlask: 'Natural Flask of Precision',
    elixirs: ['Elixir of the Mongoose', 'Juju Power', 'Juju Might'],
    food: ['Smoked Desert Dumplings', 'Dragonbreath Chili'],
    weapon: ['Dense Sharpening Stone', 'Dense Weightstone (maces)'],
    potions: ['Mighty Rage Potion', 'Major Healing Potion'],
    extras: ['R.O.I.D.S.', 'Rumsey Rum Black Label', 'Goblin Sapper Charge (engineers)'],
  },
  warrior_tank: { label: 'Warrior — Protection', cls: 'Warrior', ...TANK(['Dense Sharpening Stone']), potions: ['Greater Stoneshield Potion', 'Mighty Rage Potion', 'Major Healing Potion'] },
  rogue: {
    label: 'Rogue', cls: 'Rogue', role: 'melee',
    flask: ['Flask of the Titans'], raidFlask: 'Natural Flask of Precision',
    elixirs: ['Elixir of the Mongoose', 'Elixir of Greater Strength', 'Juju Might'],
    food: ['Swiftstrike Steak', 'Dragonbreath Chili'],
    weapon: ['Instant Poison VI (main hand)', 'Deadly Poison IV (off hand)', 'Dense Sharpening Stone (stacks with poisons)'],
    potions: ['Major Frenzy Potion', 'Thistle Tea', 'Major Healing Potion'],
    extras: ['Ground Scorpok Assay', 'Goblin Sapper Charge (engineers)'],
  },
  hunter: {
    label: 'Hunter', cls: 'Hunter', role: 'ranged',
    flask: ['Flask of the Titans'], raidFlask: 'Natural Flask of Aggression',
    elixirs: ['Elixir of the Mongoose', 'Juju Might'],
    food: ['Swiftstrike Steak', 'Dragonbreath Chili'],
    weapon: [],
    potions: ['Major Frenzy Potion', 'Major Mana Potion'],
    extras: ['Ground Scorpok Assay', 'Demonic Rune', 'Goblin Sapper Charge (engineers)'],
  },
  mage: { label: 'Mage', cls: 'Mage', ...CASTER(['Elixir of Greater Firepower (fire)', 'Elixir of Frost Power (frost)', 'Greater Mageblood Elixir']), extras: ['Demonic Rune', 'Cerebral Cortex Compound', 'Mana gems (conjure your own)'] },
  warlock: { label: 'Warlock', cls: 'Warlock', ...CASTER(['Elixir of Shadow Power', 'Elixir of Greater Firepower (fire builds)']), weapon: ['Brilliant Wizard Oil', 'Major Spellstone or Major Firestone'], food: ['Baked Salmon'], extras: ['Demonic Rune', 'Major Healthstone'] },
  priest_shadow: { label: 'Priest — Shadow', cls: 'Priest', ...CASTER(['Elixir of Shadow Power']), food: ['Baked Salmon'] },
  priest_heal: { label: 'Priest — Holy / Discipline', cls: 'Priest', ...HEALER },
  druid_balance: { label: 'Druid — Balance', cls: 'Druid', ...CASTER(['Elixir of Nature Power']), food: ['Lobster Stew'] },
  druid_cat: {
    label: 'Druid — Feral (cat)', cls: 'Druid', role: 'melee',
    flask: ['Flask of the Titans'], raidFlask: 'Natural Flask of Precision or Natural Flask of Aggression',
    elixirs: ['Elixir of the Mongoose', 'Juju Power', 'Juju Might'],
    food: ['Swiftstrike Steak', 'Dragonbreath Chili'],
    weapon: ['Dense Weightstone (stones work on Feral attacks)'],
    potions: ['Major Frenzy Potion', 'Mighty Rage Potion'],
    extras: ['Ground Scorpok Assay', 'Goblin Sapper Charge (engineers)'],
  },
  druid_bear: { label: 'Druid — Feral (bear)', cls: 'Druid', ...TANK(['Dense Weightstone (stones work on Feral attacks)']), potions: ['Greater Stoneshield Potion', 'Mighty Rage Potion', 'Major Healing Potion'] },
  druid_resto: { label: 'Druid — Restoration', cls: 'Druid', ...HEALER },
  paladin_holy: { label: 'Paladin — Holy', cls: 'Paladin', ...HEALER },
  paladin_prot: {
    label: 'Paladin — Protection', cls: 'Paladin', ...TANK(['Brilliant Wizard Oil (spell power drives Prot threat)']),
    flask: ['Flask of the Titans', 'Flask of Supreme Power (more threat)'],
    elixirs: ['Elixir of the Phalanx', 'Greater Arcane Elixir', 'Gift of Arthas'],
    food: ['Baked Salmon', 'Dragonbreath Chili'],
    potions: ['Greater Stoneshield Potion', 'Major Mana Potion'],
  },
  paladin_ret: {
    label: 'Paladin — Retribution', cls: 'Paladin', role: 'melee',
    flask: ['Flask of Supreme Power'], raidFlask: 'Natural Flask of Precision',
    elixirs: ['Elixir of the Mongoose', 'Elixir of Holy Power', 'Greater Arcane Elixir'],
    food: ['Lobster Stew', 'Dragonbreath Chili'],
    weapon: ['Shadow Oil'],
    potions: ['Major Mana Potion', 'Major Spellblasting Potion'],
    extras: ['Juju Power', 'R.O.I.D.S.', 'Juju Might'],
  },
  shaman_ele: { label: 'Shaman — Elemental', cls: 'Shaman', ...CASTER(['Elixir of Nature Power']), food: ['Baked Salmon'] },
  shaman_enh: {
    label: 'Shaman — Enhancement', cls: 'Shaman', role: 'melee',
    flask: ['Flask of Supreme Power'], raidFlask: 'Natural Flask of Precision',
    elixirs: ['Elixir of the Mongoose', 'Elixir of Nature Power', 'Juju Power'],
    food: ['Baked Salmon', 'Dragonbreath Chili'],
    weapon: ['Frost Oil (main hand)'],
    potions: ['Major Mana Potion'],
    extras: ['R.O.I.D.S.', 'Juju Might', 'Goblin Sapper Charge (engineers)'],
  },
  shaman_resto: { label: 'Shaman — Restoration', cls: 'Shaman', ...HEALER },
};

// Which list fits a character.
function buildFor(cls, spec, role) {
  const pick = {
    Warrior: () => (role === 'tank' ? 'warrior_tank' : 'warrior_dps'),
    Rogue: () => 'rogue', Hunter: () => 'hunter', Mage: () => 'mage', Warlock: () => 'warlock',
    Priest: () => (spec === 'Shadow' ? 'priest_shadow' : 'priest_heal'),
    Druid: () => (spec === 'Balance' ? 'druid_balance' : spec === 'Restoration' ? 'druid_resto' : role === 'tank' ? 'druid_bear' : 'druid_cat'),
    Paladin: () => (spec === 'Holy' ? 'paladin_holy' : spec === 'Protection' ? 'paladin_prot' : 'paladin_ret'),
    Shaman: () => (spec === 'Elemental' ? 'shaman_ele' : spec === 'Enhancement' ? 'shaman_enh' : 'shaman_resto'),
  }[cls];
  return pick ? pick() : null;
}

// Rules that apply to everyone (from the Wowhead guide).
const rules = [
  'One flask (2 hrs, lasts through death). One battle-type elixir per stat — the same stat never stacks.',
  'Elixirs drop on death, so bring spares. Potions and runes/healthstones each share a 2-minute cooldown.',
  'One Well Fed food, but **Dragonbreath Chili** stacks with it. Weapon oils/stones stack with imbues (poisons, Windfury, Spellstone).',
];

// ---------- the raid shopping list ----------
// Rough amounts per person for one raid night (~3 hours) — the shopping list multiplies by these. Tweak freely.
const perNight = { flask: 2, elixirs: 3, food: 2, weapon: 4, potions: 3, extras: 1 };
const categories = [['flask', '🧪 Flasks'], ['elixirs', '⚗️ Elixirs'], ['food', '🍖 Food'], ['weapon', '🗡️ Weapon'], ['potions', '💊 Potions'], ['extras', '➕ Extras']];

// Where an item comes from: an order desk (so it can go on the order board), or a short note for things nobody crafts.
function sourceOf(name, cat) {
  const config = require('./config');
  const lower = name.toLowerCase();
  const onMenu = Object.entries(config.commissions).find(([, d]) => Object.values(d.menu || {}).flat().some((x) => x.toLowerCase() === lower));
  if (onMenu) return { desk: onMenu[0] };
  const rules = [
    [/wizard oil|mana oil/i, { desk: 'Enchanting' }],
    [/poison/i, { note: 'rogues make their own' }],
    [/juju/i, { note: 'Winterspring quest' }],
    [/scorpok|r\.o\.i\.d\.s|lung juice|cerebral cortex/i, { note: 'Blasted Lands quest' }],
    [/rune/i, { note: 'drops' }],
    [/healthstone|spellstone|firestone/i, { note: 'warlocks make it' }],
    [/mana gem/i, { note: 'mages make it' }],
    [/rumsey/i, { note: 'vendor' }],
    [/sharpening stone|weightstone/i, { desk: 'Blacksmithing' }],
    [/sapper|grenade|dynamite/i, { desk: 'Engineering' }],
    [/oil|elixir|flask|potion|gift of arthas|mageblood/i, { desk: 'Alchemy' }],
  ];
  const hit = rules.find(([re]) => re.test(name));
  if (hit) return hit[1];
  return cat === 'food' || /chili|tea|steak|stew|soup|salmon|dumpling/i.test(name) ? { desk: 'Cooking' } : { note: '' };
}

// Adds up everyone's list: one line per item with how many people use it and a rough total for the night.
// Only the main flask counts (the others in a list are alternatives). `people`: [{ class, spec, role, name }].
function shoppingList(people) {
  const items = new Map();
  for (const p of people) {
    const b = builds[buildFor(p.class, p.spec, p.role)];
    if (!b) continue;
    for (const [cat] of categories) {
      for (const raw of cat === 'flask' ? (b.flask || []).slice(0, 1) : b[cat] || []) {
        const m = raw.match(/^(.*?)(?:\s*\((.*)\))?$/);
        const key = `${cat}|${m[1].toLowerCase()}`;
        if (!items.has(key)) items.set(key, { cat, name: m[1], note: m[2] || null, who: new Set(), ...sourceOf(m[1], cat) });
        items.get(key).who.add(p.name);
      }
    }
  }
  return [...items.values()].map((x) => ({ ...x, people: x.who.size, qty: Math.min(200, x.who.size * perNight[x.cat]) }))
    .sort((a, b) => b.people - a.people || a.name.localeCompare(b.name));
}

module.exports = { builds, buildFor, link, rules, perNight, categories, sourceOf, shoppingList };
