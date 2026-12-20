// Routes every Discord interaction (slash command, button, menu, pop-up form) to the right handler.
const config = require('../config');
const { chars, raids, polls } = require('../db');
const { fmt } = require('../time');
const { EPHEMERAL, zoneFor } = require('../services');

// Common zones first, then every zone the machine knows.
const ZONES = [...new Set(['America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix', 'America/Los_Angeles', 'America/Anchorage',
  'Pacific/Honolulu', 'America/Toronto', 'America/Vancouver', 'America/Sao_Paulo', 'Europe/London', 'Europe/Paris', 'Europe/Berlin',
  'Europe/Stockholm', 'Europe/Helsinki', 'Europe/Moscow', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Singapore', 'Asia/Tokyo', 'Asia/Seoul',
  'Australia/Perth', 'Australia/Sydney', 'Pacific/Auckland', ...Intl.supportedValuesOf('timeZone')])];
const { charCommand, rosterCommand, meCommand } = require('./char');
const { raidCommand, lfgCommand } = require('./raid');
const { setupCommand } = require('./setup');
const extras = require('./extras');
const signup = require('./signup');

const COMMANDS = {
  char: charCommand, roster: rosterCommand, me: meCommand, raid: raidCommand, lfg: lfgCommand, setup: setupCommand,
  sr: extras.srCommand, loot: extras.lootCommand, dkp: extras.dkpCommand, attendance: extras.attendanceCommand,
  away: extras.awayCommand, schedule: extras.scheduleCommand, help: extras.helpCommand, quests: extras.questsCommand,
  professions: extras.professionsCommand,
  event: (i) => require('./fun').eventCommand(i),
  craft: (i) => require('./fun').craftCommand(i),
  lockouts: (i) => require('./fun').lockoutsCommand(i),
  raidguide: (i) => require('./raidprep').raidGuideCommand(i),
  consumes: (i) => require('./raidprep').consumesCommand(i),
};
const BUTTONS = { sh: (i) => require('./raidprep').button(i), rg: (i) => require('./raidprep').button(i), cs: (i) => require('./raidprep').button(i), when: (i) => require('./raid').whenButton(i), su: signup.signupButton, leave: signup.leaveButton, swap: signup.swapButton, note: signup.noteButton, sr: signup.reserveButton, q: extras.questsButton, fin: signup.finishButton, gp: (i) => signup.guestButton(i), gpy: (i) => signup.guestButton(i), pp: (i) => require('./professions').button(i), cr: (i) => require('./fun').craftButton(i), co: (i) => require('./commissions').button(i), wl: (i) => require('./wishlist').button(i), rs: (i) => require('./rosterboard').button(i) };
const SELECTS = { cs: (i) => require('./raidprep').select(i), pick: signup.pickSelect, qc: signup.quickClass, qs: signup.quickSpec, poll: extras.pollSelect, pp: (i) => require('./professions').select(i), co: (i) => require('./commissions').select(i), wl: (i) => require('./wishlist').select(i), rs: (i) => require('./rosterboard').select(i) };
const MODALS = { whenm: (i) => require('./raid').whenModal(i), qn: signup.quickName, notem: signup.noteModal, srm: signup.reserveModal, co: (i) => require('./commissions').modal(i), wl: (i) => require('./wishlist').modal(i), rs: (i) => require('./rosterboard').modal(i) };

async function autocomplete(i) {
  const focused = i.options.getFocused(true);
  const q = String(focused.value).toLowerCase();
  const charLabel = (c) => ({ name: `${c.name} (${c.spec} ${c.class})`, value: c.name });
  let options = [];

  if (focused.name === 'spec') {
    const cls = i.options.getString('class');
    const specs = config.classes[cls] ? Object.keys(config.classes[cls].specs)
      : [...new Set(Object.values(config.classes).flatMap((c) => Object.keys(c.specs)))];
    options = specs.map((s) => ({ name: s, value: s }));
  } else if (focused.name === 'name') {
    options = chars.list(i.guildId, i.user.id).map(charLabel);
  } else if (focused.name === 'character') {
    options = chars.list(i.guildId, i.options.get('user')?.value || i.user.id).map(charLabel);
  } else if (focused.name === 'dungeon') {
    options = config.dungeons.map((d) => ({ name: d, value: d }));
  } else if (focused.name === 'instance') {
    const { instances } = require('../quests');
    options = Object.entries(instances).map(([key, inst]) => ({ name: `${inst.name}${inst.type === 'raid' ? ' (raid)' : ''}`, value: key }));
  } else if (focused.name === 'zone') {
    const words = q.replace(/[\s/]+/g, '_');
    return i.respond(ZONES.filter((z) => z.toLowerCase().includes(words)).slice(0, 25).map((z) => ({ name: z.replace(/_/g, ' '), value: z })));
  } else if (focused.name === 'poll') {
    options = polls.open(i.guildId).map((p) => ({ name: `#${p.id} ${p.title}`.slice(0, 100), value: p.id }));
  } else if (focused.name === 'raid') {
    // Loot, DKP, attendance, reserves and exports also need finished raids; everything else only upcoming ones.
    let sub = null;
    try { sub = i.options.getSubcommand(false); } catch { /* command has no subcommands */ }
    const past = ['loot', 'dkp', 'attendance', 'sr'].includes(i.commandName) || sub === 'export' || sub === 'groups';
    const list = past ? raids.recent(i.guildId) : raids.upcoming(i.guildId);
    const flag = { done: ' ✅', locked: ' 🔒', open: '' };
    options = list.map((r) => ({ name: `#${r.id} ${r.title} — ${r.flexible && r.status !== 'done' ? (r.flex_day ? `${require('../time').dayName(r.flex_day)}, time TBD` : 'whenever') : fmt(r.start_ts, zoneFor(i))}${flag[r.status] ?? ''}`.slice(0, 100), value: r.id }));
  }
  return i.respond(options.filter((o) => o.name.toLowerCase().includes(q)).slice(0, 25));
}

async function handle(i) {
  if (!i.inGuild()) return i.isRepliable() ? i.reply({ content: 'Use me in a server.', ...EPHEMERAL }) : undefined;
  if (i.isAutocomplete()) return autocomplete(i);
  if (i.isChatInputCommand()) return COMMANDS[i.commandName]?.(i);
  const prefix = i.customId?.split(':')[0];
  if (i.isButton()) return BUTTONS[prefix]?.(i);
  if (i.isStringSelectMenu()) return SELECTS[prefix]?.(i);
  if (i.isModalSubmit()) return MODALS[prefix]?.(i);
}

module.exports = { handle };
