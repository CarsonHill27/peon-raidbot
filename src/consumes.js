// Raid consumables per class and spec for WoW: Forever, with Wowhead links. Shown by the "My consumes" button on raid
// posts and /consumes. Two tiers: 🏆 full (these `builds` — the default since Dec 19) and 💰 budget (further down). Built from Wowhead's Forever consumables guide and swingtimer.com's Forever sims (Dec 2026) —
// edit freely as the guild learns what works.
//
// raidFlask: the new Natural Flasks: +30 Stamina everywhere, plus a 2% bonus that only works in Hyjal Summit, Barrow Deeps
// and Mount Hyjal (Aggression crit, Accuracy hit, Precision less dodged/parried, Swiftness haste). Live values, checked
// Dec 26; the +60 Stamina / 4–5% numbers some guides still show are from the beta.
// Dec 22 (not in the official notes, found in the game data): Dragonbreath Chili, Shadow Oil and Frost Oil stopped scaling
// with spell power. Ret and Enhancement moved to sharpening stones, and casters dropped the chili.
// No Brilliant oils: both formulas need Zandalar Tribe rep, which comes from Zul'Gurub — not in Forever yet (Dec 2026).
// Put them back in the weapon slots if ZG comes out.
const link = (name) => `https://www.wowhead.com/forever/search?q=${encodeURIComponent(name)}`;

const HEALER = {
  role: 'healer',
  flask: ['Flask of Distilled Wisdom'],
  raidFlask: 'Flask of Natural Aggression or Flask of Natural Swiftness (only if you never run dry)',
  elixirs: ['Greater Mageblood Elixir', 'Greater Cleric\'s Elixir', 'Elixir of the Owl (+25 Int, +2% crit — counts for heals)'],
  food: ['Sage\'s Tea'],
  weapon: ['Lesser Mana Oil'],
  potions: ['Major Mana Potion', 'Major Mender\'s Potion (+88 healing for 30 sec, if mana is fine)'],
  extras: ['Demonic Rune', 'Dark Rune', 'Cerebral Cortex Compound'],
};
const CASTER = (school) => ({
  role: 'caster',
  flask: ['Flask of Supreme Power'],
  raidFlask: 'Flask of Natural Accuracy (if you\'re short on hit — Supreme Power is still the bigger number)',
  elixirs: ['Greater Arcane Elixir', ...school, 'Elixir of the Owl (+25 Int, +2% crit)', 'Greater Mageblood Elixir (mana regen)'],
  food: ['Lobster Stew', 'Baked Salmon'],
  weapon: ['Wizard Oil'],
  potions: ['Major Mana Potion', 'Major Spellblasting Potion'],
  extras: ['Demonic Rune', 'Cerebral Cortex Compound'],
});
const TANK = (weapon) => ({
  role: 'tank',
  flask: ['Flask of the Titans', 'Flask of Chromatic Resistance (magic-heavy fights)'],
  elixirs: ['Elixir of the Phalanx', 'Gift of Arthas', 'Elixir of the Mongoose', 'Juju Power', 'Winterfall Firewater (threat)'],
  food: ['Savory Turtle Stew', 'Dragonbreath Chili'],
  weapon,
  potions: ['Greater Stoneshield Potion', 'Major Healing Potion'],
  extras: ['Lung Juice Cocktail', 'Rumsey Rum Black Label', 'Major Healthstone'],
});

