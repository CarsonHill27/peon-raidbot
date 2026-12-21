// Slash command definitions (sent to Discord by deploy-commands.js).
const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const config = require('./config');

const choices = (obj, label = (k, v) => v.name || v) => Object.entries(obj).map(([k, v]) => ({ name: label(k, v), value: k }));
const classChoices = Object.keys(config.classes).map((c) => ({ name: c, value: c }));
const roleChoices = choices(config.roles, (k, v) => v.name);
const professionChoices = Object.keys(config.professions).map((p) => ({ name: p, value: p }));
const raidChoices = [...choices(config.raids, (k, r) => `${r.name} (${r.size})`), { name: 'Custom event', value: 'custom' }];
const repeatChoices = [{ name: 'No repeat', value: 0 }, { name: 'Weekly', value: 7 }, { name: 'Every two weeks', value: 14 }];
const textChannels = [ChannelType.GuildText, ChannelType.GuildAnnouncement];
const voiceChannels = [ChannelType.GuildVoice, ChannelType.GuildStageVoice];

const raidOpt = (o) => o.setName('raid').setDescription('Which raid post').setRequired(true).setAutocomplete(true);
const raidOptional = (o) => o.setName('raid').setDescription('Which raid post').setAutocomplete(true);
const userOpt = (desc = 'Player', required = true) => (o) => o.setName('user').setDescription(desc).setRequired(required);
const myChar = (o) => o.setName('name').setDescription('Your character').setRequired(true).setAutocomplete(true);

const char = new SlashCommandBuilder().setName('char').setDescription('Manage your characters')
  .addSubcommand((s) => s.setName('add').setDescription('Add or update a character')
    .addStringOption((o) => o.setName('name').setDescription('Character name').setRequired(true).setMaxLength(24))
    .addStringOption((o) => o.setName('class').setDescription('Class').setRequired(true).addChoices(...classChoices))
    .addStringOption((o) => o.setName('spec').setDescription('Spec').setRequired(true).setAutocomplete(true))
    .addStringOption((o) => o.setName('role').setDescription('Role (only needed for specs that can do two, like Feral)').addChoices(...roleChoices))
    .addBooleanOption((o) => o.setName('main').setDescription('Make this your main')))
  .addSubcommand((s) => s.setName('list').setDescription('Show characters').addUserOption(userOpt('Someone else', false)))
  .addSubcommand((s) => s.setName('main').setDescription('Set your main').addStringOption(myChar))
  .addSubcommand((s) => s.setName('remove').setDescription('Delete a character').addStringOption(myChar))
  .addSubcommand((s) => s.setName('attune').setDescription('Mark a character attuned (or not) for a raid').addStringOption(myChar)
    .addStringOption((o) => o.setName('attunement').setDescription('Which attunement').setRequired(true)
      .addChoices(...choices(config.attunements, (k, a) => `${a.name} — ${a.item}`)))
    .addBooleanOption((o) => o.setName('done').setDescription('Attuned? (default yes)')))
  .addSubcommand((s) => s.setName('professions').setDescription('Set a character\'s professions').addStringOption(myChar)
    .addStringOption((o) => o.setName('first').setDescription('Profession').setRequired(true).addChoices(...professionChoices))
    .addStringOption((o) => o.setName('second').setDescription('Second profession').addChoices(...professionChoices))
    .addStringOption((o) => o.setName('third').setDescription('Another (cooking, fishing…)').addChoices(...professionChoices))
    .addBooleanOption((o) => o.setName('clear').setDescription('Remove all professions from this character')));

