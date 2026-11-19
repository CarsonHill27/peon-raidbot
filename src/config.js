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
        Potions: ['Major Healing Potion', 'Major Mana Potion', 'Superior Healing Potion', 'Superior Mana Potion', 'Major Rejuvenation Potion',
          'Greater Fire Protection Potion', 'Greater Nature Protection Potion', 'Greater Shadow Protection Potion', 'Greater Frost Protection Potion',
          'Greater Arcane Protection Potion', 'Free Action Potion', 'Limited Invulnerability Potion', 'Restorative Potion', 'Swiftness Potion',
          'Mighty Rage Potion', 'Greater Stoneshield Potion'],
        'Transmutes & other': ['Transmute: Arcanite', 'Transmute: Elemental Fire', 'Transmute: Undeath to Water', 'Transmute: Iron to Gold',
          'Transmute: Mithril to Truesilver', 'Philosopher\'s Stone'],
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
