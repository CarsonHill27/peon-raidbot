// Everything you'd want to tweak lives here. Plain values, no code knowledge needed.
module.exports = {
  // Shown in the footer of raid posts.
  guild: { name: '<peon>', faction: 'Alliance', realmType: 'RP-PvP', game: 'WoW: Forever' },

  // The official roster (/setup roster). `thanks` is a line shown on it — set it to null to drop it.
  roster: {
    thanks: '👑 A heartfelt thank-you to <@139874509455884289> for updating the roster. He asked for this line to be bigger. It will not be bigger.',
  },

  // Times typed into /raid create, /lfg, /away and /schedule are read in this timezone.
  timezone: process.env.TIMEZONE || 'America/New_York',

  // Default reminder pings, in minutes before start. Change per server with /setup reminders.
  reminderMinutes: [15],

  // Raids are marked finished this many minutes after start unless a duration is given on the post.
  defaultDurationMinutes: 180,

  // Temporary sign-up roles: everyone signed up for an event (roster, bench, tentative/maybe — not "absent") gets a
  // pingable role like "📣 Barrow Deeps · Sun 12/21". It's deleted when the event finishes or is cancelled.
  squadRoles: { enabled: true, color: 0x3498db },

  // 📊 #raid-reports: recaps after every logged session, first-kill shoutouts, and the weekly report (src/reports.js).
  // Warcraft Logs needs WCL_CLIENT_ID / WCL_CLIENT_SECRET in .env; without them only the bot's own stats are posted.
  reports: {
    channelId: process.env.REPORTS_CHANNEL_ID || '1584403903712075807',
    weekly: { weekday: 2, hour: 11 }, // Tuesday 11 AM (an hour after reset), covering the 7 days before
    // Secret/optional bosses: shown when killed, but never part of "8/8" or a full clear (Barrow Deeps has 8 + Umbrinoth).
    // Warcraft Logs lists him as a 9th boss, so without this a full clear reads 8/9.
    optionalBosses: ['Umbrinoth'],
    warcraftLogs: {
      guildId: Number(process.env.WCL_GUILD_ID) || 844340, // forever.warcraftlogs.com/guild/id/844340
      site: 'forever.warcraftlogs.com', // data + report links
      tokenSite: 'www.warcraftlogs.com', // the login token must come from the main site
      pollMinutes: 10, // how often to look for new logs
      settleMinutes: 30, // a log counts as "done" once it hasn't grown for this long
    },
  },

  // Weekly raid reset, in the timezone above. weekday: 1 = Monday … 7 = Sunday.
  // Americas realms reset Tuesday 7 AM Pacific, which is 10 AM Eastern. Drives the "next reset" line in raid guides,
  // /lockouts, and the warning when someone signs the same character into the same raid twice in one lockout.
  reset: { weekday: 2, hour: 10 },

  // Raid presets. comp = slot caps per role; extra signups go to the bench automatically.
  // attune = an attunement key from the list further down (people without it get flagged).
  raids: {
    barrow: { name: 'Barrow Deeps', size: 10, comp: { tank: 2, healer: 2, dps: 6 }, bosses: 8 }, // plus Umbrinoth, the optional 9th (see reports.optionalBosses)
    hyjal: { name: 'Hyjal Summit', size: 20, comp: { tank: 3, healer: 5, dps: 12 }, bosses: 13 },
    onyxia: { name: "Onyxia's Lair", size: 40, comp: { tank: 4, healer: 10, dps: 26 }, bosses: 1, attune: 'onyxia' },
  },

  // Sizes offered for "Custom event" in /raid create (world bosses, PvP nights, RP events…).
  customComps: {
    5: { tank: 1, healer: 1, dps: 3 },
    10: { tank: 2, healer: 2, dps: 6 },
    20: { tank: 3, healer: 5, dps: 12 },
    40: { tank: 4, healer: 10, dps: 26 },
  },

  // Attunements people can tick off per character with /char attune.
  attunements: {
    onyxia: { name: "Onyxia's Lair", item: 'Drakefire Amulet' },
  },

  // 5-man preset used by /lfg, and the dungeon names it suggests.
  dungeon: { size: 5, comp: { tank: 1, healer: 1, dps: 3 } },
  dungeons: [
    'The Stockade', 'Ragefire Chasm', 'Hall of Thanes', 'Ruins of Lordaeron', 'Wailing Caverns', 'The Deadmines',
    'Shadowfang Keep', 'Excavation Site: Wetlands', 'City of Dalaran', 'Blackfathom Deeps', 'Gnomeregan',
    'The Drowned City', 'Scarlet Monastery', 'Razorfen Kraul', "Krol'Dok Stronghold", 'Razorfen Downs', 'Uldaman',
    "Zul'Farrak", 'Maraudon', 'Alcaz Island Prison', 'Sunken Temple', 'Blackrock Depths', 'Blackmaw Hold',
    'Blackrock Spire', 'Scholomance', 'Stratholme', 'Dire Maul', "Shaper's Terrace",
  ],

  // label = heading on raid posts, name = Discord role name.
  // Swap any emoji for a custom server emoji if you like, e.g. '<:tank:123456789012345678>'.
  roles: {
    tank: { label: 'Tanks', name: 'Tank', emoji: '🛡️' },
    healer: { label: 'Healers', name: 'Healer', emoji: '💚' },
    melee: { label: 'Melee', name: 'Melee', emoji: '⚔️' },
    ranged: { label: 'Ranged', name: 'Ranged', emoji: '🏹' },
  },

  // Each spec lists the roles it can fill in Forever; the first one is the default.
  classes: {
    Druid: { emoji: '🐻', specs: { Balance: ['ranged'], Feral: ['tank', 'melee'], Restoration: ['healer'] } },
    Hunter: { emoji: '🎯', specs: { 'Beast Mastery': ['ranged'], Marksmanship: ['ranged'], Survival: ['ranged'] } },
    Mage: { emoji: '🔮', specs: { Arcane: ['ranged'], Fire: ['ranged'], Frost: ['ranged'] } },
    Paladin: { emoji: '🔨', specs: { Holy: ['healer'], Protection: ['tank'], Retribution: ['melee'] } },
    Priest: { emoji: '✨', specs: { Discipline: ['healer'], Holy: ['healer'], Shadow: ['ranged'] } },
    Rogue: { emoji: '🗡️', specs: { Assassination: ['melee'], Combat: ['melee'], Subtlety: ['melee'] } },
    Shaman: { emoji: '⚡', specs: { Elemental: ['ranged'], Enhancement: ['melee'], Restoration: ['healer'] } },
    Warlock: { emoji: '💀', specs: { Affliction: ['ranged'], Demonology: ['ranged'], Destruction: ['ranged'] } },
    Warrior: { emoji: '🪓', specs: { Arms: ['melee'], Fury: ['melee'], Protection: ['tank'] } },
  },

  // Professions people can have on a character. primary = counts toward the usual two-profession limit.
  // These are the Classic professions; add or rename lines here if Forever changes them.
  // Gear that raises a gathering skill past what you've trained (people tick what they have under Edit character).
  // Only the best item in a `group` counts — e.g. one glove enchant. raidSkin: Skinning needed for raid bosses
  // (creature level × 5, so a level-63 boss like Onyxia takes 315). From the WoW: Forever profession guides.
  skillGear: {
    raidSkin: 315,
    Skinning: [
      { id: 'pips', name: 'Pip\'s Skinner', bonus: 10, note: 'The Beast, UBRS · also a skinning knife' },
      { id: 'shapers', name: 'Cartilage Shapers', bonus: 4 },
      { id: 'gskin', name: 'Enchant Gloves - Skinning', bonus: 5, group: 'gloves' },
      { id: 'gskin2', name: 'Enchant Gloves - Advanced Skinning', bonus: 10, group: 'gloves' },
    ],
    Mining: [
      { id: 'mhelm', name: 'Goblin Mining Helm', bonus: 5 },
      { id: 'mcape', name: 'Miner\'s Cape', bonus: 2 },
      { id: 'gmine', name: 'Enchant Gloves - Mining', bonus: 2, group: 'gloves' },
      { id: 'gmine2', name: 'Enchant Gloves - Advanced Mining', bonus: 5, group: 'gloves' },
    ],
    Herbalism: [
      { id: 'hgloves', name: 'Herbalist\'s Gloves', bonus: 5 },
      { id: 'gherb', name: 'Enchant Gloves - Herbalism', bonus: 2, group: 'gloves' },
      { id: 'gherb2', name: 'Enchant Gloves - Advanced Herbalism', bonus: 5, group: 'gloves' },
    ],
  },

  professions: {
    Alchemy: { primary: true }, Blacksmithing: { primary: true }, Enchanting: { primary: true }, Engineering: { primary: true },
    Herbalism: { primary: true }, Leatherworking: { primary: true }, Mining: { primary: true }, Skinning: { primary: true },
    Tailoring: { primary: true }, Cooking: { primary: false }, 'First Aid': { primary: false }, Fishing: { primary: false },
  },

  // Crafting order desks — one per crafting profession. Orders live in the orders forum (one post each) and/or the
  // commissions channel. Each desk has a short menu of common orders with a one-line "what it does" (max 100 characters);
  // people can always pick "Something else" and type anything. Numbers are Classic / WoW: Forever tooltip values — edit
  // freely if Forever changes something. cooldown = a once-every-few-days craft the board keeps a timer for.
  commissions: {
    Alchemy: {
      emoji: '⚗️',
      crafter: 'alchemist',
      blurb: 'Flasks, elixirs, potions and transmutes from the guild\'s alchemists.',
      cooldown: { name: 'Transmute', hours: 48 },
      menu: {
        Flasks: ['Flask of the Titans', 'Flask of Supreme Power', 'Flask of Distilled Wisdom', 'Flask of Chromatic Resistance', 'Flask of Petrification',
          'Flask of Natural Accuracy', 'Flask of Natural Aggression', 'Flask of Natural Precision', 'Flask of Natural Swiftness'],
        Elixirs: ['Elixir of the Mongoose', 'Elixir of Greater Strength', 'Elixir of Greater Agility', 'Elixir of Brute Force', 'Greater Arcane Elixir', 'Arcane Elixir',
          'Elixir of Shadow Power', 'Elixir of Fire Power', 'Elixir of Holy Power', 'Elixir of Frost Power', 'Elixir of Fortitude', 'Elixir of Greater Fortitude', 'Elixir of Greater Defense',
          'Mageblood Elixir', 'Elixir of Greater Intellect', 'Greater Mageblood Elixir', 'Elixir of the Phalanx', 'Elixir of Nature Power',
          'Greater Cleric\'s Elixir', 'Elixir of the Owl', 'Elixir of the Grizzly', 'Gift of Arthas'],
        // Healing potions are First Aid in Forever (anyone can learn them), so they're not on this desk.
        Potions: ['Major Mana Potion', 'Superior Mana Potion', 'Greater Mana Potion', 'Major Rejuvenation Potion',
          'Greater Fire Protection Potion', 'Greater Nature Protection Potion', 'Greater Shadow Protection Potion', 'Greater Frost Protection Potion',
          'Greater Arcane Protection Potion', 'Free Action Potion', 'Limited Invulnerability Potion', 'Restorative Potion', 'Swiftness Potion',
          'Mighty Rage Potion', 'Great Rage Potion', 'Greater Stoneshield Potion', 'Major Frenzy Potion', 'Major Spellblasting Potion', 'Major Mender\'s Potion'],
        'Transmutes & other': ['Transmute: Arcanite', 'Transmute: Elemental Fire', 'Transmute: Undeath to Water', 'Transmute: Iron to Gold',
          'Transmute: Mithril to Truesilver', 'Philosopher\'s Stone'],
      },
      // Quick "what does it do" line shown under each item in the order menu and on the order card (max 100 characters).
      // Numbers are from Wowhead's Classic / WoW: Forever tooltips — edit any line freely if Forever changes one.
      info: {
        'Flask of the Titans': '+1200 max health · 2 hrs · lasts through death',
        'Flask of Supreme Power': '+150 spell damage · 2 hrs · lasts through death',
        'Flask of Distilled Wisdom': '+2000 max mana · 2 hrs · lasts through death',
        'Flask of Chromatic Resistance': '+25 to all resistances · 2 hrs · lasts through death',
        'Flask of Petrification': 'Immune to all damage for 60 sec, but you can\'t move or act',
        'Elixir of the Mongoose': '+25 Agility and +2% crit · 1 hr',
        'Elixir of Greater Strength': '+25 Strength · 1 hr (Elixir of Giants in Classic)',
        'Flask of Natural Accuracy': '+30 Stamina; +2% hit in Hyjal, Barrow Deeps & Mount Hyjal · 2 hrs',
        'Flask of Natural Aggression': '+30 Stamina; +2% crit in Hyjal, Barrow Deeps & Mount Hyjal · 2 hrs',
        'Flask of Natural Precision': '+30 Stamina; 2% less dodged/parried in Hyjal, Barrow & Mount Hyjal · 2 hrs',
        'Flask of Natural Swiftness': '+30 Stamina; +2% haste in Hyjal, Barrow Deeps & Mount Hyjal · 2 hrs',
        'Greater Mageblood Elixir': '20 mana every 5 sec · 1 hr (the strong Mageblood)',
        'Elixir of the Phalanx': '+400 max health and +500 armor · 1 hr · tank elixir',
        'Elixir of Nature Power': 'New in Forever: +40 nature spell damage · 1 hr',
        'Greater Cleric\'s Elixir': '+40 healing · 1 hr',
        'Elixir of the Owl': '+25 Intellect and +2% crit · 1 hr · healers & casters (only one crit elixir counts)',
        'Elixir of the Grizzly': '+25 Strength and +2% crit · 1 hr · instead of Mongoose (only one crit elixir counts)',
        'Gift of Arthas': 'Attackers have a 30% chance to take +8 damage per hit; +10 shadow resist · 1 hr · tanks',
        'Major Frenzy Potion': '+80 attack power · 30 sec (shares the potion cooldown)',
        'Major Spellblasting Potion': '+47 spell damage · 30 sec (shares the potion cooldown)',
        'Major Mender\'s Potion': '+88 healing · 30 sec (shares the potion cooldown)',
        'Elixir of Greater Agility': '+25 Agility · 1 hr',
        'Elixir of Brute Force': '+18 Strength and Stamina · 1 hr',
        'Greater Arcane Elixir': '+35 spell damage · 1 hr',
        'Elixir of Shadow Power': '+40 shadow spell damage · 1 hr',
        'Elixir of Fire Power': '+10 fire spell damage · 1 hr (Greater Firepower isn\'t in Forever)',
        'Elixir of Holy Power': '+40 holy spell damage · 1 hr',
        'Elixir of Frost Power': '+15 frost spell damage · 1 hr',
        'Elixir of Fortitude': '+200 max health · 1 hr (Greater gives +400)',
        'Elixir of Greater Fortitude': '+400 max health · 1 hr · budget tank elixir (vendor recipe)',
        'Arcane Elixir': '+20 spell damage · 1 hr · budget Greater Arcane (trainer recipe)',
        'Great Rage Potion': '+30–60 rage · budget Mighty Rage (vendor recipe)',
        'Elixir of Greater Defense': '+450 armor · 1 hr (was Superior Defense in Classic)',
        'Mageblood Elixir': '12 mana every 5 sec · 1 hr (was Mageblood Potion)',
        'Elixir of Greater Intellect': '+25 Intellect · 1 hr',
        'Major Healing Potion': 'Big heal · First Aid makes these in Forever, not alchemy',
        'Major Mana Potion': 'Restores 1350–2250 mana',
        'Superior Healing Potion': 'Restores 700–900 health',
        'Superior Mana Potion': 'Restores 900–1500 mana',
        'Greater Healing Potion': 'Restores 455–585 health',
        'Greater Mana Potion': 'Restores 700–900 mana',
        'Major Rejuvenation Potion': 'Restores 1440–1760 health and mana',
        'Greater Fire Protection Potion': 'Absorbs 1950–3250 fire damage · 2 min',
        'Greater Nature Protection Potion': 'Absorbs 1950–3250 nature damage · 2 min',
        'Greater Shadow Protection Potion': 'Absorbs 1950–3250 shadow damage · 2 min',
        'Greater Frost Protection Potion': 'Absorbs 1950–3250 frost damage · 2 min',
        'Greater Arcane Protection Potion': 'Absorbs 1950–3250 arcane damage · 2 min',
        'Free Action Potion': 'Immune to stuns and slows/roots · 30 sec',
        'Limited Invulnerability Potion': 'Immune to physical attacks · 6 sec',
        'Restorative Potion': 'Removes a magic, curse, poison or disease every 5 sec · 30 sec',
        'Swiftness Potion': '+50% run speed · 15 sec',
        'Mighty Rage Potion': '+45–75 rage and +60 Strength · 20 sec',
        'Greater Stoneshield Potion': '+2000 armor · 2 min',
        'Transmute: Arcanite': 'Thorium Bar + Arcane Crystal → Arcanite Bar · 48 hr cooldown',
        'Transmute: Elemental Fire': 'Heart of Fire → 3 Elemental Fire',
        'Transmute: Undeath to Water': 'Essence of Undeath → Essence of Water',
        'Transmute: Iron to Gold': 'Iron Bar → Gold Bar',
        'Transmute: Mithril to Truesilver': 'Mithril Bar → Truesilver Bar',
        'Philosopher\'s Stone': 'The tool alchemists need for most transmutes',
      },
    },
    Enchanting: {
      emoji: '✨',
      crafter: 'enchanter',
      blurb: 'Weapon and armor enchants. These go through the trade window, so you\'ll meet up in game — bring the mats if you have them.',
      // Forever versions (Dec 2026): many Classic enchants got stronger or changed stat, and there are new Merchant's Favor
      // formulas, including necklace enchants. Stats from method.gg's Forever enchant list, rankedboost.com and timesaver.gg.
      menu: {
        'Weapon & off-hand': ['Enchant Weapon - Crusader', 'Enchant Weapon - Mighty Intellect', 'Enchant Weapon - Mighty Spirit', 'Enchant Weapon - Superior Striking',
          'Enchant Weapon - Fiery Weapon', 'Enchant 2H Weapon - Agility', 'Enchant 2H Weapon - Strength', 'Enchant 2H Weapon - Spellblasting',
          'Enchant 2H Weapon - Mighty Spell Power', 'Enchant 2H Weapon - Mighty Healing Power', 'Enchant Off-Hand - Wisdom',
          'Enchant Weapon - Spell Power', 'Enchant Weapon - Healing Power'],
        'Chest, bracer & gloves': ['Enchant Chest - Greater Stats', 'Enchant Chest - Major Stamina', 'Enchant Chest - Major Intellect',
          'Enchant Bracer - Superior Strength', 'Enchant Bracer - Superior Stamina', 'Enchant Bracer - Superior Agility', 'Enchant Bracer - Greater Spellpower',
          'Enchant Bracer - Superior Intellect', 'Enchant Bracer - Healing Power', 'Enchant Gloves - Superior Strength', 'Enchant Gloves - Greater Agility',
          'Enchant Gloves - Arcane Power', 'Enchant Gloves - Holy Power', 'Enchant Gloves - Natural Power', 'Enchant Gloves - Threat'],
        'Cloak, boots, shield & neck': ['Enchant Cloak - Agility', 'Enchant Cloak - Superior Defense', 'Enchant Cloak - Subtlety',
          'Enchant Boots - Minor Speed', 'Enchant Boots - Greater Agility', 'Enchant Boots - Greater Stamina', 'Enchant Boots - Spirit',
          'Enchant Shield - Excellent Stamina', 'Enchant Shield - Greater Stamina', 'Enchant Necklace - Strength', 'Enchant Necklace - Agility',
          'Enchant Necklace - Spell Power', 'Enchant Necklace - Healing Power'],
        // Brilliant Wizard/Mana Oil are left off: their formulas need Zandalar Tribe rep (Zul'Gurub), which isn't in Forever yet.
        Oils: ['Wizard Oil', 'Lesser Mana Oil'],
      },
      info: {
        'Enchant Weapon - Crusader': 'Chance on hit: heals you and gives +100 Strength for 15 sec',
        'Enchant Weapon - Mighty Intellect': '+22 Intellect · caster pick until Spell Power is out (BRD formula)',
        'Enchant Weapon - Mighty Spirit': '+22 Spirit · healer pick until Healing Power is out (BRD formula)',
        'Enchant Weapon - Superior Striking': '+5 weapon damage · dagger rogues',
        'Enchant Weapon - Fiery Weapon': 'Chance on hit: 40 fire damage',
        'Enchant Weapon - Spell Power': '+30 spell damage and healing · formula is from Molten Core (not out yet)',
        'Enchant Weapon - Healing Power': '+55 healing, +19 spell damage · formula is from Molten Core (not out yet)',
        'Enchant 2H Weapon - Agility': '+25 Agility on a two-hander · hunters, feral',
        'Enchant 2H Weapon - Strength': 'New: +25 Strength on a two-hander',
        'Enchant 2H Weapon - Spellblasting': 'New: +65 spell power on a two-hander · Ret paladins, staff casters',
        'Enchant 2H Weapon - Mighty Spell Power': 'New: +55 spell damage and healing on a two-hander',
        'Enchant 2H Weapon - Mighty Healing Power': 'New: +100 healing, +34 spell damage on a two-hander',
        'Enchant Off-Hand - Wisdom': 'New: +6 Intellect, +5 Spirit on an off-hand',
        'Enchant Chest - Greater Stats': '+4 to all stats',
        'Enchant Chest - Major Stamina': '+10 Stamina (was Major Health in Classic)',
        'Enchant Chest - Major Intellect': '+10 Intellect (was Major Mana in Classic)',
        'Enchant Bracer - Superior Strength': '+9 Strength',
        'Enchant Bracer - Superior Stamina': '+9 Stamina',
        'Enchant Bracer - Superior Agility': 'New: +9 Agility',
        'Enchant Bracer - Greater Spellpower': 'New: +16 spell power · casters',
        'Enchant Bracer - Superior Intellect': 'New: +9 Intellect',
        'Enchant Bracer - Healing Power': '+24 healing, +8 spell damage',
        'Enchant Gloves - Superior Strength': 'New: +15 Strength',
        'Enchant Gloves - Greater Agility': '+10 Agility',
        'Enchant Gloves - Arcane Power': 'New: +20 arcane damage',
        'Enchant Gloves - Holy Power': 'New: +20 holy damage — check the tooltip before buying for healing',
        'Enchant Gloves - Natural Power': 'New: +20 nature damage · Elemental, Balance',
        'Enchant Gloves - Threat': '+2% threat · tanks',
        'Enchant Cloak - Agility': 'New: +5 Agility',
        'Enchant Cloak - Superior Defense': '+70 armor',
        'Enchant Cloak - Subtlety': '2% less threat',
        'Enchant Boots - Minor Speed': 'A little extra run speed',
        'Enchant Boots - Greater Agility': '+7 Agility',
        'Enchant Boots - Greater Stamina': '+7 Stamina',
        'Enchant Boots - Spirit': '+5 Spirit',
        'Enchant Shield - Excellent Stamina': 'New: +12 Stamina',
        'Enchant Shield - Greater Stamina': '+9 Stamina',
        'Enchant Necklace - Strength': 'New: +5 Strength · necklace enchants are new in Forever',
        'Enchant Necklace - Agility': 'New: +5 Agility',
        'Enchant Necklace - Spell Power': 'New: +6 spell power',
        'Enchant Necklace - Healing Power': 'New: +11 healing, +4 spell damage',
        'Wizard Oil': '+24 spell damage and healing · 30 min · 5 charges (Brilliant needs Zul\'Gurub rep)',
        'Lesser Mana Oil': '10 mana every 5 sec, +20 healing · 30 min · 5 charges (Brilliant needs Zul\'Gurub rep)',
      },
    },
    Blacksmithing: {
      emoji: '⚒️',
      crafter: 'blacksmith',
      blurb: 'Weapons, plate and mail, and the stones everyone forgets to buy before raid.',
      menu: { Stones: ['Dense Sharpening Stone', 'Dense Weightstone', 'Elemental Sharpening Stone'] },
      info: {
        'Dense Sharpening Stone': '+8 damage on a bladed weapon · 30 min',
        'Dense Weightstone': '+8 damage on a blunt weapon · 30 min',
        'Elemental Sharpening Stone': '+2% crit on a melee weapon · 30 min',
      },
    },
    Engineering: {
      emoji: '⚙️',
      crafter: 'engineer',
      blurb: 'Bombs, ammo and gadgets.',
      menu: { 'Bombs & gadgets': ['Thorium Grenade', 'Dense Dynamite', 'Goblin Sapper Charge', 'Goblin Jumper Cables XL', 'Thorium Shells'] },
      info: {
        'Thorium Grenade': '300–500 fire damage and a 3 sec stun in a small area',
        'Dense Dynamite': '340–460 fire damage in a small area',
        'Goblin Sapper Charge': '450–750 fire damage all around you, and 375–625 to you',
        'Goblin Jumper Cables XL': 'A chance to bring a dead player back to life',
        'Thorium Shells': 'Gun ammo for hunters',
      },
    },
    Leatherworking: {
      emoji: '🐾',
      crafter: 'leatherworker',
      blurb: 'Leather and mail gear, armor kits and quivers.',
      menu: { Leather: ['Rugged Armor Kit', 'Devilsaur Gauntlets', 'Devilsaur Leggings'] },
      info: {
        'Rugged Armor Kit': '+5 Stamina and +40 armor on a chest, legs, hands or feet piece',
        'Devilsaur Gauntlets': '+28 attack power, +1% crit · hunters and rogues · bring the Devilsaur Leather',
        'Devilsaur Leggings': '+46 attack power, +1% crit · hunters and rogues · bring the Devilsaur Leather',
      },
    },
    Tailoring: {
      emoji: '🧵',
      crafter: 'tailor',
      blurb: 'Bags, cloth gear and Mooncloth.',
      menu: { Tailoring: ['Runecloth Bag', 'Bottomless Bag', 'Mooncloth', 'Bolt of Runecloth'] },
      info: {
        'Runecloth Bag': '14-slot bag',
        'Bottomless Bag': '18-slot bag',
        'Mooncloth': 'Crafting material · 3-day cooldown per tailor, so order early',
        'Bolt of Runecloth': 'Crafting material made from Runecloth',
      },
    },
    Cooking: {
      emoji: '🍖',
      crafter: 'cook',
      blurb: 'Raid food and buff food.',
      menu: { Food: ['Grilled Squid', 'Nightfin Soup', 'Runn Tum Tuber Surprise', 'Smoked Desert Dumplings', 'Dirge\'s Kickin\' Chimaerok Chops',
        'Monster Omelet', 'Tender Wolf Steak', 'Sage\'s Tea', 'Poached Sunscale Salmon', 'Baked Salmon', 'Lobster Stew', 'Swiftstrike Steak', 'Savory Turtle Stew', 'Dragonbreath Chili'] },
      info: {
        'Grilled Squid': '+1% crit (Well Fed)',
        'Nightfin Soup': '+22 spell damage (Well Fed) · caster food in Forever',
        'Sage\'s Tea': '+44 healing (Well Fed) · healer food',
        'Runn Tum Tuber Surprise': '+15 Intellect (Well Fed)',
        'Smoked Desert Dumplings': '+20 Strength (Well Fed)',
        'Dirge\'s Kickin\' Chimaerok Chops': '+25 Stamina (Well Fed)',
        'Monster Omelet': '+15 Stamina (Well Fed)',
        'Tender Wolf Steak': '+15 Agility (Well Fed)',
        'Poached Sunscale Salmon': '+40 attack power (Well Fed) · budget melee food, vendor recipe',
        'Baked Salmon': '+28 spell power (Well Fed) · caster food, vendor recipe',
        'Lobster Stew': '+28 spell damage (Well Fed) · caster food',
        'Swiftstrike Steak': '+20 Agility (Well Fed) · rogue, hunter and cat food',
        'Savory Turtle Stew': '+20 Stamina (Well Fed) · tank food',
        'Dragonbreath Chili': 'Fire breath on melee hits · 10 min · stacks with Well Fed food · no spell power scaling',
      },
    },
    Fishing: {
      emoji: '🎣',
      crafter: 'angler',
      blurb: 'High-end fish for cooks and alchemists. Say how many and what it\'s for.',
      menu: { Fish: ['Stonescale Eel', 'Raw Nightfin Snapper', 'Large Raw Mightfish', 'Raw Greater Sagefish', 'Oily Blackmouth', 'Firefin Snapper',
        'Raw Spotted Yellowtail', 'Darkclaw Lobster', 'Raw Whitescale Salmon'] },
      info: {
        'Stonescale Eel': 'Makes Stonescale Oil — alchemy (Greater Defense, Stoneshield, Titans)',
        'Raw Nightfin Snapper': 'Cooks into Nightfin Soup — caster food · bites 6pm–midnight server time',
        'Large Raw Mightfish': 'Cooks into Mightfish Steak (+attack power food)',
        'Raw Greater Sagefish': 'Cooks into Sagefish Delight (health and mana regen)',
        'Oily Blackmouth': 'Makes Blackmouth Oil — alchemy (Free Action Potion)',
        'Firefin Snapper': 'Makes Fire Oil — alchemy (Holy Power and Fire Power elixirs)',
        'Raw Spotted Yellowtail': 'Cooks into Spotted Yellowtail — everyday level-60 food',
        'Darkclaw Lobster': 'Cooks into Lobster Stew',
        'Raw Whitescale Salmon': 'Cooks into Baked Salmon — caster food (+28 spell power)',
      },
    },
  },

  // Extras that bigger guilds use. Switched off here (hidden from the slash-command menu) because <peon> is a small group of
  // friends. Attendance is still recorded quietly either way — /lockouts needs it. Flip to true and restart to bring one back.
  features: { dkp: false, attendance: false },

  // Discord role given to everyone with a character (created by /setup roles).
  raiderRoleName: 'Raider',
  // Given automatically to anyone with a level-60 character on the roster; new raid posts ping it.
  level60RoleName: 'Level 60',

  // How many days of history count toward the attendance percentage.
  attendanceWindowDays: 90,

  // Ways loot can be handed out, for /loot add.
  lootTypes: { ms: 'Main spec', os: 'Off spec', sr: 'Soft reserve', dkp: 'DKP', free: 'Free roll', de: 'Disenchant' },
};