const raid = new SlashCommandBuilder().setName('raid').setDescription('Raid signups and rosters')
  .addSubcommand((s) => s.setName('create').setDescription('Post a raid signup')
    .addStringOption((o) => o.setName('raid').setDescription('Raid').setRequired(true).addChoices(...raidChoices))
    .addStringOption((o) => o.setName('when').setDescription('e.g. "thursday 8pm", "12/9 7:30pm", or "whenever" to just gauge interest').setRequired(true))
    .addStringOption((o) => o.setName('title').setDescription('Custom title').setMaxLength(80))
    .addStringOption((o) => o.setName('notes').setDescription('Notes (requirements, consumables, loot rules…)').setMaxLength(500))
    .addIntegerOption((o) => o.setName('repeat').setDescription('Re-post automatically after it ends').addChoices(...repeatChoices))
    .addRoleOption((o) => o.setName('mention').setDescription('Role to ping when the signup goes up (raids ping Level 60 by default)'))
    .addIntegerOption((o) => o.setName('deadline').setDescription('Close signups this many hours before start').setMinValue(0).setMaxValue(168))
    .addIntegerOption((o) => o.setName('soft_reserves').setDescription('Soft reserves per player (0 = off)').setMinValue(0).setMaxValue(5))
    .addBooleanOption((o) => o.setName('thread').setDescription('Open a discussion thread under the post'))
    .addIntegerOption((o) => o.setName('size').setDescription('Raid size (custom events only)')
      .addChoices(...Object.keys(config.customComps).map((n) => ({ name: `${n} players`, value: Number(n) }))))
    .addNumberOption((o) => o.setName('hours').setDescription('How long it runs (default 3)').setMinValue(0.5).setMaxValue(12))
    .addChannelOption((o) => o.setName('voice').setDescription('Admins only: pick the voice channel by hand (default: automatic)').addChannelTypes(...voiceChannels))
    .addChannelOption((o) => o.setName('channel').setDescription('Admins only: post in this channel instead of the usual one').addChannelTypes(...textChannels)))
  .addSubcommand((s) => s.setName('edit').setDescription('Change a raid post').addIntegerOption(raidOpt)
    .addStringOption((o) => o.setName('title').setDescription('New title').setMaxLength(80))
    .addStringOption((o) => o.setName('notes').setDescription('New notes').setMaxLength(500))
    .addIntegerOption((o) => o.setName('tanks').setDescription('Tank slots').setMinValue(0).setMaxValue(40))
    .addIntegerOption((o) => o.setName('healers').setDescription('Healer slots').setMinValue(0).setMaxValue(40))
    .addIntegerOption((o) => o.setName('dps').setDescription('DPS slots').setMinValue(0).setMaxValue(40))
    .addIntegerOption((o) => o.setName('deadline').setDescription('Close signups this many hours before start (0 = never)').setMinValue(0).setMaxValue(168))
    .addIntegerOption((o) => o.setName('soft_reserves').setDescription('Soft reserves per player (0 = off)').setMinValue(0).setMaxValue(5))
    .addIntegerOption((o) => o.setName('repeat').setDescription('Re-post automatically after it ends').addChoices(...repeatChoices))
    .addUserOption((o) => o.setName('leader').setDescription('Hand the raid to someone else'))
    .addChannelOption((o) => o.setName('voice').setDescription('Admins only: move it to this voice channel').addChannelTypes(...voiceChannels)))
  .addSubcommand((s) => s.setName('list').setDescription('Upcoming raids'))
  .addSubcommand((s) => s.setName('missing').setDescription('Who hasn\'t answered a signup yet').addIntegerOption(raidOpt))
  .addSubcommand((s) => s.setName('groups').setDescription('Show the 5-man party layout').addIntegerOption(raidOpt))
  .addSubcommand((s) => s.setName('group').setDescription('Pin a player to a party').addIntegerOption(raidOpt)
    .addUserOption(userOpt())
    .addIntegerOption((o) => o.setName('number').setDescription('Party number (0 = back to automatic)').setRequired(true).setMinValue(0).setMaxValue(8)))
  .addSubcommand((s) => s.setName('lock').setDescription('Lock the roster').addIntegerOption(raidOpt))
  .addSubcommand((s) => s.setName('unlock').setDescription('Reopen signups').addIntegerOption(raidOpt))
  .addSubcommand((s) => s.setName('cancel').setDescription('Cancel a raid').addIntegerOption(raidOpt))
  .addSubcommand((s) => s.setName('finish').setDescription('Close a raid now and record attendance').addIntegerOption(raidOpt))
  .addSubcommand((s) => s.setName('reschedule').setDescription('Change the time').addIntegerOption(raidOpt)
    .addStringOption((o) => o.setName('when').setDescription('New time, e.g. "friday 8pm", or "whenever" for no set time').setRequired(true)))
  .addSubcommand((s) => s.setName('ping').setDescription('Ping people about a raid').addIntegerOption(raidOpt)
    .addStringOption((o) => o.setName('who').setDescription('Who to ping (default: the roster)').addChoices(
      { name: 'Roster', value: 'roster' }, { name: 'Everyone signed (incl. bench & tentative)', value: 'signed' },
      { name: 'Raiders who haven\'t answered', value: 'missing' }))
    .addStringOption((o) => o.setName('message').setDescription('What to say').setMaxLength(300)))
  .addSubcommand((s) => s.setName('add').setDescription('Put someone on the roster (ignores caps)').addIntegerOption(raidOpt)
    .addUserOption(userOpt())
    .addStringOption((o) => o.setName('character').setDescription('Their character (defaults to main)').setAutocomplete(true))
    .addStringOption((o) => o.setName('as').setDescription('Status').addChoices(
      { name: 'Roster', value: 'confirmed' }, { name: 'Late', value: 'late' }, { name: 'Bench', value: 'bench' },
      { name: 'Tentative', value: 'tentative' }, { name: 'Absent', value: 'absent' })))
  .addSubcommand((s) => s.setName('remove').setDescription('Take someone off').addIntegerOption(raidOpt).addUserOption(userOpt()))
  .addSubcommand((s) => s.setName('export').setDescription('Spreadsheet file + in-game invite lines').addIntegerOption(raidOpt));

