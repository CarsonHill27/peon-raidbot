// What every consumable on our lists takes to make, and where to get each material — for the "🧺 Mats" post under each
// order and the raid gather list. WoW: Forever recipes (several changed from Classic: Crystal Vials, new Merchant's
// Favor recipes, Major Healing Potion moved to First Aid), from wowf.io's Forever item pages, wow.gg's Forever recipe
// list and metaforge, Dec 2026. Herb zones from warcraft.wiki.gg's "Herbs by area"; fish from Icy Veins' Forever
// fishing guide; time-of-day fish from warcraft.wiki.gg. Dec 11 hotfix cut many flask/elixir/potion reagents (applied).
// Every recipe checked Dec 26 against live client data (foreverchanges.pro, build 1.60.1.71619). Item names must match the
// order desks in src/config.js exactly, or orders get no 🧺 Mats post. Edit freely as the guild learns more.

// item → [profession, [[material, count], ...], makes (default 1), note]
const recipes = {
  // Alchemy — elixirs
  'Elixir of the Mongoose': ['Alchemy', [['Mountain Silversage', 2], ['Plaguebloom', 2], ['Crystal Vial', 1]]],
  'Greater Arcane Elixir': ['Alchemy', [['Dreamfoil', 2], ['Mountain Silversage', 1], ['Crystal Vial', 1]]],
  'Arcane Elixir': ['Alchemy', [['Blindweed', 1], ['Goldthorn', 1], ['Crystal Vial', 1]]],
  'Elixir of Greater Defense': ['Alchemy', [['Stonescale Oil', 2], ['Sungrass', 1], ['Crystal Vial', 1]]],
  'Elixir of Greater Fortitude': ['Alchemy', [['Sungrass', 3], ['Crystal Vial', 1]]],
  'Greater Mageblood Elixir': ['Alchemy', [['Blindweed', 2], ['Arthas\' Tears', 1], ['Crystal Vial', 1]]],
  'Greater Cleric\'s Elixir': ['Alchemy', [['Arthas\' Tears', 2], ['Purple Lotus', 1], ['Crystal Vial', 1]]],
  'Elixir of the Phalanx': ['Alchemy', [['Golden Sansam', 2], ['Sungrass', 2], ['Crystal Vial', 1]]],
  'Elixir of Shadow Power': ['Alchemy', [['Ghost Mushroom', 2], ['Crystal Vial', 1]]],
  'Elixir of Nature Power': ['Alchemy', [['Golden Sansam', 3], ['Sungrass', 1], ['Crystal Vial', 1]]],
  'Elixir of Holy Power': ['Alchemy', [['Fire Oil', 3], ['Firebloom', 3], ['Crystal Vial', 1]]],
  'Elixir of Frost Power': ['Alchemy', [['Wintersbite', 2], ['Khadgar\'s Whisker', 1], ['Leaded Vial', 1]]],
  'Elixir of Fire Power': ['Alchemy', [['Fire Oil', 2], ['Kingsblood', 1], ['Leaded Vial', 1]]],
  'Elixir of Cunning': ['Alchemy', [['Dreamfoil', 3], ['Gromsblood', 1], ['Crystal Vial', 1]]],
  'Elixir of the Owl': ['Alchemy', [['Dreamfoil', 3], ['Mountain Silversage', 2], ['Crystal Vial', 1]]],
  'Elixir of Greater Strength': ['Alchemy', [['Sungrass', 1], ['Gromsblood', 1], ['Crystal Vial', 1]]],
  'Elixir of Greater Agility': ['Alchemy', [['Sungrass', 1], ['Goldthorn', 1], ['Crystal Vial', 1]]],
  'Elixir of Brute Force': ['Alchemy', [['Gromsblood', 2], ['Plaguebloom', 2], ['Crystal Vial', 1]]],
  'Mageblood Elixir': ['Alchemy', [['Dreamfoil', 1], ['Plaguebloom', 2], ['Crystal Vial', 1]]],
  'Elixir of Fortitude': ['Alchemy', [['Goldthorn', 4], ['Leaded Vial', 1]]],
  'Elixir of the Grizzly': ['Alchemy', [['Gromsblood', 2], ['Blindweed', 1], ['Crystal Vial', 1]]],
  'Elixir of Greater Intellect': ['Alchemy', [['Blindweed', 1], ['Khadgar\'s Whisker', 1], ['Crystal Vial', 1]]],
  'Gift of Arthas': ['Alchemy', [['Arthas\' Tears', 1], ['Blindweed', 1], ['Crystal Vial', 1]]],
  // Alchemy — potions
  'Superior Mana Potion': ['Alchemy', [['Sungrass', 1], ['Blindweed', 1], ['Crystal Vial', 1]]],
  'Major Mana Potion': ['Alchemy', [['Dreamfoil', 2], ['Icecap', 1], ['Crystal Vial', 1]]],
  'Greater Stoneshield Potion': ['Alchemy', [['Stonescale Oil', 3], ['Thorium Ore', 1], ['Crystal Vial', 1]]],
  'Great Rage Potion': ['Alchemy', [['Large Fang', 1], ['Kingsblood', 1], ['Leaded Vial', 1]]],
  'Mighty Rage Potion': ['Alchemy', [['Gromsblood', 2], ['Crystal Vial', 1]]],
  'Greater Fire Protection Potion': ['Alchemy', [['Elemental Fire', 1], ['Dreamfoil', 1], ['Crystal Vial', 1]]],
  'Greater Nature Protection Potion': ['Alchemy', [['Elemental Earth', 1], ['Dreamfoil', 1], ['Crystal Vial', 1]]],
  'Greater Shadow Protection Potion': ['Alchemy', [['Shadow Oil', 1], ['Dreamfoil', 1], ['Crystal Vial', 1]]],
  'Greater Frost Protection Potion': ['Alchemy', [['Elemental Water', 1], ['Dreamfoil', 1], ['Crystal Vial', 1]]],
  'Greater Arcane Protection Potion': ['Alchemy', [['Dream Dust', 1], ['Dreamfoil', 1], ['Crystal Vial', 1]]],
  'Greater Mana Potion': ['Alchemy', [['Goldthorn', 1], ['Khadgar\'s Whisker', 1], ['Leaded Vial', 1]]],
  'Major Rejuvenation Potion': ['Alchemy', [['Heart of the Wild', 1], ['Dreamfoil', 4], ['Golden Sansam', 4], ['Imbued Vial', 1]]],
  'Free Action Potion': ['Alchemy', [['Blackmouth Oil', 2], ['Stranglekelp', 1], ['Leaded Vial', 1]]],
  'Limited Invulnerability Potion': ['Alchemy', [['Blindweed', 2], ['Ghost Mushroom', 1], ['Crystal Vial', 1]]],
  'Restorative Potion': ['Alchemy', [['Elemental Earth', 1], ['Goldthorn', 1], ['Crystal Vial', 1]]],
  'Swiftness Potion': ['Alchemy', [['Swiftthistle', 1], ['Briarthorn', 1], ['Empty Vial', 1]]],
  'Major Mender\'s Potion': ['Alchemy', [['Dreamfoil', 2], ['Sungrass', 1], ['Crystal Vial', 1]]],
  'Major Frenzy Potion': ['Alchemy', [['Plaguebloom', 2], ['Blindweed', 2], ['Crystal Vial', 1]]],
  'Major Spellblasting Potion': ['Alchemy', [['Dreamfoil', 2], ['Mountain Silversage', 1], ['Crystal Vial', 1]]],
  'Superior Frenzy Potion': ['Alchemy', [['Blindweed', 3], ['Firebloom', 2], ['Crystal Vial', 1]]],
  'Superior Spellblasting Potion': ['Alchemy', [['Wintersbite', 2], ['Khadgar\'s Whisker', 2], ['Leaded Vial', 1]]],
  'Major Healing Potion': ['First Aid', [['Golden Sansam', 1], ['Soothing Spices', 3], ['Crystal Vial', 1]], 1, 'First Aid 275 + Manual: Major Healing Potion'],
  // Alchemy — flasks
  'Flask of the Titans': ['Alchemy', [['Gromsblood', 20], ['Stonescale Oil', 6], ['Black Lotus', 1], ['Crystal Vial', 1]]],
  'Flask of Supreme Power': ['Alchemy', [['Dreamfoil', 20], ['Mountain Silversage', 6], ['Black Lotus', 1], ['Crystal Vial', 1]]],
  'Flask of Distilled Wisdom': ['Alchemy', [['Dreamfoil', 20], ['Icecap', 6], ['Black Lotus', 1], ['Crystal Vial', 1]]],
  'Flask of Chromatic Resistance': ['Alchemy', [['Icecap', 20], ['Mountain Silversage', 6], ['Black Lotus', 1], ['Crystal Vial', 1]]],
  'Flask of Petrification': ['Alchemy', [['Stonescale Oil', 30], ['Mountain Silversage', 10], ['Black Lotus', 1], ['Crystal Vial', 1]]],
  'Flask of Natural Accuracy': ['Alchemy', [['Death Lotus', 1], ['Demonsage', 12], ['Golden Sansam', 9], ['Imbued Vial', 1]]],
  'Flask of Natural Aggression': ['Alchemy', [['Death Lotus', 1], ['Demonsage', 18], ['Mountain Silversage', 6], ['Imbued Vial', 1]]],
  'Flask of Natural Precision': ['Alchemy', [['Death Lotus', 1], ['Marefoil', 12], ['Dreamfoil', 9], ['Imbued Vial', 1]]],
  'Flask of Natural Swiftness': ['Alchemy', [['Death Lotus', 1], ['Marefoil', 18], ['Icecap', 6], ['Imbued Vial', 1]]],
  // Alchemy — oils (and the in-between oils other recipes use). All but Blackmouth make 2 per craft in Forever.
  'Frost Oil': ['Alchemy', [['Khadgar\'s Whisker', 4], ['Wintersbite', 2], ['Leaded Vial', 1]], 2],
  'Shadow Oil': ['Alchemy', [['Fadeleaf', 4], ['Grave Moss', 4], ['Leaded Vial', 1]], 2],
  'Stonescale Oil': ['Alchemy', [['Stonescale Eel', 1], ['Leaded Vial', 1]], 2],
  'Fire Oil': ['Alchemy', [['Firefin Snapper', 2], ['Empty Vial', 1]], 2],
  'Blackmouth Oil': ['Alchemy', [['Oily Blackmouth', 2], ['Empty Vial', 1]]],
  // Enchanting
  'Wizard Oil': ['Enchanting', [['Illusion Dust', 3], ['Firebloom', 2], ['Crystal Vial', 1]]],
  'Lesser Mana Oil': ['Enchanting', [['Dream Dust', 1], ['Purple Lotus', 1], ['Crystal Vial', 1]]],
  'Brilliant Wizard Oil': ['Enchanting', [['Large Brilliant Shard', 2], ['Firebloom', 3], ['Imbued Vial', 1]]],
  'Brilliant Mana Oil': ['Enchanting', [['Large Brilliant Shard', 2], ['Purple Lotus', 3], ['Imbued Vial', 1]]],
  // Cooking
  'Nightfin Soup': ['Cooking', [['Raw Nightfin Snapper', 1], ['Refreshing Spring Water', 1]]],
  'Baked Salmon': ['Cooking', [['Raw Whitescale Salmon', 1], ['Soothing Spices', 1]]],
  'Lobster Stew': ['Cooking', [['Darkclaw Lobster', 1], ['Refreshing Spring Water', 1]]],
  'Poached Sunscale Salmon': ['Cooking', [['Raw Sunscale Salmon', 1]], 1, 'cook it at an Iron Oven (camp object)'],
  'Savory Turtle Stew': ['Cooking', [['Turtle Meat', 3], ['Soothing Spices', 3]]],
  'Sage\'s Tea': ['Cooking', [['Mountain Silversage', 2], ['Morning Glory Dew', 1]]],
  'Smoked Desert Dumplings': ['Cooking', [['Sandworm Meat', 1], ['Soothing Spices', 1]]],
  'Dragonbreath Chili': ['Cooking', [['Mystery Meat', 1], ['Small Flame Sac', 1], ['Hot Spices', 1]]],
  'Runn Tum Tuber Surprise': ['Cooking', [['Runn Tum Tuber', 1], ['Soothing Spices', 1]]],
  'Monster Omelet': ['Cooking', [['Giant Egg', 1], ['Soothing Spices', 2]]],
  'Tender Wolf Steak': ['Cooking', [['Tender Wolf Meat', 1], ['Soothing Spices', 1]]],
  'Grilled Squid': ['Cooking', [['Raw Winter Squid', 1], ['Soothing Spices', 1]]],
  'Dirge\'s Kickin\' Chimaerok Chops': ['Cooking', [['Chimaerok Tenderloin', 1], ['Goblin Rocket Fuel', 1], ['Deeprock Salt', 1], ['Hot Spices', 1]], 5],
  'Swiftstrike Steak': ['Cooking', [['Tiger Meat', 3], ['Soothing Spices', 2]], 1, 'cook it at an Iron Oven (camp object)'],
  'Thistle Tea': ['Cooking', [['Swiftthistle', 1], ['Refreshing Spring Water', 1]]],
  // Blacksmithing / Engineering
  'Dense Sharpening Stone': ['Blacksmithing', [['Dense Stone', 1]]],
  'Dense Weightstone': ['Blacksmithing', [['Dense Stone', 1]]],
  'Elemental Sharpening Stone': ['Blacksmithing', [['Elemental Earth', 2], ['Dense Stone', 3]], 1, 'the plans were a Molten Core drop in Classic, so check that one of our smiths has them'],
  'Goblin Sapper Charge': ['Engineering', [['Solid Blasting Powder', 3], ['Unstable Trigger', 1], ['Mageweave Cloth', 1]]],
  'Thorium Grenade': ['Engineering', [['Thorium Bar', 3], ['Thorium Widget', 1], ['Dense Blasting Powder', 3], ['Runecloth', 3]], 3],
  'Dense Dynamite': ['Engineering', [['Dense Blasting Powder', 2], ['Runecloth', 3]], 2],
  'Thorium Shells': ['Engineering', [['Thorium Bar', 2], ['Dense Blasting Powder', 1]], 200],
  // Leatherworking / Tailoring
  'Rugged Armor Kit': ['Leatherworking', [['Rugged Leather', 5]]],
  'Devilsaur Gauntlets': ['Leatherworking', [['Devilsaur Leather', 8], ['Rugged Leather', 30], ['Rune Thread', 1]]],
  'Devilsaur Leggings': ['Leatherworking', [['Devilsaur Leather', 14], ['Rugged Leather', 30], ['Cured Rugged Hide', 1], ['Rune Thread', 1]]],
  'Runecloth Bag': ['Tailoring', [['Bolt of Runecloth', 5], ['Rugged Leather', 2], ['Rune Thread', 1]]],
  'Mooncloth': ['Tailoring', [['Felcloth', 2]]],
  'Bolt of Runecloth': ['Tailoring', [['Runecloth', 5]]],
};
// In-between materials a crafter makes on the way (counted as what they're made from).
const intermediate = new Set(['Stonescale Oil', 'Fire Oil', 'Shadow Oil', 'Blackmouth Oil', 'Bolt of Runecloth']);