const builds = {
  warrior_dps: {
    label: 'Warrior — Arms / Fury', cls: 'Warrior', role: 'melee',
    flask: ['Flask of the Titans'], raidFlask: 'Flask of Natural Precision or Flask of Natural Accuracy (if you\'re short on hit)',
    elixirs: ['Elixir of the Mongoose', 'Juju Power', 'Juju Might'],
    food: ['Smoked Desert Dumplings', 'Dragonbreath Chili'],
    weapon: ['Dense Sharpening Stone or Dense Weightstone (main hand — weightstone for maces)'],
    potions: ['Mighty Rage Potion', 'Major Healing Potion'],
    extras: ['R.O.I.D.S.', 'Rumsey Rum Black Label', 'Goblin Sapper Charge (engineers)'],
  },
  warrior_tank: { label: 'Warrior — Protection', cls: 'Warrior', ...TANK(['Dense Sharpening Stone']), potions: ['Greater Stoneshield Potion', 'Mighty Rage Potion', 'Major Healing Potion'] },
  rogue: {
    label: 'Rogue', cls: 'Rogue', role: 'melee',
    flask: ['Flask of the Titans'], raidFlask: 'Flask of Natural Precision or Flask of Natural Accuracy (if you\'re short on hit)',
    elixirs: ['Elixir of the Mongoose', 'Elixir of Greater Strength', 'Juju Might'],
    food: ['Swiftstrike Steak', 'Dragonbreath Chili'],
    weapon: ['Instant Poison VI (main hand)', 'Deadly Poison IV (off hand)', 'Dense Sharpening Stone (main hand — stacks with the poison)'],
    potions: ['Major Frenzy Potion', 'Thistle Tea', 'Major Healing Potion'],
    extras: ['Ground Scorpok Assay', 'Goblin Sapper Charge (engineers)'],
  },
  hunter: {
    label: 'Hunter', cls: 'Hunter', role: 'ranged',
    flask: ['Flask of the Titans'], raidFlask: 'Flask of Natural Aggression',
    elixirs: ['Elixir of the Mongoose', 'Juju Might'],
    food: ['Swiftstrike Steak', 'Dragonbreath Chili'],
    weapon: [],
    potions: ['Major Frenzy Potion', 'Major Mana Potion'],
    extras: ['Ground Scorpok Assay', 'Demonic Rune', 'Goblin Sapper Charge (engineers)'],
  },
  mage: { label: 'Mage', cls: 'Mage', ...CASTER(['Elixir of Fire Power (Fire mages only)', 'Elixir of Frost Power (Frost mages only)']), extras: ['Demonic Rune', 'Cerebral Cortex Compound', 'Mana gems (conjure your own)'] },
  warlock: { label: 'Warlock', cls: 'Warlock', ...CASTER(['Elixir of Shadow Power', 'Elixir of Fire Power (Fire builds only)']), weapon: ['Wizard Oil', 'Major Spellstone or Major Firestone'], food: ['Baked Salmon'], extras: ['Demonic Rune', 'Major Healthstone'] },
  priest_shadow: { label: 'Priest — Shadow', cls: 'Priest', ...CASTER(['Elixir of Shadow Power']), food: ['Baked Salmon'] },
  priest_heal: { label: 'Priest — Holy / Discipline', cls: 'Priest', ...HEALER },
  druid_balance: { label: 'Druid — Balance', cls: 'Druid', ...CASTER(['Elixir of Nature Power']), food: ['Lobster Stew'] },
  druid_cat: {
    label: 'Druid — Feral (cat)', cls: 'Druid', role: 'melee',
    flask: ['Flask of the Titans'], raidFlask: 'Flask of Natural Precision or Flask of Natural Aggression',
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
    label: 'Paladin — Protection', cls: 'Paladin', ...TANK(['Wizard Oil (spell power drives Prot threat)']),
    flask: ['Flask of the Titans', 'Flask of Supreme Power (more threat)'],
    elixirs: ['Elixir of the Phalanx', 'Greater Arcane Elixir', 'Gift of Arthas', 'Elixir of the Mongoose (dodge)'],
    food: ['Baked Salmon', 'Dragonbreath Chili'],
    potions: ['Greater Stoneshield Potion', 'Major Mana Potion'],
  },
  paladin_ret: {
    label: 'Paladin — Retribution', cls: 'Paladin', role: 'melee',
    flask: ['Flask of Supreme Power'], raidFlask: 'Flask of Natural Accuracy (only if you\'re short on hit)',
    elixirs: ['Elixir of the Mongoose', 'Elixir of Holy Power', 'Greater Arcane Elixir'],
    food: ['Lobster Stew', 'Dragonbreath Chili'],
    weapon: ['Dense Sharpening Stone or Dense Weightstone (weightstone for maces)'],
    potions: ['Major Mana Potion', 'Major Spellblasting Potion'],
    extras: ['Juju Power', 'R.O.I.D.S.', 'Juju Might'],
  },
  shaman_ele: { label: 'Shaman — Elemental', cls: 'Shaman', ...CASTER(['Elixir of Nature Power']), food: ['Baked Salmon'] },
  shaman_enh: {
    label: 'Shaman — Enhancement', cls: 'Shaman', role: 'melee',
    flask: ['Flask of Supreme Power'], raidFlask: 'Flask of Natural Accuracy (only if you\'re short on hit)',
    elixirs: ['Elixir of the Mongoose', 'Elixir of Nature Power', 'Juju Power'],
    food: ['Baked Salmon', 'Dragonbreath Chili'],
    weapon: ['Dense Sharpening Stone or Dense Weightstone (main hand — stacks with Windfury)'],
    potions: ['Major Mana Potion'],
    extras: ['R.O.I.D.S.', 'Juju Might', 'Goblin Sapper Charge (engineers)'],
  },
  shaman_resto: { label: 'Shaman — Restoration', cls: 'Shaman', ...HEALER },
};

