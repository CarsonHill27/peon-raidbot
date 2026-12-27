// Alliance quest reference for every dungeon and raid. Shown by /quests and the 📜 Quests button on signups.
//
// Each quest:  n = name · l = level you can pick it up · g = who gives it and where · in = picked up inside the dungeon
//              c = quests you must do first, in order · o = what to do · cls = class-only quest
// Only what the guides actually state is filled in; anything unknown is left out rather than guessed.
// Source: Warcraft Tavern's WoW: Forever guides (links per dungeon) and Blizzard's raid overview. Some of it is from the beta —
// if something is wrong in game, fix the line here and restart the bot.
const TAVERN = 'https://www.warcrafttavern.com/forever/guides/';

const instances = {
  // ───────────── Raids ─────────────
  onyxia: {
    name: "Onyxia's Lair", type: 'raid', where: 'Dustwallow Marsh', link: 'https://news.blizzard.com/en-us/article/24303009/',
    note: 'Everyone needs the **Drakefire Amulet** in their bags to zone in (it doesn\'t have to be equipped). The Alliance attunement runs through Blackrock Depths and Upper Blackrock Spire, so do it as a guild group. When you have it: `/char attune`.',
    steps: [
      'Dragonkin Menace — Helendis Riverhorn, Morgan\'s Vigil (Burning Steppes)',
      'The True Masters — six-part chain from Helendis',
      'Marshal Windsor — Marshal Maxwell sends you into **Blackrock Depths** to find Windsor',
      'Abandoned Hope — back to Marshal Maxwell',
      'A Crumpled Up Note — drops from enemies in **Blackrock Depths**; take it to Windsor in his cell',
      'A Shred of Hope — get Windsor\'s lost information from Golem Lord Argelmach and General Angerforge (**BRD**)',
      'Jail Break! — escort Windsor out of **BRD**, then return to Maxwell',
      'Stormwind Rendezvous — speak to Squire Rowe at the Stormwind gates',
      'The Great Masquerade — walk Windsor through Stormwind (bring friends)',
      'The Dragon\'s Eye — from Highlord Bolvar Fordragon',
      'Drakefire Amulet — take the Blood of the Black Dragon Champion from General Drakkisath in **Upper Blackrock Spire**',
    ],
    quests: [],
  },
  barrow: {
    name: 'Barrow Deeps', type: 'raid', where: 'Mount Hyjal /way 70 62 · Winterspring (Kel\'Theril) /way 49.8 47.2 · Blackmaw Hold portal', link: 'https://www.warcrafttavern.com/forever/guides/barrow-deeps/',
    note: 'No attunement. The last three bosses sit behind a door that needs the **Brooch of the Wardens**: the first five bosses each drop a fragment, and whoever forges it needs **Honored** with the Watchers (quartermaster Nelanna Keeneye, Winterspring). Unsullied Owl Statuettes from the raid give 1,500 rep each.',
    quests: [
      { n: 'Secret of the Barrow Deeps', l: 60, g: 'Corrupted Gemstone, made from the five boss fragments', in: true, o: 'Take it to Thera Duskwhisper (Winterspring) with 2 Arcanite Bars, a Greater Eternal Essence and an Intricate Filigree; gives the Brooch' },
      { n: 'The Darkened Glaive', l: 60, g: 'Sonya\'s Darkened Glaive, a drop from Sonya Darkhallow', in: true, o: 'Maerion Thaelemaches (Mount Hyjal) → Lorekeeper Lydros (Dire Maul library) → kill Umbrinoth, the secret boss, with the glaive equipped' },
    ],
  },
  hyjal: {
    name: 'Hyjal Summit', type: 'raid', where: 'Summit of Mount Hyjal, near Nordrassil — fly Everlook → Tainted Foothills → Summit of Eternity', link: 'https://www.warcrafttavern.com/forever/guides/raids/',
    note: 'No attunement. Quests: **The Gods of the Summit** (+200 Cenarion Circle, +200 Guardians of Hyjal) and **The Wild King Must Die** (+200 Guardians of Hyjal, plus a reward since Dec 15; if you finished it earlier, see Rix Xizzix in Booty Bay). For the walk in through Darkwhisper Gorge, grab **Shroud of the Winter Wilds** from Evie Whirlbrew in Everlook (aggro-shrinking potions).',
    quests: [],
  },

  // ───────────── Novice dungeons ─────────────
  stockade: {
    name: 'The Stockade', where: 'Stormwind', link: `${TAVERN}the-stockade-quests/`,
    quests: [
      { n: 'What Comes Around…', l: 22, g: 'Guard Berton, Lakeshire (Redridge)', o: 'Head of Targorr the Dread' },
      { n: 'Crime and Punishment', l: 22, g: 'Councilman Millstipe, Darkshire (Duskwood)', o: 'Hand of Dextren Ward' },
      { n: 'Quell The Uprising', l: 22, g: 'Warden Thelwater, outside the Stockade', o: 'Kill 10 Prisoners, 8 Convicts, 8 Insurgents' },
      { n: 'The Color of Blood', l: 22, g: 'Nikova Raskol, Old Town (Stormwind)', o: '10 Red Wool Bandanas' },
      { n: 'The Fury Runs Deep', l: 25, g: 'Motley Garmason, Dun Modr (Wetlands)', c: ['The Dark Iron War'], o: 'Head of Kam Deepfury' },
      { n: 'The Stockade Riots', l: 16, g: 'Warden Thelwater, outside the Stockade', c: ['The Unsent Letter (VanCleef, Deadmines)', 'Baros Alexston\'s follow-up (Stormwind)'], o: 'Head of Bazil Thredd' },
    ],
  },
  ragefire: {
    name: 'Ragefire Chasm', where: 'Orgrimmar', link: `${TAVERN}ragefire-chasm-quests/`,
    note: 'Horde dungeon — there are no Alliance quests here.', quests: [],
  },
  thanes: {
    name: 'Hall of Thanes', where: 'Ironforge (Old Ironforge)', link: `${TAVERN}hall-of-thanes-quests/`,
    quests: [
      { n: 'Old Ironforge Incursion', l: 9, g: 'Earthseer Farsen, Gol\'Bolar Quarry (Dun Morogh)', c: ['Nip \'Em in the Bud', 'Dark Iron Map breadcrumb'], o: 'Loot Durgen Dirgehammer\'s head; turn in to King Magni' },
      { n: 'Important Heirlooms', l: 10, g: 'Thom Filch, just outside the dungeon', o: '8 Dwarven Heirlooms' },
      { n: 'The Restless Dead', l: 10, g: 'Afadra Dunwall', in: true, o: 'Kill 15 Enraged Apparitions and 10 Tormented Souls' },
      { n: 'An Ancient Grudge', l: 10, g: 'Ghostly Attendant, second room', in: true, o: 'Kill Faldrim Anvilmar (first boss)' },
      { n: 'The Treaty of Understanding', l: 9, g: 'Tablet behind the vault door, Reliquary of Kings', in: true, o: 'Deliver to King Magni (can\'t be shared)' },
    ],
  },
  lordaeron: {
    name: 'Ruins of Lordaeron', where: 'Tirisfal Glades', link: `${TAVERN}the-ruins-of-lordaeron-quests/`,
    note: 'All four quests start inside the dungeon — nothing to pick up beforehand.',
    quests: [
      { n: 'Abominable Creatures', l: 16, g: 'Captain Truman', in: true, o: 'Head of The Baron' },
      { n: 'Bloodied Insignia', l: 16, g: 'Bloodied Insignia (drop)', in: true, o: 'Collect 10; turn in to General Marcus Jonathan, Stormwind' },
      { n: 'Remember That I Love You', l: 15, g: 'Crumpled Paper by Edward Heartweaver\'s body', in: true, o: 'Deliver to Orphan Matron Nightingale, Stormwind' },
      { n: 'Crest of Lordaeron', l: 16, g: 'Crest of Lordaeron (one of 5 random spots)', in: true, o: 'Deliver to Lady Dena Kennedy, Stormwind' },
    ],
  },
  wailing: {
    name: 'Wailing Caverns', where: 'The Barrens', link: `${TAVERN}wailing-caverns-quests/`,
    quests: [
      { n: 'Deviate Hides', l: 13, g: 'Nalpak, above the cave entrance', o: '20 Deviate Hides' },
      { n: 'Deviate Eradication', l: 15, g: 'Ebru, above the cave entrance', o: 'Kill 7 each of four Deviate types' },
      { n: 'Trouble at the Docks', l: 14, g: 'Crane Operator Bigglefuzz, Ratchet', o: '99-Year-Old Port from Mad Magglish' },
      { n: 'Smart Drinks', l: 13, g: 'Mebok Mizzyrix, Ratchet', c: ['Raptor Horns'], o: '6 Wailing Essence from Ectoplasms' },
      { n: 'The Glowing Shard', l: 15, g: 'Glowing Shard (drops from Mutanus)', in: true, o: 'Sputtervalve (Ratchet) → Falla Sagewind → Mathrengyl Bearwalker, Darnassus' },
    ],
  },
  deadmines: {
    name: 'The Deadmines', where: 'Westfall', link: `${TAVERN}the-deadmines-quests/`,
    note: 'One of these chains is new in Forever; the rest are the Classic quests with updated rewards.',
    quests: [
      { n: 'The Defias Brotherhood', l: 14, g: 'Gryan Stoutmantle, Sentinel Hill', c: ['the six-step Defias Brotherhood chain from Gryan'], o: 'Kill Edwin VanCleef, return his head' },
      { n: 'Destruction in Deadmines', l: 9, g: 'Alba Fairmoon, Sentinel Hill', c: ['Testing the Wells', 'Murloc Gills', 'The State of the Mines', 'Moonbrook Espionage', 'A Dynamite Plan', 'Explosive Consultation'], o: 'Plant explosives at the forge' },
      { n: 'Red Silk Bandanas', l: 15, g: 'Scout Riell, Sentinel Hill', c: ['Scout Galiaan\'s quest (Sentinel Hill)'], o: '10 Red Silk Bandanas (inside or outside)' },
      { n: 'Collecting Memories', l: 14, g: 'Wilder Thistlenettle, Dwarven District (Stormwind)', o: '4 Miners\' Union Cards from undead outside the portal' },
      { n: 'Oh Brother…', l: 15, g: 'Wilder Thistlenettle, Dwarven District (Stormwind)', o: 'Thistlenettle\'s Badge from Foreman Thistlenettle, outside the portal' },
      { n: 'Underground Assault', l: 15, g: 'Shoni the Shilent, Dwarven District (Stormwind)', c: ['Gnoarn\'s quest (Tinker Town, Ironforge)'], o: 'Gnoam Sprecklesprocket from Sneed\'s Shredder' },
      { n: 'The Unsent Letter', l: 16, g: 'Drops from Edwin VanCleef', in: true, o: 'Take to Baros Alexston, Stormwind — leads to The Stockade Riots' },
    ],
  },
  shadowfang: {
    name: 'Shadowfang Keep', where: 'Silverpine Forest', link: `${TAVERN}shadowfang-keep-quests/`,
    note: 'No general Alliance quests here — only class quests.',
    quests: [
      { n: 'The Test of Righteousness', cls: 'Paladin' },
      { n: 'The Horn of Xelthos', cls: 'Rogue', o: 'Must be completed solo' },
      { n: 'The Orb of Soran\'ruk', cls: 'Warlock' },
    ],
  },
  excavation: {
    name: 'Excavation Site: Wetlands', where: 'Wetlands', levels: '26–33', link: `${TAVERN}excavation-site-wetlands-quests/`,
    note: 'Quests can be picked up from level 24.',
    quests: [
      { n: 'Horrors in the Highland', g: 'Rethiel the Greenwarden, Wetlands (56, 40)', c: ['Tramping Paws', 'Fire Taboo', 'Blisters on the Land'], o: 'Kill the Highland Horror, loot the Horrible Rootcore' },
      { n: 'Lost in the Thicket Things', g: 'Caitlin Grassman, Menethil Harbor', c: ['Seeking Caitlin (optional, Llana in Astranaar)'], o: 'Find Ardin near the last boss arena; leads to Heartwoven' },
      { n: 'Songblade Search', g: 'Dorin Songblade, Lakeshire (Redridge)', o: 'Find Daewyn\'s body; Fallen in the Fen follows inside' },
      { n: 'Highland Hides', g: 'James Halloran, Menethil Harbor', c: ['Young Crocolisk Skins'], o: '4 Thicket Raptor Hides (was bugged in beta)' },
      { n: 'Lost Relic Carry', g: 'Titan Relic (drops from the Relic Guardian)', in: true, o: 'Deliver to Prospector Whelgar, Wetlands; leads to Prehistoric Prism' },
    ],
  },

  // ───────────── Experienced dungeons ─────────────
  dalaran: {
    name: 'City of Dalaran', where: 'Alterac Mountains / Silverpine — sewer entrance', link: `${TAVERN}city-of-dalaran-quests/`,
    note: 'Alliance don\'t need the sewer key attunement (that\'s Horde only).',
    quests: [
      { n: 'Power Overwhelming', g: 'High Sorcerer Andromath, Mage Quarter (Stormwind)', o: 'Kill the Arcanic Enigma' },
      { n: 'A Green Sample', g: 'Shylamiir, The Park (Stormwind)', o: 'Collect a Fel Infused Blossom' },
      { n: 'Starving Arcane', g: 'Image of Archmage Modera, Silverpine (68, 45)', c: ['An Alarming Request (Emissary Jaques, Southshore)'], o: 'Kill 8 Seeking Remnants, 8 Saturated Remnants, 8 Mana Echoes' },
      { n: 'Heart of Disruption', g: 'Image of Archmage Modera, Silverpine (68, 45)', c: ['An Alarming Request (Emissary Jaques, Southshore)'], o: 'Arcane Mote from the Shade of the Archmage' },
      { n: 'Friend of the Kirin Tor', g: 'Image of Archmage Modera', c: ['Heart of Disruption'], o: 'Deliver the Arcane Mote to Archmage Celindra, Violet Citadel' },
    ],
  },
  bfd: {
    name: 'Blackfathom Deeps', where: 'Ashenvale', link: `${TAVERN}blackfathom-deeps-quests/`,
    quests: [
      { n: 'Knowledge in the Deeps', l: 18, g: 'Gerrig Bonegrip, Forlorn Cavern (Ironforge)', o: 'Find the Lorgalis Manuscript' },
      { n: 'Researching the Corruption', l: 18, g: 'Gershala Nightwhisper, Auberdine (Darkshore)', c: ['The Corruption Abroad (optional, Argos Nightwhisper in Stormwind)'], o: '8 Corrupted Brain Stems (inside or outside)' },
      { n: 'Twilight Falls', l: 20, g: 'Argent Guard Manados, Craftsmen\'s Terrace (Darnassus)', o: '10 Twilight Pendants' },
      { n: 'In Search of Thaelrid', l: 20, g: 'Dawnwatcher Shaedlass, Craftsmen\'s Terrace (Darnassus)', o: 'Find Argent Guard Thaelrid inside' },
      { n: 'Blackfathom Villainy', l: 18, g: 'Argent Guard Thaelrid, alcove near Ghamoo-ra', in: true, o: 'Head of Kelris; turn in to Dawnwatcher Selgorm, Darnassus' },
      { n: 'The Test of Righteousness', cls: 'Paladin' },
      { n: 'The Orb of Soran\'ruk', cls: 'Warlock' },
    ],
  },
  gnomeregan: {
    name: 'Gnomeregan', where: 'Dun Morogh', link: `${TAVERN}gnomeregan-quests/`,
    quests: [
      { n: 'The Grand Betrayal', l: 25, g: 'High Tinker Mekkatorque, Tinker Town (Ironforge)', o: 'Kill Mekgineer Thermaplugg' },
      { n: 'Data Rescue', l: 25, g: 'Master Mechanic Castpipe, Tinker Town (Ironforge)', o: 'Retrieve the Prismatic Punch Card' },
      { n: 'Essential Artificials', l: 24, g: 'Klockmort Spannerspan, Tinker Town (Ironforge)', o: '12 Essential Artificials (inside or outside)' },
      { n: 'Save Techbot\'s Brain!', l: 20, g: 'Tinkmaster Overspark, Tinker Town (Ironforge)', c: ['starts with Brother Sarno, Stormwind Cathedral'], o: 'Techbot\'s Memory Core — Techbot is outside the portal' },
      { n: 'Gyrodrillmatic Excavationators', l: 20, g: 'Shoni the Shilent, Dwarven District (Stormwind)', o: '24 Robo-mechanical Guts' },
      { n: 'Gnogaine', l: 20, g: 'Ozzie Togglevolt, Kharanos', c: ['The Day After'], o: 'Fill the phial from an irradiated trogg, outside the portal' },
      { n: 'The Only Cure is More Green Glow', l: 20, g: 'Ozzie Togglevolt, Kharanos', c: ['The Day After', 'Gnogaine'], o: 'High Potency Radioactive Fallout from tainted mobs inside' },
      { n: 'A Fine Mess', l: 20, g: 'Kernobee, The Dormitory', in: true, o: 'Escort Kernobee out; turn in to Scooty, Booty Bay' },
      { n: 'Grime-Encrusted Ring', l: 25, g: 'Drops from Dark Iron Agents', in: true, o: 'Take it to The Sparklematic 5200 inside (repeatable after)' },
    ],
  },
  drowned: {
    name: 'The Drowned City', where: 'Stranglethorn Vale — underwater entrance past The Vile Reef (21, 28)', levels: '35–42', link: `${TAVERN}the-drowned-city/`,
    note: 'New Forever dungeon. Two Alliance quests are known by name only — where to pick them up hasn\'t been documented yet.',
    quests: [{ n: 'Magics of the Drowned City' }, { n: 'Take Two With Water' }],
  },
  sm: {
    name: 'Scarlet Monastery', where: 'Tirisfal Glades', link: `${TAVERN}scarlet-monastery-quests/`,
    quests: [
      { n: 'In the Name of the Light', l: 34, g: 'Raleigh the Devout, Southshore inn', c: ['Brother Anton (Brother Crowley, Stormwind Cathedral)'], o: 'Kill Loksey, Herod, Mograine and Whitemane (three wings)' },
      { n: 'Mythology of the Titans', l: 28, g: 'Librarian Mae Paledust, Hall of Explorers (Ironforge)', o: 'Book from the Library wing' },
      { n: 'Past Due', l: 30, g: 'Magus Olvek, Silver Enclave (Dalaran)', o: 'Loot Arcanist Doan in the Library' },
      { n: 'Rituals of Power', l: 30, g: 'Magus Tirth, Shimmering Flats', c: ['Journey to the Marsh (any Mage trainer)'], o: 'Book from the Library; return to Tabetha', cls: 'Mage' },
    ],
  },
  rfk: {
    name: 'Razorfen Kraul', where: 'The Barrens', link: `${TAVERN}razorfen-kraul-quests/`,
    quests: [
      { n: 'The Crone of the Kraul', l: 29, g: 'Falfindel Waywarder, Thalanaar (Feralas border)', c: ['Lonebrow\'s Journal'], o: 'Razorflank\'s Medallion from Charlga Razorflank' },
      { n: 'Blueleaf Tubers', l: 20, g: 'Mebok Mizzyrix, Ratchet', o: '6 Blueleaf Tubers — grab the crate, command stick and manual beside him first' },
      { n: 'Mortality Wanes', l: 25, g: 'Heralath Fallowbrook', in: true, o: 'Treshala\'s Pendant (drops from quilboar)' },
      { n: 'Willix the Importer', l: 22, g: 'Willix the Importer', in: true, o: 'Escort him out' },
      { n: 'Fire Hardened Mail', l: 20, g: 'Furen Longbeard, Dwarven District (Stormwind)', c: ['starts with Wu Shen, Trade District'], o: 'Vial of Phlogiston from Roogug, plus other items', cls: 'Warrior' },
    ],
  },
  kroldok: {
    name: "Krol'Dok Stronghold", where: 'Riverglades — cave west of the fortress gates (37, 37)', levels: '40–47', link: `${TAVERN}kroldok-stronghold/`,
    note: 'New Forever dungeon. No quests have been documented yet; two "Krol\'dok Moulding" items inside appear to start quests.', quests: [],
  },

  // ───────────── Master dungeons ─────────────
  rfd: {
    name: 'Razorfen Downs', where: 'The Barrens', link: `${TAVERN}razorfen-downs-quests/`,
    quests: [
      { n: 'Bring the Light', l: 39, g: 'Archbishop Benedictus, Cathedral (Stormwind)', o: 'Kill Amnennar the Coldbringer' },
      { n: 'A Host of Evil', l: 28, g: 'Myriam Moonsinger, hill outside the entrance', o: 'Kill 8 Battleguards, 8 Thornweavers, 8 Death\'s Head Cultists' },
      { n: 'Scourge of the Downs', l: 32, g: 'Belnistrasz, prison cell', in: true, o: 'Return his Oathstone' },
      { n: 'Extinguishing the Idol', l: 32, g: 'Belnistrasz', in: true, c: ['Scourge of the Downs'], o: 'Escort and protect him at the Quilboar Idol' },
    ],
  },
  uldaman: {
    name: 'Uldaman', where: 'Badlands', link: `${TAVERN}uldaman-quests/`,
    quests: [
      { n: 'The Lost Dwarves', l: 35, g: 'Prospector Stormpike, Hall of Explorers (Ironforge)', o: 'Find Baelog; unlocks The Hidden Chamber inside' },
      { n: 'Amulet of Secrets', l: 35, g: 'Hammertoe Grez, just outside the entrance', c: ['A Sign of Hope (Crumpled Map, Hammertoe\'s Digsite)', 'Prospector Ryedol\'s quest'], o: 'Hammertoe\'s Amulet from Magregan Deepshadow' },
      { n: 'The Lost Tablets of Will', l: 35, g: 'Advisor Belgrum, Hall of Explorers (Ironforge)', c: ['Amulet of Secrets'], o: 'Tablet of Will near Galgann Firehammer' },
      { n: 'Uldaman Reagent Run', l: 36, g: 'Ghak Healtouch, Thelsamar (Loch Modan)', c: ['Badlands Reagent Run'], o: '12 Magenta Fungus Caps' },
      { n: 'Reclaimed Treasures', l: 33, g: 'Krom Stoutarm, Hall of Explorers (Ironforge)', o: 'His treasure, just outside the portal' },
      { n: 'Agmond\'s Fate', l: 30, g: 'Prospector Ironband, Ironband\'s Excavation Site (Loch Modan)', c: ['Ironband Wants You (Ironforge)', 'several Loch Modan quests'], o: '4 Carved Stone Urns, outside the portal' },
      { n: 'Solution to Doom', l: 30, g: 'Theldurin the Lost, Badlands', o: 'Tablet of Ryun\'eh, outside the portal' },
      { n: 'The Hidden Chamber', l: 35, g: 'Baelog', in: true, c: ['The Lost Dwarves'], o: 'Build the Staff of Prehistoria and open the chamber' },
      { n: 'The Shattered Necklace', l: 37, g: 'Drops from Shadowforge dwarves', in: true, o: 'Take to Talvash del Kissel, Mystic Ward (Ironforge); continues back inside' },
      { n: 'The Platinum Discs', l: 40, g: 'The Discs of Norgannon, final chamber', in: true, o: 'Activate the Discs; starts a long chain' },
    ],
  },
  zf: {
    name: "Zul'Farrak", where: 'Tanaris', link: `${TAVERN}zulfarrak-quests/`,
    note: 'Bring a **Mallet of Zul\'Farrak** to ring the gong for Gahz\'rilla.',
    quests: [
      { n: 'Troll Temper', l: 40, g: 'Trenton Lighthammer, Gadgetzan', o: '20 Troll Temper' },
      { n: 'Scarab Shells', l: 40, g: 'Tran\'rek, Gadgetzan', o: '5 Uncracked Scarab Shells' },
      { n: 'Divino-matic Rod', l: 40, g: 'Chief Engineer Bilgewhizzle, Gadgetzan', o: 'Rod from Sergeant Bly' },
      { n: 'The Prophecy of Mosh\'aru', l: 40, g: 'Yeh\'kinya, Steamwheedle Port', c: ['Screecher Spirits'], o: 'Tablets from Theka and Hydromancer Velratha' },
      { n: 'Tiara of the Deep', l: 40, g: 'Tabetha, Dustwallow Marsh', o: 'Tiara from Hydromancer Velratha' },
      { n: 'Gahz\'rilla', l: 40, g: 'Wizzle Brassbolts, Shimmering Flats', c: ['The Brassbolts Brothers (Klockmort Spannerspan, Ironforge)'], o: 'Gahz\'rilla\'s Electrified Scale' },
      { n: 'Nekrum\'s Medallion', l: 40, g: 'Thadius Grimshade, Nethergarde Keep', c: ['Witherbark Cages', 'The Altar of Zul', 'one more step'], o: 'Medallion from Nekrum Gutchewer' },
    ],
  },
  maraudon: {
    name: 'Maraudon', where: 'Desolace', link: `${TAVERN}maraudon-quests/`,
    quests: [
      { n: 'Corruption of Earth and Seed', l: 45, g: 'Keeper Marandis, Nijel\'s Point', o: 'Kill Princess Theradras' },
      { n: 'Vyletongue Corruption', l: 41, g: 'Talendria, Nijel\'s Point', o: 'Fill the vial at the orange pool, heal 8 plants' },
      { n: 'Shadowshard Fragments', l: 38, g: 'Archmage Tervosh, Theramore', o: '10 fragments from elementals outside the portal' },
      { n: 'Twisted Evils', l: 41, g: 'Willow, Kormek\'s Hut (Desolace)', o: '15 Theradric Crystal Carvings' },
      { n: 'The Pariah\'s Instructions', l: 39, g: 'Centaur Pariah, south of Mannoroc Coven', o: 'Kill the Nameless Prophet, then the five Khans' },
      { n: 'Legends of Maraudon', l: 41, g: 'Cavindra, caves outside the portal', o: 'Celebrian Rod and Diamond, then speak to Celebras' },
      { n: 'The Scepter of Celebras', l: 41, g: 'Celebras the Redeemed', in: true, c: ['Legends of Maraudon'], o: 'Follow him through the ritual' },
    ],
  },
  alcaz: {
    name: 'Alcaz Island Prison', where: 'Dustwallow Marsh — Alcaz Island, building basement (75, 15)', levels: '48–55', link: `${TAVERN}alcaz-island-prison/`,
    note: 'New Forever dungeon. No quests have been documented yet.', quests: [],
  },
  st: {
    name: 'Sunken Temple', where: 'Swamp of Sorrows', link: `${TAVERN}sunken-temple-quests/`,
    note: 'Every class also has a level 50 class quest here — see the full guide for yours.',
    quests: [
      { n: 'Into The Temple of Atal\'Hakkar', l: 41, g: 'Brohann Caskbelly, Dwarven District (Stormwind)', c: ['In Search of The Temple', 'follow-ups'], o: '10 Atal\'ai Tablets (inside or outside)' },
      { n: 'Haze of Evil', l: 47, g: 'Gregan Brewspewer, near the Twin Colossals (Feralas)', c: ['Muigin and Larion', 'follow-ups'], o: '5 Atal\'ai Haze' },
      { n: 'The Sunken Temple', l: 46, g: 'Angelas Moonbreeze, Feathermoon Stronghold', o: 'Find Marvon Rivetseeker in Tanaris' },
      { n: 'Into the Depths', l: 46, g: 'Marvon Rivetseeker, Broken Pillar (Tanaris)', c: ['The Sunken Temple', 'The Stone Circle'], o: 'Find the Altar of Hakkar' },
      { n: 'Secret of the Circle', l: 46, g: 'Marvon Rivetseeker, Broken Pillar (Tanaris)', c: ['The Sunken Temple', 'The Stone Circle'], o: 'Kill Atal\'alarion, use the Idol of Hakkar' },
      { n: 'Jammal\'an the Prophet', l: 38, g: 'Atal\'ai Exile, Shadra\'Alor (Hinterlands)', o: 'Head of Jammal\'an' },
      { n: 'The God Hakkar', l: 40, g: 'Yeh\'kinya, Steamwheedle Port', c: ['Screecher Spirits', 'the Zul\'Farrak tablet chain'], o: 'Filled Egg of Hakkar from the Avatar of Hakkar' },
      { n: 'The Essence of Eranikus', l: 48, g: 'Drops from the Shade of Eranikus', in: true, o: 'Use it at the Essence Font' },
    ],
  },
  brd: {
    name: 'Blackrock Depths', where: 'Blackrock Mountain', link: `${TAVERN}blackrock-depths-quests/`,
    note: 'The **Onyxia attunement** runs through here too (Marshal Windsor steps) — see `/quests Onyxia\'s Lair`. Dark Iron Legacy rewards the Shadowforge Key.',
    quests: [
      { n: 'Dark Iron Legacy', l: 48, g: 'Franclorn Forgewright (ghost, Blackrock Mountain)', o: 'Ironfel from Fineous Darkvire — rewards the **Shadowforge Key**' },
      { n: 'Attunement to the Core', l: 55, g: 'Lothos Riftwaker, Blackrock Mountain', o: 'Core Fragment by the raid portal' },
      { n: 'The Fate of the Kingdom', l: 50, g: 'King Magni Bronzebeard, Ironforge', c: ['The Smoldering Ruins of Thaurissan', 'Kharan Mighthammer', 'Kharan\'s Tale', 'The Bearer of Bad News'], o: 'Kill the Emperor, keep Princess Moira alive; then The Princess\'s Surprise' },
      { n: 'Incendius!', l: 48, g: 'Jalinda Sprig, Morgan\'s Vigil', c: ['Overmaster Pyron (outside the portal)'], o: 'Kill Lord Incendius' },
      { n: 'The Good Stuff', l: 50, g: 'Oralius, Morgan\'s Vigil', o: '20 Dark Iron Fanny Packs' },
      { n: 'Hurley Blackbreath', l: 50, g: 'Ragnar Thunderbrew, Kharanos', c: ['Ragnar Thunderbrew (optional, Nethergarde Keep)'], o: 'Lost Thunderbrew Recipe' },
      { n: 'Ribbly Screwspigot', l: 48, g: 'Yuka Screwspigot, Flame Crest', c: ['Yuka Screwspigot (Steamwheedle Port)'], o: 'Ribbly\'s Head' },
      { n: 'The Heart of the Mountain', l: 50, g: 'Maxwort Uberglint, Flame Crest', o: 'Heart of the Mountain from the vault (12 Relic Coffer Keys)' },
      { n: 'A Taste of Flame', l: 52, g: 'Cyrus Therepentous, Slither Rock', o: 'Encased Fiery Essence from Bael\'Gar' },
      { n: 'The Love Potion', l: 50, g: 'Mistress Nagmara', in: true, o: '4 Gromsblood, 10 Giant Silver Vein, Nagmara\'s Filled Vial' },
    ],
  },
  blackmaw: {
    name: 'Blackmaw Hold', where: 'Azshara — furbolg tunnel (39, 33)', levels: '55–60', link: `${TAVERN}blackmaw-hold/`,
    note: 'New Forever dungeon, and one of the ways into the Barrow Deeps raid. No quests have been documented yet.', quests: [],
  },
  lbrs: {
    name: 'Lower Blackrock Spire', where: 'Blackrock Mountain', link: `${TAVERN}lower-blackrock-spire-quests/`,
    quests: [
      { n: 'Seal of Ascension', l: 55, g: 'Vaelan (disguised Scarshield Infiltrator on a ledge)', in: true, o: 'Gems from Voone, Omokk and Wyrmthalak — this is the **key to Upper Blackrock Spire** (needs an Unadorned Seal of Ascension)' },
      { n: 'Put Her Down', l: 55, g: 'Helendis Riverhorn, Morgan\'s Vigil', o: 'Kill Halycon' },
      { n: 'Maxwell\'s Mission', l: 55, g: 'Marshal Maxwell, Morgan\'s Vigil', c: ['Bijou\'s Belongings (inside)', 'Message to Maxwell'], o: 'Kill Voone, Omokk and Wyrmthalak' },
      { n: 'Kibler\'s Exotic Pets', l: 55, g: 'Kibler, Flame Crest', o: 'Cage a Bloodaxe Worg Pup' },
      { n: 'En-Ay-Es-Tee-Why', l: 55, g: 'Kibler, Flame Crest', o: '15 Spire Spider Eggs' },
      { n: 'Mother\'s Milk', l: 55, g: 'Ragged John, Flame Crest', o: 'Get poisoned by Mother Smolderweb' },
      { n: 'The Final Tablets', l: 40, g: 'Prospector Ironboot, Steamwheedle Port', c: ['Screecher Spirits', 'the Zul\'Farrak tablet chain'], o: 'Fifth and Sixth Mosh\'aru Tablets' },
      { n: 'Bijou\'s Belongings', l: 55, g: 'Bijou', in: true, o: 'Retrieve her belongings; then Message to Maxwell' },
      { n: 'Urok Doomhowl', l: 55, g: 'Warosh', in: true, o: 'Warosh\'s Mojo (needs Roughshod Pike and Omokk\'s Head)' },
      { n: 'General Drakkisath\'s Command', l: 55, g: 'Drops from Overlord Wyrmthalak', in: true, o: 'Take to Marshal Maxwell' },
    ],
  },
  ubrs: {
    name: 'Upper Blackrock Spire', where: 'Blackrock Mountain', link: `${TAVERN}upper-blackrock-spire-quests/`,
    note: 'Someone in the group needs the **Seal of Ascension** (from Lower Blackrock Spire) to open the door. The last **Onyxia attunement** step is here: the Blood of the Black Dragon Champion from General Drakkisath.',
    quests: [
      { n: 'Doomrigger\'s Clasp', l: 57, g: 'Mayara Brightwing, Morgan\'s Vigil', c: ['Mayara Brightwing (optional, Stormwind Keep)'], o: 'Retrieve Doomrigger\'s Clasp' },
      { n: 'Egg Freezing', l: 57, g: 'Tinkee Steamboil, Flame Crest', c: ['Tinkee Steamboil (optional, Everlook)'], o: 'Use the Eggscilloscope on a Rookery egg' },
      { n: 'Egg Collection', l: 57, g: 'Tinkee Steamboil, Flame Crest', c: ['Egg Freezing'], o: '8 Collected Dragon Eggs — leads on to Dawn\'s Gambit (Scholomance)' },
      { n: 'Eye of the Emberseer', l: 56, g: 'Duke Hydraxis, Azshara', c: ['Poisoned Water', 'Stormers and Rumblers'], o: 'Eye of the Emberseer' },
    ],
  },
  scholo: {
    name: 'Scholomance', where: 'Western Plaguelands (Caer Darrow)', link: `${TAVERN}scholomance-quests/`,
    note: 'The door needs a **Skeleton Key** — one person with it can open for the group.',
    quests: [
      { n: 'The Key to Scholomance', l: 55, g: 'Alchemist Arbington, Chillwind Camp', c: ['Clear the Way', 'All Along the Watchtowers', 'Scholomance', 'Skeletal Fragments', 'Mold Rhymes With…', 'Fire Plume Forged', 'Araj\'s Scarab'], o: 'Rewards the **Skeleton Key** (group chain)' },
      { n: 'Barov Family Fortune', l: 52, g: 'Weldon Barov, Chillwind Camp', o: '4 deeds; then The Last Barov' },
      { n: 'Plagued Hatchlings', l: 55, g: 'Betina Bigglezink, Light\'s Hope Chapel', o: 'Kill 20 Plagued Hatchlings' },
      { n: 'Doctor Theolen Krastinov, the Butcher', l: 55, g: 'Eva Sarkhoff, Caer Darrow', o: 'Kill Krastinov; then Krastinov\'s Bag of Horrors → Kirtonos the Herald' },
      { n: 'The Lich, Ras Frostwhisper', l: 57, g: 'Magistrate Marduke, Caer Darrow', c: ['the Krastinov chain', 'The Human, Ras Frostwhisper', 'The Dying, Ras Frostwhisper', 'Menethil\'s Gift (Stratholme)', 'Soulbound Keepsake'], o: 'Use the Soulbound Keepsake on Ras **before** killing him' },
      { n: 'Dawn\'s Gambit', l: 57, g: 'Betina Bigglezink, Light\'s Hope Chapel', c: ['Egg Freezing (UBRS)', 'Egg Collection', 'Leonid Barthalomew', 'Betina Bigglezink'], o: 'Kill Vectus' },
    ],
  },
  strat_live: {
    name: 'Stratholme — Living', where: 'Eastern Plaguelands', link: `${TAVERN}stratholme-living-quests/`,
    quests: [
      { n: 'The Archivist', l: 55, g: 'Duke Nicholas Zverenhoff, Light\'s Hope Chapel', o: 'Kill Archivist Galford, burn the archive; then The Truth Comes Crashing Down' },
      { n: 'The Great Ezra Grimm', l: 55, g: 'Smokey LaRue, Light\'s Hope Chapel', o: 'Grimm\'s Premium Tobacco' },
      { n: 'The Restless Souls', l: 55, g: 'Egan, Terrordale', c: ['The Restless Souls (Caretaker Alen, near Light\'s Hope)'], o: 'Blast 15 ghostly citizens with Egan\'s Blaster' },
      { n: 'Of Love and Family', l: 52, g: 'Artist Renfray, Caer Darrow', c: ['Tirion Fordring\'s three quests', 'Redemption', 'Of Forgotten Memories', 'Of Lost Honor'], o: 'Loot the painting in Stratholme' },
      { n: 'The Medallion of Faith', l: 55, g: 'Aurius, the chapel', in: true, o: 'Medallion from Malor\'s Strongbox' },
      { n: 'The Truth Comes Crashing Down', l: 55, g: 'Balnazzar\'s Head (drop)', in: true, c: ['The Archivist'], o: 'Deliver to Zverenhoff' },
    ],
  },
  strat_ud: {
    name: 'Stratholme — Undead', where: 'Eastern Plaguelands', link: `${TAVERN}stratholme-undead-quests/`,
    quests: [
      { n: 'Houses of the Holy', l: 55, g: 'Leonid Barthalomew, Light\'s Hope Chapel', o: '5 Stratholme Holy Water' },
      { n: 'The Flesh Does Not Lie', l: 55, g: 'Betina Bigglezink, Light\'s Hope Chapel', o: '10 Plagued Flesh Samples; then The Active Agent' },
      { n: 'Above and Beyond', l: 55, g: 'Duke Nicholas Zverenhoff, Light\'s Hope Chapel', c: ['The Archivist', 'The Truth Comes Crashing Down'], o: 'Head of Baron Rivendare' },
      { n: 'Menethil\'s Gift', l: 57, g: 'Leonid Barthalomew, Light\'s Hope Chapel', c: ['the Scholomance Krastinov / Ras Frostwhisper chain'], o: 'Use Menethil\'s Gift in front of Baron Rivendare' },
      { n: 'Aurius\' Reckoning', l: 55, g: 'Aurius, Alonsus Chapel', in: true, c: ['The Medallion of Faith'], o: 'Speak to Aurius after the last boss' },
    ],
  },
  dm_east: {
    name: 'Dire Maul — East', where: 'Feralas', link: `${TAVERN}dire-maul-east-quests/`,
    note: 'Chase down Pusillin for the **Crescent Key** — it opens the other two wings.',
    quests: [
      { n: 'Lethtendris\'s Web', l: 54, g: 'Latronicus Moonspear, Feathermoon Stronghold', c: ['Feathermoon Stronghold'], o: 'Lethtendris\'s Web' },
      { n: 'Pusillin and the Elder Azj\'Tordin', l: 54, g: 'Azj\'Tordin, Lariss Pavilion (Feralas)', o: 'Book of Incantations from Pusillin' },
      { n: 'Shards of the Felvine', l: 56, g: 'Rabine Saturna, Nighthaven (Moonglade)', c: ['A Reliquary of Purity'], o: 'Seal a Felvine Shard in the Reliquary' },
      { n: 'Arcane Refreshment', l: 60, g: 'Lorekeeper Lydros, the Athenaeum', in: true, o: 'Hydrospawn Essence', cls: 'Mage' },
    ],
  },
  dm_west: {
    name: 'Dire Maul — West', where: 'Feralas', link: `${TAVERN}dire-maul-west-quests/`,
    note: 'Needs the Crescent Key (from Pusillin in the East wing).',
    quests: [
      { n: 'Elven Legends', l: 54, g: 'Scholar Runethorn, Feathermoon Stronghold', o: 'Find Kariel Winthalus' },
      { n: 'The Madness Within', l: 56, g: 'Shen\'dralar Ancient', in: true, o: 'Kill Immol\'thar and Prince Tortheldrin; then The Treasure of the Shen\'dralar' },
    ],
  },
  dm_north: {
    name: 'Dire Maul — North', where: 'Feralas', link: `${TAVERN}dire-maul-north-quests/`,
    note: 'Needs the Crescent Key. All quests start inside. Don\'t turn in Free Knot! if you still want the Ogre Suit — he leaves.',
    quests: [
      { n: 'A Broken Trap', l: 56, g: 'Broken Trap', in: true, o: 'Repair with Frost Oil and a Thorium Widget' },
      { n: 'The Gordok Ogre Suit', l: 54, g: 'Knot Thimblejack', in: true, o: 'Leather, runecloth, rune thread and Ogre Tannin' },
      { n: 'Free Knot!', l: 57, g: 'Knot Thimblejack', in: true, o: 'Gordok Shackle Key' },
      { n: 'Unfinished Gordok Business', l: 56, g: 'Captain Kromcrush', in: true, o: 'Gauntlet of Gordok Might from Prince Tortheldrin' },
    ],
  },
  shaper: {
    name: "Shaper's Terrace", where: "Un'Goro Crater — hill above Marshal's Refuge", levels: '58–60', link: `${TAVERN}shapers-terrace/`,
    note: 'New Forever dungeon. No quests have been documented yet.', quests: [],
  },
};