const sr = new SlashCommandBuilder().setName('sr').setDescription('Soft reserves')
  .addSubcommand((s) => s.setName('list').setDescription('Show who reserved what').addIntegerOption(raidOpt))
  .addSubcommand((s) => s.setName('clear').setDescription('Wipe reserves (officers)').addIntegerOption(raidOpt)
    .addUserOption(userOpt('Only this player', false)));

const loot = new SlashCommandBuilder().setName('loot').setDescription('Loot log')
  .addSubcommand((s) => s.setName('add').setDescription('Record a drop (officers)')
    .addStringOption((o) => o.setName('item').setDescription('Item name').setRequired(true).setMaxLength(80))
    .addUserOption(userOpt('Who got it'))
    .addIntegerOption(raidOptional)
    .addStringOption((o) => o.setName('type').setDescription('How it was won').addChoices(...choices(config.lootTypes)))
    .addIntegerOption((o) => o.setName('cost').setDescription('DKP spent (taken off their balance)').setMinValue(0).setMaxValue(100000)))
  .addSubcommand((s) => s.setName('history').setDescription('Recent loot')
    .addUserOption(userOpt('Only this player', false)).addIntegerOption(raidOptional)
    .addStringOption((o) => o.setName('item').setDescription('Search by item name').setMaxLength(80)))
  .addSubcommand((s) => s.setName('remove').setDescription('Delete a loot entry (officers)')
    .addIntegerOption((o) => o.setName('id').setDescription('Entry number from /loot history').setRequired(true)));

const dkp = new SlashCommandBuilder().setName('dkp').setDescription('DKP points')
  .addSubcommand((s) => s.setName('show').setDescription('Balance and recent changes').addUserOption(userOpt('Someone else', false)))
  .addSubcommand((s) => s.setName('standings').setDescription('Everyone\'s balance'))
  .addSubcommand((s) => s.setName('award').setDescription('Give or take points (officers)')
    .addIntegerOption((o) => o.setName('amount').setDescription('Points (negative to deduct)').setRequired(true).setMinValue(-100000).setMaxValue(100000))
    .addStringOption((o) => o.setName('reason').setDescription('Why').setRequired(true).setMaxLength(100))
    .addUserOption(userOpt('One player', false))
    .addIntegerOption((o) => o.setName('raid').setDescription('…or everyone who attended this raid').setAutocomplete(true)));

