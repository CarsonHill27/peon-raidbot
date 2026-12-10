// What we know about each WoW: Forever raid (Dec 9, 2026 launch). Shown by the "Raid guide" button on raid posts and
// /raidguide. Boss mechanics weren't public at launch — add what the guild learns to `tips`, and fix anything that
// turns out wrong. Sources: Blizzard's launch post, Wowhead, Warcraft Tavern, wowforever.be.
const WH = 'https://www.wowhead.com/forever';

module.exports = {
  barrow: {
    name: 'Barrow Deeps',
    blurb: 'The ancient night elf prison beneath Mount Hyjal where Illidan was held for 10,000 years.',
    size: 10, level: 60, comp: '2 tanks · 2–3 healers · 5–6 dps',
    entrances: [
      'Mount Hyjal — east-central hills `/way 70.0 62.0`',
      'Winterspring — Ruins of Kel\'Theril, just south of Lake Kel\'Theril `/way 51.0 47.0` (the Watchers camp is here)',
      'Blackmaw Hold (Azshara dungeon) — portal right behind the last boss, Varrox Bleakhoof',
    ],
    entranceNote: 'Each entrance leads to a different part of the raid.',
    requirements: 'No attunement to get in. The last three bosses are behind a door that needs the **Brooch of the Wardens**.',
    sections: [
      { name: 'Open from day one', note: 'each drops a Brooch fragment', bosses: ['Chillhowl', 'Khalith the Dreadspinner', 'Amethrax', 'Ravus and Darlissa', 'Elder Tangleclaw'] },
      { name: 'Behind the Brooch door', note: 'the harder fights', bosses: ['Well of Sorrow', 'Del\'lynar Songwood', 'Sonya Darkhallow'] },
    ],
    orderNote: 'Kill order inside each part isn\'t confirmed yet.',
    reputation: [
      '**The Watchers** — quartermaster **Nelanna Keeneye** in Winterspring (Kel\'Theril).',
      'You need enough Watchers rep to forge the Brooch from the five fragments — the exact standing isn\'t known yet. Blizzard expects the door to stay shut for a week or more.',
      'Hand in an **Unsullied Owl Statuette** (found in the raid) for 1,500 rep. Datamined thresholds: Friendly 3,000 · Honored 9,000 · Revered 21,000 · Exalted 42,000 (total).',
      'Rewards: a signet ring at each standing (Friendly 60 → Exalted ilvl 68), in Ferocity / Brilliance / Resolve / Vigilance versions.',
    ],
    tips: [
      'The **Natural Flasks** (+30 Stamina plus a raid bonus) only work in Barrow Deeps, Hyjal Summit and Mount Hyjal.',
      'Tier 1 is spread across all three raids, so Barrow alone won\'t finish a set. Item stats stay hidden until someone loots them.',
      'Clearing all 8 bosses = **Conqueror of the Deeps** (1 Legacy Point).',
    ],
    links: [['Wowhead overview', `${WH}/guide/raids/barrow-deeps-overview`], ['Warcraft Tavern', 'https://www.warcrafttavern.com/forever/guides/barrow-deeps/']],
  },
  hyjal: {
    name: 'Hyjal Summit',
    blurb: 'The peak of Mount Hyjal by the World Tree Nordrassil — a new raid, not the Burning Crusade one, so old strats don\'t apply.',
    size: 20, level: 60, comp: '3 tanks · 5 healers · 12 dps (fixed at 20 — it doesn\'t scale)',
    entrances: [
      'Fly Everlook (Winterspring) → **Tainted Foothills** → **Summit of Eternity**. Grab every Hyjal flight path on the way.',
      'On foot, the only way into Mount Hyjal is **Darkwhisper Gorge** at the south end of Winterspring (elite demons).',
      'Tip: the Everlook quest **Shroud of the Winter Wilds** (Evie Whirlbrew) gives Potions of Winterspring Shrouding — 10 min of shorter aggro range for the walk.',
    ],
    requirements: 'No attunement, key or reputation needed.',
    sections: [
      { name: 'Start', note: 'an ancient guardian everyone fights first', bosses: ['Bandalar (probably the guardian)'] },
      { name: 'Then three paths, any order', note: 'which boss is on which path isn\'t published yet', bosses: ['Time-Lost Battalion', 'Old Gloomlurker', 'Kathris the Haunted', 'Elder Minderel', 'Council of Thorns', 'Ancient of Decay', 'Sylvestris Dusksong', 'Gharalis the Abyssal', 'Anara Chillwind', 'Tracker Stillwind', 'Nythus the Dreambound'] },
      { name: 'Finale', note: 'opens after all three paths', bosses: ['The Wild King (likely the last boss)'] },
    ],
    orderNote: 'Only the opening guardian and the three-path structure are confirmed — plan two nights for 13 bosses.',
    reputation: [
      'Quests: **The Gods of the Summit** (+200 Cenarion Circle, +200 Guardians of Hyjal) and **The Wild King Must Die** (+200 Guardians of Hyjal).',
    ],
    tips: [
      'One boss is an undead crocolisk that something possesses and bursts out of — the fight swaps between two phases.',
      'The **Natural Flasks** only work here, in Barrow Deeps and in Mount Hyjal.',
      'The first new Forever legendary is tied to Hyjal Summit. Disenchanting Hyjal or Barrow gear gives **Malleable Essence of Nature** for crafting.',
      'Engineers can drop a **Repair Bot** at campfires (blueprint drops from Sneed in the Deadmines).',
      'Clearing all 13 = **Conqueror of the Wilds** (1 Legacy Point).',
    ],
    links: [['Warcraft Tavern raids', 'https://www.warcrafttavern.com/forever/guides/raids/'], ['bald.gg guide', 'https://bald.gg/wow-forever/blog/wow-forever-hyjal-summit-raid-guide']],
  },
  onyxia: {
    name: 'Onyxia\'s Lair',
    blurb: 'Onyxia, Nefarian\'s sister, in her lair in Dustwallow Marsh.',
    size: 40, level: 60, comp: '4 tanks · 10 healers · 26 dps',
    entrances: ['Wyrmbog, southern Dustwallow Marsh.'],
    requirements: 'Everyone needs the **Drakefire Amulet** in their bags (not equipped) to zone in — `/quests instance:onyxia` has the Alliance chain.',
    sections: [{ name: 'One boss, three phases', note: 'move as the fight changes phase', bosses: ['Onyxia'] }],
    reputation: [],
    tips: [
      'Lots of fire damage — Blizzard recommends building **fire resistance** first. Bring Greater Fire Protection Potions.',
      'Skinning Onyxia takes 315 Skinning (check the roster for who can).',
    ],
    links: [['Blizzard\'s raid post', 'https://news.blizzard.com/en-us/article/24320506']],
  },
};