// Where each material comes from: [kind, where]. Kinds group the gather list.
const kinds = {
  fish: '🎣 Fishing', herb: '🌿 Herbalism', ore: '⛏️ Mining', dust: '✨ Disenchanting', drop: '🥩 Drops & meat',
  skin: '🔪 Skinning', cloth: '🧵 Cloth', made: '🔧 Crafter-made parts', vendor: '🛒 Vendor',
};
const sources = {
  // fish (Icy Veins' Forever fishing guide; time windows from warcraft.wiki.gg)
  'Raw Nightfin Snapper': ['fish', 'night only (6pm–midnight server time) — open water in high-level zones'],
  'Raw Sunscale Salmon': ['fish', 'day only (6am–noon server time) — inland water in Feralas, Moonglade, Western Plaguelands'],
  'Raw Whitescale Salmon': ['fish', 'Eastern Plaguelands, Frostfire Hot Springs (Winterspring), Jademir Lake (Feralas)'],
  'Darkclaw Lobster': ['fish', 'Bay of Storms (Azshara)'],
  'Stonescale Eel': ['fish', 'Azshara, Tanaris and Feralas coasts (look for Stonescale Eel swarms)'],
  'Raw Winter Squid': ['fish', 'coastal water — a winter catch'],
  'Firefin Snapper': ['fish', 'Wetlands, Tanaris and Stranglethorn coasts (Firefin schools)'],
  'Oily Blackmouth': ['fish', 'coastal water (look for Oily Blackmouth schools)'],
  // herbs (warcraft.wiki.gg "Herbs by area"; Forever herbs from wow-professions.com)
  'Sungrass': ['herb', 'Felwood, Un\'Goro, Feralas, Azshara, Silithus · Hinterlands, Blasted Lands, Burning Steppes'],
  'Blindweed': ['herb', 'Un\'Goro Crater, Swamp of Sorrows'],
  'Goldthorn': ['herb', 'Feralas, Dustwallow, Azshara · Hinterlands, Stranglethorn, Arathi, Badlands'],
  'Gromsblood': ['herb', 'Felwood, Ashenvale, Desolace · Blasted Lands'],
  'Dreamfoil': ['herb', 'Un\'Goro, Felwood, Azshara, Silithus · Burning Steppes'],
  'Mountain Silversage': ['herb', 'Winterspring, Un\'Goro, Felwood, Azshara · Burning Steppes'],
  'Plaguebloom': ['herb', 'Felwood · Eastern & Western Plaguelands'],
  'Icecap': ['herb', 'Winterspring'],
  'Golden Sansam': ['herb', 'Un\'Goro, Felwood, Feralas, Azshara, Silithus · Hinterlands, Burning Steppes'],
  'Ghost Mushroom': ['herb', 'Desolace (Maraudon) · Hinterlands — caves'],
  'Firebloom': ['herb', 'Tanaris · Searing Gorge, Badlands, Blasted Lands'],
  'Wintersbite': ['herb', 'Alterac Mountains'],
  'Khadgar\'s Whisker': ['herb', 'Feralas, Dustwallow, Azshara · Hinterlands, Stranglethorn, Arathi, Swamp of Sorrows'],
  'Kingsblood': ['herb', 'Ashenvale, Desolace, Barrens · Stranglethorn, Arathi, Hillsbrad, Wetlands'],
  'Arthas\' Tears': ['herb', 'Felwood'],
  'Purple Lotus': ['herb', 'Tanaris, Feralas, Azshara, Ashenvale · Stranglethorn, Hinterlands, Badlands'],
  'Fadeleaf': ['herb', 'Feralas, Dustwallow · Hinterlands, Arathi, Stranglethorn, Swamp of Sorrows'],
  'Grave Moss': ['herb', 'Desolace, Barrens · Duskwood, Wetlands, Arathi'],
  'Swiftthistle': ['herb', 'a bonus from Mageroyal/Briarthorn in low-level zones'],
  'Black Lotus': ['herb', 'Winterspring, Silithus · Burning Steppes (rare)'],
  'Demonsage': ['herb', 'Mount Hyjal — rare glowing Mountain Silversage'],
  'Marefoil': ['herb', 'Mount Hyjal — rare glowing Dreamfoil'],
  'Death Lotus': ['herb', 'Mount Hyjal — any herb, needs the Lotus Claw glove enchant'],
  'Stranglekelp': ['herb', 'underwater along most coasts'],
  'Briarthorn': ['herb', 'Barrens, Ashenvale, Stonetalon · Westfall, Redridge, Duskwood, Loch Modan'],
  // mining
  'Thorium Ore': ['ore', 'Thorium veins — Un\'Goro, Felwood, Winterspring, Silithus · Burning Steppes, Searing Gorge, Plaguelands'],
  'Dense Stone': ['ore', 'from Thorium veins (same places as Thorium Ore)'],
  // disenchanting
  'Illusion Dust': ['dust', 'disenchant level 51–60 greens'],
  'Dream Dust': ['dust', 'disenchant level 41–50 greens'],
  'Large Brilliant Shard': ['dust', 'disenchant level 56+ blues'],
  // drops
  'Elemental Fire': ['drop', 'fire elementals — Searing Gorge, Burning Steppes, Un\'Goro'],
  'Elemental Earth': ['drop', 'earth elementals'],
  'Elemental Water': ['drop', 'water elementals'],
  'Heart of the Wild': ['drop', 'treants and plant creatures around level 50+, or the AH'],
  'Tiger Meat': ['drop', 'big cats in Winterspring'],
  'Large Fang': ['drop', 'wolves and big cats'],
  'Turtle Meat': ['drop', 'turtles'],
  'Sandworm Meat': ['drop', 'sandworms in Silithus'],
  'Runn Tum Tuber': ['drop', 'Dire Maul — dug up from tuber patches'],
  'Giant Egg': ['drop', 'big birds (rocs and the like)'],
  'Tender Wolf Meat': ['drop', 'level 40+ wolves'],
  'Chimaerok Tenderloin': ['drop', 'chimaeroks on the Isle of Dread (Feralas)'],
  'Deeprock Salt': ['drop', 'mining bonus — or the AH'],
  'Mystery Meat': ['drop', 'most level 40+ beasts'],
  'Small Flame Sac': ['drop', 'dragon whelps — or the AH'],
  'Mageweave Cloth': ['cloth', 'humanoids around level 35–45'],
  'Runecloth': ['cloth', 'humanoids around level 50–60'],
  'Felcloth': ['cloth', 'satyrs and demons in Felwood and Azshara'],
  // skinning
  'Rugged Leather': ['skin', 'most level 50+ beasts'],
  'Devilsaur Leather': ['skin', 'devilsaurs in Un\'Goro Crater'],
  // made by an engineer on the way
  'Solid Blasting Powder': ['made', 'engineers make it from Solid Stone (Mithril veins)'],
  'Dense Blasting Powder': ['made', 'engineers make it from Dense Stone (Thorium veins)'],
  'Thorium Widget': ['made', 'engineers make it'],
  'Thorium Bar': ['made', 'miners smelt it from Thorium Ore'],
  'Cured Rugged Hide': ['made', 'leatherworkers cure it'],
  'Unstable Trigger': ['made', 'engineers make it'],
  'Goblin Rocket Fuel': ['made', 'engineers make it'],
  // vendors
  'Crystal Vial': ['vendor', 'alchemy/trade supply vendors'],
  'Imbued Vial': ['vendor', 'alchemy/trade supply vendors'],
  'Leaded Vial': ['vendor', 'alchemy/trade supply vendors'],
  'Empty Vial': ['vendor', 'alchemy/trade supply vendors'],
  'Rune Thread': ['vendor', 'tailoring/trade supply vendors'],
  'Soothing Spices': ['vendor', 'cooking supply vendors'],
  'Hot Spices': ['vendor', 'cooking supply vendors'],
  'Refreshing Spring Water': ['vendor', 'food & drink vendors'],
  'Morning Glory Dew': ['vendor', 'food & drink vendors / innkeepers'],
};

