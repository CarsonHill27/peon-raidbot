// Everything you'd want to tweak lives here. Plain values, no code knowledge needed.
module.exports = {
  // Shown in the footer of raid posts.
  guild: { name: '<peon>', faction: 'Alliance', realmType: 'RP-PvP', game: 'WoW: Forever' },

  // Times typed into /raid create, /lfg, /away and /schedule are read in this timezone.
  timezone: process.env.TIMEZONE || 'America/New_York',

  // Default reminder pings, in minutes before start. Change per server with /setup reminders.
  reminderMinutes: [60, 15],

  // Raids are marked finished this many minutes after start unless a duration is given on the post.
  defaultDurationMinutes: 180,

  // Weekly raid reset, in the timezone above. weekday: 1 = Monday … 7 = Sunday.
  // Used only to warn people who sign the same character into the same raid twice in one lockout.
  // Blizzard hasn't published the exact Forever reset time yet — adjust if this guess is off.
  reset: { weekday: 2, hour: 10 },

  // Raid presets. comp = slot caps per role; extra signups go to the bench automatically.
  // attune = an attunement key from the list further down (people without it get flagged).
  raids: {
    barrow: { name: 'Barrow Deeps', size: 10, comp: { tank: 2, healer: 3, dps: 5 }, bosses: 8 },
    hyjal: { name: 'Hyjal Summit', size: 20, comp: { tank: 3, healer: 5, dps: 12 }, bosses: 13 },
    onyxia: { name: "Onyxia's Lair", size: 40, comp: { tank: 4, healer: 10, dps: 26 }, bosses: 1, attune: 'onyxia' },
  },

  // Sizes offered for "Custom event" in /raid create (world bosses, PvP nights, RP events…).
  customComps: {
    5: { tank: 1, healer: 1, dps: 3 },
    10: { tank: 2, healer: 3, dps: 5 },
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
    Hunter: { emoji: '🎯', specs: { 'Beast Mastery': ['ranged'], Marksmanship: ['ranged'], Survival: ['melee', 'ranged'] } },
    Mage: { emoji: '🔮', specs: { Arcane: ['ranged'], Fire: ['ranged'], Frost: ['ranged'] } },
    Paladin: { emoji: '🔨', specs: { Holy: ['healer'], Protection: ['tank'], Retribution: ['melee'] } },
    Priest: { emoji: '✨', specs: { Discipline: ['healer'], Holy: ['healer'], Shadow: ['ranged'] } },
    Rogue: { emoji: '🗡️', specs: { Assassination: ['melee'], Combat: ['melee'], Subtlety: ['melee'] } },
    Shaman: { emoji: '⚡', specs: { Elemental: ['ranged'], Enhancement: ['melee', 'tank'], Restoration: ['healer'] } },
    Warlock: { emoji: '💀', specs: { Affliction: ['ranged'], Demonology: ['ranged'], Destruction: ['ranged'] } },
    Warrior: { emoji: '🪓', specs: { Arms: ['melee'], Fury: ['melee'], Protection: ['tank'] } },
  },

  // Professions people can have on a character. primary = counts toward the usual two-profession limit.
  // These are the Classic professions; add or rename lines here if Forever changes them.
  professions: {
    Alchemy: { primary: true }, Blacksmithing: { primary: true }, Enchanting: { primary: true }, Engineering: { primary: true },
    Herbalism: { primary: true }, Leatherworking: { primary: true }, Mining: { primary: true }, Skinning: { primary: true },
    Tailoring: { primary: true }, Cooking: { primary: false }, 'First Aid': { primary: false }, Fishing: { primary: false },
  },

  // Commission desks in the commissions channel. Only Alchemy for now — add another profession here the same way later.
  // The menu is the Classic recipe list; add, remove or rename lines if Forever changes them (people can also pick
  // "Something else" and type anything). cooldown = a once-every-few-days craft the board keeps a timer for.
  commissions: {
    Alchemy: {
      emoji: '⚗️',
      blurb: 'Flasks, elixirs, potions and transmutes from the guild\'s alchemists.',
      cooldown: { name: 'Transmute', hours: 48 },
      menu: {
        Flasks: ['Flask of the Titans', 'Flask of Supreme Power', 'Flask of Distilled Wisdom', 'Flask of Chromatic Resistance', 'Flask of Petrification'],
        Elixirs: ['Elixir of the Mongoose', 'Elixir of Giants', 'Elixir of Greater Agility', 'Elixir of Brute Force', 'Greater Arcane Elixir',
          'Elixir of Shadow Power', 'Elixir of Greater Firepower', 'Elixir of Frost Power', 'Elixir of Fortitude', 'Elixir of Superior Defense',
          'Mageblood Potion', 'Elixir of Greater Intellect'],
        Potions: ['Major Healing Potion', 'Major Mana Potion', 'Superior Healing Potion', 'Superior Mana Potion',
          'Greater Healing Potion', 'Greater Mana Potion', 'Major Rejuvenation Potion',
          'Greater Fire Protection Potion', 'Greater Nature Protection Potion', 'Greater Shadow Protection Potion', 'Greater Frost Protection Potion',
          'Greater Arcane Protection Potion', 'Free Action Potion', 'Limited Invulnerability Potion', 'Restorative Potion', 'Swiftness Potion',
          'Mighty Rage Potion', 'Greater Stoneshield Potion'],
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
        'Elixir of the Mongoose': '+25 Agility and +2% crit · 30 min',
        'Elixir of Giants': '+25 Strength · 1 hr',
        'Elixir of Greater Agility': '+25 Agility · 1 hr',
        'Elixir of Brute Force': '+18 Strength and Stamina · 1 hr',
        'Greater Arcane Elixir': '+35 spell damage · 1 hr',
        'Elixir of Shadow Power': '+40 shadow spell damage · 30 min',
        'Elixir of Greater Firepower': '+40 fire spell damage · 30 min',
        'Elixir of Frost Power': '+15 frost spell damage · 30 min',
        'Elixir of Fortitude': '+120 max health · 1 hr',
        'Elixir of Superior Defense': '+450 armor · 1 hr',
        'Mageblood Potion': '12 mana every 5 sec · 1 hr',
        'Elixir of Greater Intellect': '+25 Intellect · 1 hr',
        'Major Healing Potion': 'Restores 1050–1750 health',
        'Major Mana Potion': 'Restores 1350–2250 mana',
        'Superior Healing Potion': 'Restores 700–900 health',
        'Superior Mana Potion': 'Restores 900–1500 mana',
        'Greater Healing Potion': 'Restores 455–585 health',
        'Greater Mana Potion': 'Restores 700–900 mana',
        'Major Rejuvenation Potion': 'Restores 1440–1760 health and mana',
        'Greater Fire Protection Potion': 'Absorbs 1950–3250 fire damage · 1 hr',
        'Greater Nature Protection Potion': 'Absorbs 1950–3250 nature damage · 1 hr',
        'Greater Shadow Protection Potion': 'Absorbs 1950–3250 shadow damage · 1 hr',
        'Greater Frost Protection Potion': 'Absorbs 1950–3250 frost damage · 1 hr',
        'Greater Arcane Protection Potion': 'Absorbs 1950–3250 arcane damage · 1 hr',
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
  },

  // Extras that bigger guilds use. Switched off here (hidden from the slash-command menu) because <peon> is a small group of
  // friends. Attendance is still recorded quietly either way — /lockouts needs it. Flip to true and restart to bring one back.
  features: { dkp: false, attendance: false },

  // Discord role given to everyone with a character (created by /setup roles).
  raiderRoleName: 'Raider',

  // How many days of history count toward the attendance percentage.
  attendanceWindowDays: 90,

  // Ways loot can be handed out, for /loot add.
  lootTypes: { ms: 'Main spec', os: 'Off spec', sr: 'Soft reserve', dkp: 'DKP', free: 'Free roll', de: 'Disenchant' },
};
