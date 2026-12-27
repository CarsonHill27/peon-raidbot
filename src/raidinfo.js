// What we know about each WoW: Forever raid. Shown by the "Raid guide" button on raid posts and /raidguide.
// Updated Dec 26, 2026: newest official hotfix list is Dec 18; small unlisted changes on Dec 21–23. Add what the guild learns to `tips` and fix anything that turns
// out wrong. Sources: Blizzard's hotfix notes, Warcraft Tavern, wowcalc.net, wowhandbook.com, conquestcapped.com,
// method.gg, kami-labs.fr, Icy Veins, theforeverguides.com, foreverchanges.pro (live tooltips).
const WH = 'https://www.wowhead.com/forever';

module.exports = {
  barrow: {
    name: 'Barrow Deeps',
    updated: 'Dec 26 (hotfixes through Dec 22)',
    blurb: 'The ancient night elf prison beneath Mount Hyjal where Illidan was held for 10,000 years.',
    size: 10, level: 60, comp: '2 tanks · 2 healers · 6 dps',
    entrances: [
      'Mount Hyjal — ramp in the northern Tainted Foothills `/way 70.0 62.0`',
      'Winterspring — ruins just south of Lake Kel\'Theril `/way 49.8 47.2` (the Watchers camp is here; the two mobs by the portal were removed Dec 11)',
      'Blackmaw Hold (Azshara dungeon) — portal right behind the last boss, Varrox Bleakhoof',
    ],
    entranceNote: 'Each entrance leads to a different part of the raid.',
    requirements: 'No attunement to get in. The last three bosses (and secret boss Umbrinoth) are behind the **Vord\'anaar Prison** door, which needs the **Brooch of the Wardens** — only one person in the raid needs it.',
    sections: [
      {
        name: 'Open from day one',
        note: 'each drops a Brooch fragment · usual order',
        bosses: [
          '**Chillhowl** — tank swap around 10 Bitter Cold stacks; spread 5 yd for snowballs and stalagmites, get 20+ yd away when Blizzard ends (Furious Smash)',
          '**Elder Tangleclaw** — totems come in pairs: kill fire → wind → water → earth; all four at 30%, so save defensives',
          '**Khalith the Dreadspinner** — keep the small spider (Arrax) slowed and kill both together; big tank hit every 15–17 sec',
          '**Well of Sorrow** — DPS race (5-min enrage since Dec 16); use the green puddles to clear Power Overwhelming stacks, all cooldowns under 30%',
          '**Amethrax** — tank with their back to a wall and swap after every knockback frontal; dodge the crystal explosions',
        ],
      },
      {
        name: 'Behind the Brooch door',
        note: 'strats from Conquest Capped, Dec 22',
        bosses: [
          '**Ravus and Darlissa** (right side) — one tank each, 40+ yd apart, shared health. From 0:25, then every 40 sec, each charms whoever is farthest away: slow, stun and hit them before they reach the boss. Out With a Bang: 6 sec to get to the wall, puddles stay · 2 tanks, 2–3 healers',
          '**Del\'lynar Songwood** (left side) — two groups of 5 take turns, 3 soakers per Arcane Orb (a missed orb wipes); stay 8 yd from his images; when he picks a wall, run to the opposite one. Ends under 10% health · 2 tanks, 2 healers',
          '**Sonya Darkhallow** (up the stairs) — swap on every Shadow Strike, back to a wall; ranged 10 yd apart. Dark at 75/50/25%: go ~15 yd along the edge each time she jumps, watch for traps. Run the Mark of the Raven beam out or behind a pillar. All cooldowns for the Avatar near 20% · 2 tanks, 2 healers',
        ],
      },
      {
        name: 'Umbrinoth, the secret 9th boss (optional)',
        note: 'player-tested info · Blizzard says he\'s meant to be hard and won\'t be nerfed',
        bosses: [
          '**Find him** — kill Sonya, cast any resurrection on her body, let her finish talking, then take the passage to the Vault of Chains',
          '**The fight** — 1 tank, 3 healers, 6 dps · ~2.25M health, berserk around 8:30. 5+ people in front to split every Infernal Slash. Mark of Doom kills in 10 sec: step 5 yd out, get decursed. Mark of Chaos: into a corner, then dispel (an Infernal lands there)',
          '**Portals** — 80% imps · 60% Enraged Felguard (kite it) · 40% four Felhunters that heal him · 20% everything, burn the boss',
          '**Loot** — 3 items, ilvl 70–75, no tier tokens. Bring Greater Fire Protection Potions',
        ],
      },
    ],
    orderNote: 'The main 8 were nerfed Dec 10 and **Dec 16** (trash −15% health, Ravus and Darlissa −40%). Dec 22: Sonya\'s Shadow Spheres hit 25% softer.',
    reputation: [
      '**The Watchers** — quartermaster **Nelanna Keeneye** in Winterspring (Kel\'Theril).',
      '**Brooch of the Wardens:** the five boss fragments make a Corrupted Gemstone → take it to **Thera Duskwhisper** in Winterspring (*Secret of the Barrow Deeps*) with 2 Arcanite Bars, a Greater Eternal Essence and an **Intricate Filigree** — sold by Nelanna at **Honored**. Only the one making it needs Honored. Trash rep stops at Friendly.',
      'Hand in an **Unsullied Owl Statuette** (found in the raid) for 1,500 rep. Datamined thresholds: Friendly 3,000 · Honored 9,000 · Revered 21,000 · Exalted 42,000 (total).',
      'Rewards: a signet ring at each standing (Friendly 60 → Exalted ilvl 68), in Ferocity / Brilliance / Resolve / Vigilance versions. Friendly also unlocks **A Ring of Gems** (8 Enchanted Thorium Bars).',
    ],
    tips: [
      '**Natural Flasks**: +30 Stamina, plus 2% in here, Hyjal Summit and Mount Hyjal (Aggression crit, Accuracy hit, Precision less dodged/parried, Swiftness haste).',
      '**Protection potions**: Frost for Chillhowl and the Well, Nature for Khalith, Arcane for Amethrax and Del\'lynar, Shadow for Ravus/Darlissa and Sonya, Fire for Umbrinoth.',
      'World buffs (Dire Maul tributes, Darkmoon fortunes) don\'t work inside raids — skip them.',
      'Tier tokens are shared: **Harbinger** (Warrior, Shaman, Warlock) · **Sentinel** (Paladin, Rogue, Priest) · **Warden** (Hunter, Mage, Druid). Tier 1 is spread across all three raids.',
      'Died inside? In ghost form, talk to the **Fallen Warden** by the Winterspring entrance to get teleported to the Mount Hyjal entrance.',
      'Clearing all 8 bosses = **Conqueror of the Deeps** (1 Legacy Point). Umbrinoth isn\'t needed.',
    ],
    links: [['Warcraft Tavern', 'https://www.warcrafttavern.com/forever/guides/barrow-deeps/'], ['Method boss guides', 'https://www.method.gg/wow-forever/raids/the-barrow-deeps/chillhowl'], ['Umbrinoth', 'https://conquestcapped.com/guides/wow-forever/umbrinoth/'], ['Wowhead overview', `${WH}/guide/raids/barrow-deeps-overview`]],
  },
  hyjal: {
    name: 'Hyjal Summit',
    updated: 'Dec 26 (hotfixes through Dec 22)',
    blurb: 'The peak of Mount Hyjal by the World Tree Nordrassil — a new raid, not the Burning Crusade one, so old strats don\'t apply.',
    size: 20, level: 60, comp: '3 tanks · 5 healers · 12 dps (fixed at 20 — it doesn\'t scale)',
    entrances: [
      'Fly Everlook (Winterspring) → **Tainted Foothills** → **Summit of Eternity**. Grab every Hyjal flight path on the way (no flying on Hyjal).',
      'The raid starts on **The Rootspire** by Nordrassil, around `/way 89.0 32.0` in Mount Hyjal.',
      'On foot, the only way into Mount Hyjal is **Darkwhisper Gorge** at the south end of Winterspring (elite demons). The Everlook quest **Shroud of the Winter Wilds** (Evie Whirlbrew) gives 10 min of shorter aggro range for the walk.',
    ],
    requirements: 'No attunement, key or reputation needed.',
    sections: [
      { name: 'Start — The Rootspire', note: 'opens the three wings', bosses: ['**Bandalar** — tank faces him away (Wild Slash cone), off-tank grabs the 7 Treants and AoE them; dispel Roots, the 3 Heaven\'s Wrath players spread'] },
      { name: 'Verdant Labyrinth (east)', note: 'wings in any order', bosses: [
        '**Ancient of Decay** — remove Mycosis fast; out of Spore Explosion and the Rotting Breath cone (−35% health, half the mushrooms since Dec 16)',
        '**Time-Lost Battalion** — tank each commander as it steps in, dispel the fel debuffs, dodge Boulder Toss',
        '**Sylvestris and Stormwraith** (Sylvestris Dusksong on her hippogryph) — cooldown for Charged Shot, remove Ruination before it ends, spread for Ricochet',
      ] },
      { name: 'Undergrove (north)', bosses: [
        '**Old Gloomlurker** — second tank for Mournful Blow; kill each Mist-Forgotten Horror fast',
        '**Gharalis the Abyssal** — burn the husk twice, with the Kathris fight in between',
        '**Kathris the Haunted** — kill Fragmented Souls before Soul Tether reaches her (they have 80% less health now); interrupt every Shriek',
      ] },
      { name: 'Southern Peaks (south)', bosses: [
        '**Anara Chillwind** — marked players to the edge for dispels (only 3 marks now), spread for Starfall, run from Singularity',
        '**Elder Minderel** — healing Ala\'ro starts the fight; out of Lunar Rage; save fire damage for when Crystallize freezes him',
        '**Tracker Stillwind** — face him away, step out of the Multi-Shot cone, avoid Freezing Traps (no more Thrash or Biting Chill)',
      ] },
      { name: 'Finale — back on The Rootspire', note: 'after all three wings', bosses: [
        '**Council of Thorns** — one tank per druid; stop DPS on Barkskin; leave Hurricane quickly (slower, weaker now); Lady Starsong\'s spells can\'t be line-of-sighted any more',
        '**Nythus the Dreambound** — healing cooldown after each Breath of Decay; save DPS cooldowns for Dreamless Waking',
        '**The Wild King** — answer Dire Laceration right away; leave Assimilation pools at once (40% less health since Dec 16)',
      ] },
    ],
    orderNote: 'Layout and tactics from wowcalc.net and Warcraft Tavern. Dec 10: −25% melee raid-wide; Bandalar, Anara and Ancient of Decay −20% health. Dec 14: the Underdusk Frenzy trash hits much softer. **Dec 16**: trash −15% health/−10% melee and every boss nerfed — Time-Lost Battalion −40% health, Ancient of Decay −35%, Sylvestris −30%, Tracker Stillwind −30%, The Wild King −40%.',
    reputation: [
      '**Guardians of Hyjal**: 275 rep per boss; trash rep stops at Friendly. Revered unlocks a second **Rousing Seed Pod** (lets you wear two Artisan\'s Tier pieces).',
      'Quests: **The Gods of the Summit** (+200 Cenarion Circle, +200 Guardians of Hyjal) and **The Wild King Must Die** (+200 Guardians of Hyjal, and it has a proper reward since Dec 15). Turned it in before that? Pick yours up from **Rix Xizzix** (Lost and Found) in Booty Bay.',
    ],
    tips: [
      '**Natural Flasks** (+30 Stamina) only give their 2% bonus here, in Barrow Deeps and in Mount Hyjal.',
      '**Protection potions**: Nature for Bandalar and Ancient of Decay, Shadow for Kathris and Anara.',
      'World buffs (Dire Maul tributes, Darkmoon fortunes) don\'t work inside raids.',
      'Bring Nature resistance for Bandalar — a Shaman totem or Hunter aspect.',
      'The legendary is **Taldramir, the Whispering Wood**, an ilvl 72 healer staff. **Malleable Essence of Nature** no longer comes from disenchanting raid gear (Dec 11 hotfix).',
      'Engineers can drop a **Repair Bot** at campfires (blueprint drops from Sneed in the Deadmines).',
      'Clearing all 13 = **Conqueror of the Wilds** (1 Legacy Point).',
    ],
    links: [['wowcalc tactics', 'https://wowcalc.net/en/forever/guides/raids/hyjal-summit'], ['Warcraft Tavern: Bandalar', 'https://www.warcrafttavern.com/forever/guides/bandalar/'], ['bald.gg guide', 'https://bald.gg/wow-forever/blog/wow-forever-hyjal-summit-raid-guide']],
  },
  onyxia: {
    name: 'Onyxia\'s Lair',
    updated: 'Dec 26 (hotfixes through Dec 22)',
    blurb: 'Onyxia, Nefarian\'s sister, in her lair in Dustwallow Marsh.',
    size: 40, level: 60, comp: '4 tanks · 10 healers · 26 dps',
    entrances: ['Wyrmbog, southern Dustwallow Marsh — the dragon-mouth cave.'],
    requirements: 'Everyone needs the **Drakefire Amulet** in their bags (not equipped) to zone in — `/quests instance:onyxia` has the Alliance chain.',
    sections: [{ name: 'One boss, three phases', note: 'move as the fight changes phase', bosses: ['**Onyxia**'] }],
    reputation: [],
    tips: [
      'She\'s **tuned up for Forever** — Deep Breath was "cleaned up", the rest is mostly the same fight. Dec 16 took **33% off her health** and 30% off the Lair Guards and Whelps.',
      'Lots of fire damage — Blizzard recommends building **fire resistance** first. Bring Greater Fire Protection Potions: drink one as phase 2 starts and one when she lands.',
      'Stand at her flanks (not the head or tail) and stay out of the egg caves. Fear Ward or Tremor Totem for the phase 3 fears.',
      '**Natural Flasks** only give the +30 Stamina here, so bring a normal flask.',
      'Skinning Onyxia takes 315 Skinning (check the roster for who can).',
      'World buffs (Dire Maul tributes, Darkmoon fortunes) don\'t work inside raids.',
    ],
    links: [['Blizzard\'s raid post', 'https://news.blizzard.com/en-us/article/24320506'], ['Icy Veins: Forever Onyxia', 'https://www.icy-veins.com/wow-forever/news/think-you-can-handle-onyxia-wow-forever-changes-might-surprise-you/']],
  },
};