const attendance = new SlashCommandBuilder().setName('attendance').setDescription('Raid attendance')
  .addSubcommand((s) => s.setName('show').setDescription('Attendance record').addUserOption(userOpt('Someone else', false)))
  .addSubcommand((s) => s.setName('standings').setDescription('Attendance for the whole roster'))
  .addSubcommand((s) => s.setName('mark').setDescription('Fix someone\'s attendance for a finished raid (officers)').addIntegerOption(raidOpt)
    .addUserOption(userOpt())
    .addStringOption((o) => o.setName('status').setDescription('What happened').setRequired(true).addChoices(
      { name: 'Present', value: 'present' }, { name: 'Late', value: 'late' }, { name: 'Bench', value: 'bench' },
      { name: 'No-show', value: 'noshow' }, { name: 'Absent (told us)', value: 'absent' }, { name: 'Excused (doesn\'t count)', value: 'excused' })));

const awayCmd = new SlashCommandBuilder().setName('away').setDescription('Tell the guild when you can\'t raid')
  .addSubcommand((s) => s.setName('set').setDescription('Mark yourself away. You\'re auto-marked Absent on raids in that window')
    .addStringOption((o) => o.setName('from').setDescription('First day away, e.g. "today" or "12/20"').setRequired(true))
    .addStringOption((o) => o.setName('to').setDescription('Last day away, e.g. "12/27"').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Optional').setMaxLength(100)))
  .addSubcommand((s) => s.setName('list').setDescription('Who\'s away'))
  .addSubcommand((s) => s.setName('clear').setDescription('Remove your away dates'));

const schedule = new SlashCommandBuilder().setName('schedule').setDescription('Find a time that works')
  .addSubcommand((s) => s.setName('poll').setDescription('Ask which times people can make (officers)')
    .addStringOption((o) => o.setName('title').setDescription('e.g. "Second Hyjal night?"').setRequired(true).setMaxLength(100))
    .addStringOption((o) => o.setName('options').setDescription('Times separated by commas: "tue 8pm, wed 8pm, thu 9pm"').setRequired(true))
    .addRoleOption((o) => o.setName('mention').setDescription('Role to ping')))
  .addSubcommand((s) => s.setName('close').setDescription('Close a poll and show the result')
    .addIntegerOption((o) => o.setName('poll').setDescription('Which poll').setRequired(true).setAutocomplete(true)));

const lfg = new SlashCommandBuilder().setName('lfg').setDescription('Post a 5-man dungeon group')
  .addStringOption((o) => o.setName('dungeon').setDescription('Dungeon').setRequired(true).setMaxLength(60).setAutocomplete(true))
  .addStringOption((o) => o.setName('when').setDescription('e.g. "now", "9pm", "tomorrow 7pm" — or "whenever" to gauge interest').setRequired(true))
  .addStringOption((o) => o.setName('notes').setDescription('Notes').setMaxLength(300));

const questsCmd = new SlashCommandBuilder().setName('quests').setDescription('Alliance quests and quest chains for a dungeon or raid')
  .addStringOption((o) => o.setName('instance').setDescription('Dungeon or raid (start typing)').setRequired(true).setAutocomplete(true))
  .addBooleanOption((o) => o.setName('share').setDescription('Post it in the channel for everyone (default: only you see it)'));

const professionsCmd = new SlashCommandBuilder().setName('professions').setDescription('Who has which profession, to find a crafter')
  .addStringOption((o) => o.setName('profession').setDescription('Only this profession').addChoices(...professionChoices))
  .addUserOption((o) => o.setName('user').setDescription('Only this person'));

const rosterCmd = new SlashCommandBuilder().setName('roster').setDescription('Guild roster overview: mains by role and class')
  .addStringOption((o) => o.setName('class').setDescription('Only this class').addChoices(...classChoices))
  .addBooleanOption((o) => o.setName('alts').setDescription('Include alts'));

const me = new SlashCommandBuilder().setName('me').setDescription('Your raids and reminder settings')
  .addSubcommand((s) => s.setName('raids').setDescription('What you\'re signed up for'))
  .addSubcommand((s) => s.setName('timezone').setDescription('Set the timezone used when YOU type a raid time')
    .addStringOption((o) => o.setName('zone').setDescription('Start typing your city or region, e.g. "chicago" or "london"').setRequired(true).setAutocomplete(true)))
  .addSubcommand((s) => s.setName('dms').setDescription('Turn the bot\'s DM reminders on or off for you')
    .addBooleanOption((o) => o.setName('on').setDescription('Send me DMs').setRequired(true)));

const setup = new SlashCommandBuilder().setName('setup').setDescription('Server setup (admins only)')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addSubcommand((s) => s.setName('show').setDescription('Current settings'))
  .addSubcommand((s) => s.setName('roles').setDescription('Create class/role Discord roles that follow people\'s mains'))
  .addSubcommand((s) => s.setName('officer').setDescription('Set the officer role (can run raids, loot, DKP)')
    .addRoleOption((o) => o.setName('role').setDescription('Officer role').setRequired(true)))
  .addSubcommand((s) => s.setName('calendar').setDescription('Keep an always-current raid calendar in a channel')
    .addChannelOption((o) => o.setName('channel').setDescription('Calendar channel (leave empty to turn off)').addChannelTypes(...textChannels)))
  .addSubcommand((s) => s.setName('log').setDescription('Log signup changes and officer actions to a channel')
    .addChannelOption((o) => o.setName('channel').setDescription('Log channel (leave empty to turn off)').addChannelTypes(...textChannels)))
  .addSubcommand((s) => s.setName('channels').setDescription('Where signups get posted, and where the bot chats about them')
    .addChannelOption((o) => o.setName('raids').setDescription('Raid signups go here (raid-recruitment)').addChannelTypes(...textChannels))
    .addChannelOption((o) => o.setName('dungeons').setDescription('/lfg dungeon groups go here (dungeon-recruitment)').addChannelTypes(...textChannels))
    .addChannelOption((o) => o.setName('chat').setDescription('LFG chat: heads-ups, reminders and quest sheets go here').addChannelTypes(...textChannels))
    .addBooleanOption((o) => o.setName('reset').setDescription('Go back to posting wherever the command is used')))
  .addSubcommand((s) => s.setName('roster').setDescription('Keep an official, self-updating guild roster in a channel')
    .addChannelOption((o) => o.setName('channel').setDescription('The roster channel').setRequired(true).addChannelTypes(...textChannels)))
  .addSubcommand((s) => s.setName('commissions').setDescription('Crafting orders: the order board, the orders forum and the archive')
    .addChannelOption((o) => o.setName('forum').setDescription('Forum where every order is its own post').addChannelTypes(ChannelType.GuildForum))
    .addChannelOption((o) => o.setName('archive').setDescription('Channel that keeps a record of every delivered order').addChannelTypes(...textChannels))
    .addChannelOption((o) => o.setName('channel').setDescription('Text channel for the order board').addChannelTypes(...textChannels)))
  .addSubcommand((s) => s.setName('professions').setDescription('Read a channel where people post their professions, and keep reading it')
    .addChannelOption((o) => o.setName('channel').setDescription('The professions channel').setRequired(true).addChannelTypes(...textChannels)))
  .addSubcommand((s) => s.setName('voice').setDescription('Voice channels I can hand out to raids and dungeon runs')
    .addChannelOption((o) => o.setName('channel').setDescription('Voice channel to add (or remove)').setRequired(true).addChannelTypes(...voiceChannels))
    .addStringOption((o) => o.setName('use').setDescription('What it\'s for (default: both)').addChoices(
      { name: 'Raids and dungeons', value: 'both' }, { name: 'Raids only', value: 'raids' }, { name: 'Dungeons only', value: 'dungeons' }))
    .addBooleanOption((o) => o.setName('remove').setDescription('Take this channel out of the list')))
  .addSubcommand((s) => s.setName('reminders').setDescription('When to ping the roster before a raid')
    .addStringOption((o) => o.setName('minutes').setDescription('Minutes before start, e.g. "60, 15" (or "off")').setRequired(true))
    .addBooleanOption((o) => o.setName('dms').setDescription('Also DM people on the first reminder')))
  .addSubcommand((s) => s.setName('events').setDescription('Mirror raids and dungeon runs into the server\'s Events tab')
    .addBooleanOption((o) => o.setName('on').setDescription('On or off').setRequired(true)))
  .addSubcommand((s) => s.setName('dkp').setDescription('Automatic DKP for attending a raid')
    .addIntegerOption((o) => o.setName('points').setDescription('Points per raid attended (0 = off)').setRequired(true).setMinValue(0).setMaxValue(10000)));

const eventCmd = new SlashCommandBuilder().setName('event').setDescription('Post a casual event: RP night, world PvP, "anyone doing Strat?"')
  .addStringOption((o) => o.setName('title').setDescription('What is it?').setRequired(true).setMaxLength(80))
  .addStringOption((o) => o.setName('when').setDescription('e.g. "now", "9pm", "friday 8pm" — or "whenever" to gauge interest').setRequired(true))
  .addStringOption((o) => o.setName('notes').setDescription('Details, meeting spot…').setMaxLength(300))
  .addNumberOption((o) => o.setName('hours').setDescription('How long (default 2)').setMinValue(0.5).setMaxValue(12));

const craftCmd = new SlashCommandBuilder().setName('craft').setDescription('Ask the guild\'s crafters to make something')
  .addStringOption((o) => o.setName('item').setDescription('What you need, e.g. "Enchant Chest - Greater Stats"').setRequired(true).setMaxLength(100))
  .addStringOption((o) => o.setName('profession').setDescription('Who makes it').setRequired(true).addChoices(...professionChoices))
  .addStringOption((o) => o.setName('note').setDescription('Mats you have, when you\'re on…').setMaxLength(200));

const lockoutsCmd = new SlashCommandBuilder().setName('lockouts').setDescription('Who is already saved to which raid this week')
  .addUserOption((o) => o.setName('user').setDescription('Just this person'));

const raidGuideCmd = new SlashCommandBuilder().setName('raidguide').setDescription('Everything we know about a raid: entrances, bosses, door, rep, tips')
  .addStringOption((o) => o.setName('raid').setDescription('Which raid').setRequired(true)
    .addChoices(...Object.entries(require('./raidinfo')).map(([k, r]) => ({ name: `${r.name} (${r.size})`, value: k }))))
  .addBooleanOption((o) => o.setName('share').setDescription('Post it in the channel for everyone (default: just you)'));

const consumesCmd = new SlashCommandBuilder().setName('consumes').setDescription('Raid consumables for your class and spec, with Wowhead links')
  .addStringOption((o) => o.setName('build').setDescription('Class and spec (default: your main)')
    .addChoices(...Object.entries(require('./consumes').builds).map(([k, b]) => ({ name: b.label, value: k }))))
  .addBooleanOption((o) => o.setName('share').setDescription('Post it in the channel for everyone (default: just you)'))
  .addBooleanOption((o) => o.setName('budget').setDescription('The cheap list instead, with no flasks (default: the full list)'));

const logsCmd = new SlashCommandBuilder().setName('logs').setDescription('Warcraft Logs reports in #raid-reports')
  .addSubcommand((s) => s.setName('status').setDescription('Is Warcraft Logs hooked up? What has the bot read?'))
  .addSubcommand((s) => s.setName('weekly').setDescription('The weekly report (officers)')
    .addBooleanOption((o) => o.setName('post').setDescription('Post it in #raid-reports now (default: just show me a preview)')))
  .addSubcommand((s) => s.setName('recap').setDescription('Post the recap for the newest log right now, even if it\'s still going (officers)'));

const help = new SlashCommandBuilder().setName('help').setDescription('What this bot can do');

// DKP and attendance can be switched off in config.js (they are, for <peon>) — then they're left out of the menu.
const all = [char, raid, eventCmd, lfg, craftCmd, lockoutsCmd, raidGuideCmd, consumesCmd, logsCmd, questsCmd, professionsCmd, rosterCmd, sr, loot, dkp, attendance, awayCmd, schedule, me, setup, help]
  .filter((c) => (c !== dkp || config.features.dkp) && (c !== attendance || config.features.attendance))
  .map((c) => c.toJSON());
if (!config.features.dkp) {
  const s = all.find((c) => c.name === 'setup');
  s.options = s.options.filter((o) => o.name !== 'dkp');
  for (const c of all.filter((x) => x.name === 'loot')) for (const sub of c.options) sub.options = (sub.options || []).filter((o) => o.name !== 'cost');
}
module.exports = all;