// "Dark Rune or Demonic Rune (drops)" → "Dark Rune"; the first named option is the one we price out.
const clean = (name) => name.replace(/\s*\(.*\)\s*$/, '').split(/\s+or\s+/)[0].trim();
const recipeFor = (name) => {
  const n = clean(name);
  const key = Object.keys(recipes).find((k) => k.toLowerCase() === n.toLowerCase());
  return key ? { name: key, profession: recipes[key][0], mats: recipes[key][1], makes: recipes[key][2] || 1, note: recipes[key][3] || null } : null;
};

// Raw materials for `qty` of an item: Map(material → count). In-between oils are broken down.
function matsFor(name, qty, into = new Map()) {
  const r = recipeFor(name);
  if (!r) return null;
  const crafts = Math.ceil(qty / r.makes);
  for (const [m, n] of r.mats) {
    if (intermediate.has(m)) matsFor(m, n * crafts, into);
    else into.set(m, (into.get(m) || 0) + n * crafts);
  }
  return into;
}

const line = (m, n) => {
  const [kind, where] = sources[m] || ['vendor', ''];
  return `${kinds[kind].split(' ')[0]} **${n}** ${m}${where ? ` — ${where}` : ''}`;
};
const order = Object.keys(kinds);
const byKind = (map) => [...map.entries()].sort((a, b) => order.indexOf((sources[a[0]] || ['vendor'])[0]) - order.indexOf((sources[b[0]] || ['vendor'])[0]) || b[1] - a[1]);