// Names people type in /lfg that mean more than one wing.
const groups = {
  'blackrock spire': ['lbrs', 'ubrs'], stratholme: ['strat_live', 'strat_ud'], strat: ['strat_live', 'strat_ud'],
  'dire maul': ['dm_east', 'dm_west', 'dm_north'],
};
const aliases = {
  deadmines: 'deadmines', vc: 'deadmines', stockades: 'stockade', stocks: 'stockade', wc: 'wailing', sfk: 'shadowfang', bfd: 'bfd',
  gnomer: 'gnomeregan', sm: 'sm', 'scarlet': 'sm', rfk: 'rfk', rfd: 'rfd', ulda: 'uldaman', zf: 'zf', mara: 'maraudon',
  st: 'st', 'atal\'hakkar': 'st', brd: 'brd', lbrs: 'lbrs', ubrs: 'ubrs', scholo: 'scholo', ony: 'onyxia', onyxia: 'onyxia',
  'dm east': 'dm_east', 'dm west': 'dm_west', 'dm north': 'dm_north', tribute: 'dm_north', dalaran: 'dalaran', rfc: 'ragefire',
};

const norm = (s) => String(s).toLowerCase().replace(/[’`]/g, "'").replace(/\bthe\b/g, ' ').replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();

// Finds the quest pages for a raid post or a typed dungeon name. Returns a list of keys (several for multi-wing dungeons).
function lookup(text, kind) {
  if (kind && instances[kind]) return [kind];
  const t = norm(text || '');
  if (!t) return [];
  for (const [key, inst] of Object.entries(instances)) if (norm(inst.name) === t) return [key];
  for (const [name, keys] of Object.entries(groups)) if (t === name) return keys;
  // Looser: the title contains a dungeon name or a well-known abbreviation as a whole word ("BRD lava run", "Strat live tonight").
  const has = (needle) => new RegExp(`(^| )${needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( |$)`).test(t);
  const hits = Object.entries(instances).filter(([, inst]) => has(norm(inst.name).replace(/ lower | upper /g, ' '))).map(([k]) => k);
  if (hits.length) return hits;
  for (const [a, key] of Object.entries(aliases)) if (has(a)) return [key];
  for (const [name, keys] of Object.entries(groups)) if (has(name)) return keys;
  return [];
}

module.exports = { instances, lookup };
