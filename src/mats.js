// What every consumable on our lists takes to make, and where to get each material — for the "🧺 Mats" post under each
// order and the raid gather list. WoW: Forever recipes (several changed from Classic: Crystal Vials, new Merchant's
// Favor recipes, Major Healing Potion moved to First Aid), from wowf.io's Forever item pages, wow.gg's Forever recipe
// list and metaforge, Dec 2026. Herb zones from warcraft.wiki.gg's "Herbs by area"; fish from Icy Veins' Forever
// fishing guide; time-of-day fish from warcraft.wiki.gg. Dec 11 hotfix cut many flask/elixir/potion reagents —
// applied here (Blizzard's hotfix notes via classicwowforever.com). Edit freely as the guild learns more.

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
  'Gift of Arthas': ['Alchemy', [['Arthas\' Tears', 1], ['Blindweed', 1], ['Crystal Vial', 1]]],
  // Alchemy — potions
  'Superior Mana Potion': ['Alchemy', [['Sungrass', 1], ['Blindweed', 1], ['Crystal Vial', 1]]],
  'Major Mana Potion': ['Alchemy', [['Dreamfoil', 2], ['Icecap', 1], ['Crystal Vial', 1]]],
  'Greater Stoneshield Potion': ['Alchemy', [['Stonescale Oil', 3], ['Thorium Ore', 1], ['Crystal Vial', 1]]],
  'Great Rage Potion': ['Alchemy', [['Large Fang', 1], ['Kingsblood', 1], ['Leaded Vial', 1]]],
  'Mighty Rage Potion': ['Alchemy', [['Gromsblood', 2], ['Crystal Vial', 1]]],
  'Greater Fire Protection Potion': ['Alchemy', [['Elemental Fire', 1], ['Dreamfoil', 1], ['Crystal Vial', 1]]],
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
  'Natural Flask of Accuracy': ['Alchemy', [['Death Lotus', 1], ['Demonsage', 12], ['Golden Sansam', 9], ['Imbued Vial', 1]]],
  'Natural Flask of Aggression': ['Alchemy', [['Death Lotus', 1], ['Demonsage', 18], ['Mountain Silversage', 6], ['Imbued Vial', 1]]],
  'Natural Flask of Precision': ['Alchemy', [['Death Lotus', 1], ['Marefoil', 12], ['Dreamfoil', 9], ['Imbued Vial', 1]]],
  'Natural Flask of Swiftness': ['Alchemy', [['Death Lotus', 1], ['Marefoil', 18], ['Icecap', 6], ['Imbued Vial', 1]]],
  // Alchemy — oils (and the in-between oils other recipes use)
  'Frost Oil': ['Alchemy', [['Khadgar\'s Whisker', 4], ['Wintersbite', 2], ['Leaded Vial', 1]]],
  'Shadow Oil': ['Alchemy', [['Fadeleaf', 4], ['Grave Moss', 4], ['Leaded Vial', 1]]],
  'Stonescale Oil': ['Alchemy', [['Stonescale Eel', 1], ['Leaded Vial', 1]]],
  'Fire Oil': ['Alchemy', [['Firefin Snapper', 2], ['Empty Vial', 1]]],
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
  'Dirge\'s Kickin\' Chimaerok Chops': ['Cooking', [['Chimaerok Tenderloin', 1], ['Goblin Rocket Fuel', 1], ['Deeprock Salt', 1], ['Hot Spices', 1]]],
  'Thistle Tea': ['Cooking', [['Swiftthistle', 1], ['Refreshing Spring Water', 1]]],
  // Blacksmithing / Engineering
  'Dense Sharpening Stone': ['Blacksmithing', [['Dense Stone', 1]]],
  'Dense Weightstone': ['Blacksmithing', [['Dense Stone', 1]]],
  'Goblin Sapper Charge': ['Engineering', [['Solid Blasting Powder', 3], ['Unstable Trigger', 1], ['Mageweave Cloth', 1]]],
};
// In-between materials a crafter makes on the way (counted as what they're made from).
const intermediate = new Set(['Stonescale Oil', 'Fire Oil']);

// Where each material comes from: [kind, where]. Kinds group the gather list.
const kinds = {
  fish: '🎣 Fishing', herb: '🌿 Herbalism', ore: '⛏️ Mining', dust: '✨ Disenchanting', drop: '🥩 Drops & meat',
  cloth: '🧵 Cloth', made: '🔧 Crafter-made parts', vendor: '🛒 Vendor',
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
  // mining
  'Thorium Ore': ['ore', 'Thorium veins — Un\'Goro, Felwood, Winterspring, Silithus · Burning Steppes, Searing Gorge, Plaguelands'],
  'Dense Stone': ['ore', 'from Thorium veins (same places as Thorium Ore)'],
  // disenchanting
  'Illusion Dust': ['dust', 'disenchant level 51–60 greens'],
  'Dream Dust': ['dust', 'disenchant level 41–50 greens'],
  'Large Brilliant Shard': ['dust', 'disenchant level 56+ blues'],
  // drops
  'Elemental Fire': ['drop', 'fire elementals — Searing Gorge, Burning Steppes, Un\'Goro'],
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
  // made by an engineer on the way
  'Solid Blasting Powder': ['made', 'engineers make it from Solid Stone (Mithril veins)'],
  'Unstable Trigger': ['made', 'engineers make it'],
  'Goblin Rocket Fuel': ['made', 'engineers make it'],
  // vendors
  'Crystal Vial': ['vendor', 'alchemy/trade supply vendors'],
  'Imbued Vial': ['vendor', 'alchemy/trade supply vendors'],
  'Leaded Vial': ['vendor', 'alchemy/trade supply vendors'],
  'Empty Vial': ['vendor', 'alchemy/trade supply vendors'],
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
    `-# ${r.profession === 'First Aid' ? 'First Aid — anyone can learn it (all healing potions moved there in Forever)' : r.profession} · Forever recipe data (wowf.io) · zones are where it's common, not the only spots`,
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