// ---------- 💰 the budget lists (a toggle; 🏆 full is the default) ----------
// "Good enough" consumables a small guild can actually keep up with: cheap on the auction house, or a trainer/vendor
// recipe our crafters can learn, or free (healthstones, runes, poisons, mana gems). Prices: flasks were 35–60g on
// raid day (Dec 9), ~24–32g after the Dec 11 recipe cuts, and ~19–22g on the Americas AH by Dec 18 after the Dec 17
// hotfix doubled herbs per node: cheap enough that 🏆 full is now the default. Dec 24–26: Titans, Supreme Power and
// Distilled Wisdom ~14–18g, Chromatic ~10–12g, Natural flasks ~23–50g.
// No flask on budget nights (they need Black Lotus) — the 🏆 full list (above) has them for progression bosses.
// Grindable-but-free stays in: Juju (Winterspring), the Blasted Lands buffs (repeatable quests), Winterfall Firewater,
// runes, sappers for our engineers. What's cut is the stuff that's pricey for what it gives.
const FREE = ['Major Healthstone (ask a warlock)'];
const B_HEALER = {
  elixirs: ['Greater Mageblood Elixir (the one worth paying for)', 'Greater Cleric\'s Elixir (the only +healing elixir)'],
  food: ['Sage\'s Tea'],
  weapon: ['Lesser Mana Oil'],
  potions: ['Superior Mana Potion', 'Major Healing Potion (emergencies)'],
  extras: ['Dark Rune or Demonic Rune (drops — save them up)', 'Cerebral Cortex Compound (Blasted Lands)', ...FREE],
};
const B_CASTER = (school = []) => ({
  elixirs: ['Arcane Elixir (trainer recipe)', ...school, 'Greater Mageblood Elixir (if you run dry)'],
  food: ['Baked Salmon'],
  weapon: ['Wizard Oil'],
  potions: ['Superior Mana Potion'],
  extras: ['Dark Rune or Demonic Rune (drops — save them up)', 'Cerebral Cortex Compound (Blasted Lands)', ...FREE],
});
const B_TANK = (weapon, threat = ['Juju Power (threat — Winterspring)', 'Winterfall Firewater (threat)']) => ({
  elixirs: ['Elixir of Greater Defense (vendor recipe)', 'Elixir of Greater Fortitude (vendor recipe)', 'Elixir of the Mongoose (dodge + crit, cheap)', 'Gift of Arthas (cheap)', ...threat],
  food: ['Savory Turtle Stew', 'Dragonbreath Chili (threat)'],
  weapon,
  potions: ['Greater Stoneshield Potion', 'Major Healing Potion'],
  extras: ['Lung Juice Cocktail (Blasted Lands)', 'Rumsey Rum Black Label (vendor)', ...FREE],
});
// str: Strength users (R.O.I.D.S.); otherwise Agility users (Ground Scorpok Assay). juju: Juju Power (Strength slot —
// rogues and cats get attack power from Strength too; hunters don't).
const B_MELEE = (weapon, potions = ['Major Healing Potion'], { str = true, firewater = true, juju = true } = {}) => ({
  elixirs: ['Elixir of the Mongoose (cheap on the AH)', ...(juju ? ['Juju Power (Winterspring)'] : []), ...(firewater ? ['Winterfall Firewater (drops — or the AH; lasts 30 min now)'] : [])],
  food: ['Poached Sunscale Salmon (+40 AP, vendor recipe)', 'Dragonbreath Chili (stacks with food)'],
  weapon,
  potions,
  extras: [str ? 'R.O.I.D.S. (Blasted Lands)' : 'Ground Scorpok Assay (Blasted Lands)', 'Rumsey Rum Black Label (vendor)', 'Goblin Sapper Charge (engineers)', ...FREE],
});
const budget = {
  warrior_dps: B_MELEE(['Dense Sharpening Stone or Dense Weightstone (main hand — weightstone for maces)'], ['Great Rage Potion (vendor recipe)', 'Major Healing Potion']),
  warrior_tank: { ...B_TANK(['Dense Sharpening Stone']), potions: ['Greater Stoneshield Potion', 'Great Rage Potion (vendor recipe)', 'Major Healing Potion'] },
  rogue: B_MELEE(['Instant Poison VI (main hand)', 'Deadly Poison IV (off hand)'], ['Thistle Tea', 'Major Healing Potion'], { str: false }),
  hunter: B_MELEE([], ['Superior Mana Potion', 'Major Healing Potion'], { str: false, firewater: false, juju: false }),
  mage: { ...B_CASTER(['Elixir of Fire Power (Fire mages only)', 'Elixir of Frost Power (Frost mages only)']), extras: ['Mana gems (conjure your own)', 'Cerebral Cortex Compound (Blasted Lands)', ...FREE] },
  warlock: { ...B_CASTER(['Elixir of Shadow Power']), elixirs: ['Arcane Elixir (trainer recipe)', 'Elixir of Shadow Power'], weapon: ['Wizard Oil', 'Major Spellstone or Major Firestone'] },
  priest_shadow: B_CASTER(['Elixir of Shadow Power']),
  priest_heal: B_HEALER,
  druid_balance: B_CASTER(['Elixir of Nature Power']),
  druid_cat: B_MELEE(['Dense Weightstone (stones work on Feral attacks)']),
  druid_bear: { ...B_TANK(['Dense Weightstone (stones work on Feral attacks)']), potions: ['Greater Stoneshield Potion', 'Great Rage Potion (vendor recipe)', 'Major Healing Potion'] },
  druid_resto: B_HEALER,
  paladin_holy: B_HEALER,
  paladin_prot: { ...B_TANK(['Wizard Oil (spell power drives Prot threat)'], []), elixirs: ['Arcane Elixir (threat)', 'Elixir of Greater Defense (vendor recipe)', 'Elixir of Greater Fortitude (vendor recipe)', 'Gift of Arthas (cheap)'], food: ['Baked Salmon', 'Dragonbreath Chili (threat)'], potions: ['Greater Stoneshield Potion', 'Superior Mana Potion'] },
  paladin_ret: B_MELEE(['Dense Sharpening Stone'], ['Superior Mana Potion', 'Major Healing Potion']),
  shaman_ele: B_CASTER(['Elixir of Nature Power']),
  shaman_enh: B_MELEE(['Dense Sharpening Stone (stacks with Windfury)'], ['Superior Mana Potion', 'Major Healing Potion']),
  shaman_resto: B_HEALER,
};
// Raid-specific must-haves, added to everyone's list for that raid (shopping list + My consumes from a raid post).
const forRaid = {
  onyxia: { potions: ['Greater Fire Protection Potion (Onyxia — cheap, ~1g)'] },
};
const tiers = { budget: '💰 Budget', full: '🏆 Full' };
// Which list everything opens on. Full since Dec 19 (flasks got cheap); flip to 'budget' if prices climb again.
const defaultTier = 'full';
// One build's list for a tier. Budget nights: no flask.
const listFor = (key, tier = defaultTier, kind = null) => {
  const b = builds[key];
  if (!b) return null;
  const base = tier === 'full' ? b : { ...b, flask: [], raidFlask: null, ...budget[key] };
  const extra = forRaid[kind];
  if (!extra) return base;
  const out = { ...base };
  for (const [cat, items] of Object.entries(extra)) out[cat] = [...new Set([...(out[cat] || []), ...items])];
  return out;
};
const budgetRule = 'Cheap stuff, recipes our crafters can learn from a trainer or vendor, and free stuff you farm (Juju, Blasted Lands buffs, firewater, runes). **No flask** — for nights when gold is tight.';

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
// Forever's stacking rules (Wowhead's Forever elixir stacking guide).
// Shown at the top of every ⚗️ Elixirs box: people worried the elixirs overlap. Every list passes the stacking test.
const elixirNote = '✅ **These all stack** — different stats, no overlap. Drink every one that fits your spec.';
const rules = [
  'One flask (2 hrs, lasts through death). **Elixirs stack if they give different stats** — only one per stat (Juju Power = Strength; Juju Might and firewater share the attack power slot).',
  'Only one 2% crit elixir counts (Mongoose, Grizzly, Owl, Sages, Whale). Intellect elixirs don\'t stack with Arcane Intellect, Spirit with Divine Spirit.',
  'One Well Fed food + **Dragonbreath Chili** + one drink (Rumsey Rum or Kreeg\'s Stout). One Blasted Lands buff total.',
  'One oil or stone (30 min; an oil has 5 charges), main hand / two-hander only — it stacks with imbues (poisons, Windfury, Spellstone).',
  'Elixirs drop on death, so bring spares. Potions share a 2-min cooldown; runes, healthstones, mana gems and Thistle Tea share another.',
];