// The "🧺 Mats" post under one order. null when we don't have the recipe on file.
function orderMatsText(item, qty) {
  const r = recipeFor(item);
  const m = matsFor(item, qty);
  if (!r || !m) return null;
  const via = [...r.mats.map(([x]) => x)].filter((x) => intermediate.has(x));
  return [
    `🧺 **Mats for ${qty}× ${r.name}**`,
    ...byKind(m).map(([x, n]) => line(x, n)),
    r.note ? `⚠️ ${r.note}` : null,
    via.length ? `-# ${via.join(' and ')} counted as what it's made from (the crafter makes it on the way).` : null,
    `-# ${r.profession === 'First Aid' ? 'First Aid — anyone can learn it (all healing potions moved there in Forever)' : r.profession} · Forever recipe data · zones are where it's common, not the only spots`,
  ].filter(Boolean).join('\n');
}

// Everything a raid's orders need, added up and grouped by who gathers it.
// items: [{ name, qty }]. Returns { groups: [[kindLabel, [lines]]], missing: [names] }.
function gatherList(items) {
  const total = new Map();
  const missing = [];
  for (const it of items) {
    const m = matsFor(it.name, it.qty);
    if (!m) { missing.push(it.name); continue; }
    for (const [x, n] of m) total.set(x, (total.get(x) || 0) + n);
  }
  const groups = [];
  for (const kind of order) {
    const rows = [...total.entries()].filter(([x]) => (sources[x] || ['vendor'])[0] === kind).sort((a, b) => b[1] - a[1]);
    if (rows.length) groups.push([kinds[kind], rows.map(([x, n]) => `**${n}** ${x}${sources[x]?.[1] ? ` — ${sources[x][1]}` : ''}`)]);
  }
  return { groups, missing };
}

module.exports = { recipes, sources, kinds, recipeFor, matsFor, orderMatsText, gatherList, clean };