// ---------- the raid shopping list ----------
// Rough amounts per person for one raid night (~3 hours) — the shopping list multiplies by these. Tweak freely.
const perNight = { flask: 2, elixirs: 3, food: 2, weapon: 4, potions: 3, extras: 1 };
const categories = [['flask', '🧪 Flasks'], ['elixirs', '⚗️ Elixirs'], ['food', '🍖 Food'], ['weapon', '🗡️ Weapon'], ['potions', '💊 Potions'], ['extras', '➕ Extras']];

// Where an item comes from: an order desk (so it can go on the order board), or a short note for things nobody crafts.
function sourceOf(name, cat) {
  const config = require('./config');
  const lower = name.toLowerCase();
  // Our recipe file knows which profession really makes it (Forever moved a few, like Major Healing Potion → First Aid).
  const r = require('./mats').recipeFor(name);
  if (r?.profession === 'First Aid' || /healing potion/i.test(name)) return { note: 'First Aid — anyone can make it' };
  if (r && config.commissions[r.profession]) return { desk: r.profession };
  const onMenu = Object.entries(config.commissions).find(([, d]) => Object.values(d.menu || {}).flat().some((x) => x.toLowerCase() === lower));
  if (onMenu) return { desk: onMenu[0] };
  const rules = [
    [/wizard oil|mana oil/i, { desk: 'Enchanting' }],
    [/poison/i, { note: 'rogues make their own' }],
    [/juju/i, { note: 'Winterspring quest' }],
    [/scorpok|r\.o\.i\.d\.s|lung juice|cerebral cortex/i, { note: 'Blasted Lands quest' }],
    [/rune/i, { note: 'drops' }],
    [/firewater/i, { note: 'Winterfall furbolgs drop it (Winterspring/Felwood), or the AH' }],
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
function shoppingList(people, tier = defaultTier, kind = null) {
  const items = new Map();
  for (const p of people) {
    const b = listFor(buildFor(p.class, p.spec, p.role), tier, kind);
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

module.exports = { elixirNote, builds, budget, forRaid, tiers, defaultTier, listFor, budgetRule, buildFor, link, rules, perNight, categories, sourceOf, shoppingList };
