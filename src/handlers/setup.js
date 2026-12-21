// /setup — server settings for admins
const { PermissionFlagsBits } = require('discord.js');
const config = require('../config');
const { settings, voice } = require('../db');
const { EPHEMERAL, say, updateCalendar, isAdmin } = require('../services');
const view = require('../view');

const reminderList = (s) => (s.reminders === null || s.reminders === undefined ? config.reminderMinutes : s.reminders.split(',').filter(Boolean).map(Number));

async function setupCommand(i) {
  // Checked here as well as in Discord, so it holds even if someone loosens the command's permissions in server settings.
  if (!isAdmin(i)) return say(i, 'Only server admins can change the bot\'s setup.');
  const sub = i.options.getSubcommand();
  const g = i.guildId;

  if (sub === 'show') {
    const s = settings.get(g);
    const mins = reminderList(s);
    return say(i, [
      '**Raid bot settings**',
      `Officer role: ${s.officer_role_id ? `<@&${s.officer_role_id}>` : 'not set (Manage Server / Manage Events only)'}`,
      `Calendar channel: ${s.calendar_channel_id ? `<#${s.calendar_channel_id}>` : 'off'}`,
      `Log channel: ${s.log_channel_id ? `<#${s.log_channel_id}>` : 'off'}`,
      `Raid signups post in: ${s.raid_channel_id ? `<#${s.raid_channel_id}>` : 'wherever /raid create is used'}`,
      `Dungeon groups post in: ${s.dungeon_channel_id ? `<#${s.dungeon_channel_id}>` : 'wherever /lfg is used'}`,
      `LFG chat: ${s.chat_channel_id ? `<#${s.chat_channel_id}>` : 'not set'}`,
      `Crafting orders: ${s.orders_forum_id ? `forum <#${s.orders_forum_id}>` : 'no forum'} · board ${s.commissions_channel_id ? `<#${s.commissions_channel_id}>` : s.orders_forum_id ? 'pinned in the forum' : 'not set'} · archive ${s.archive_channel_id ? `<#${s.archive_channel_id}>` : 'off'}`,
      `Roster: ${s.roster_channel_id ? `<#${s.roster_channel_id}>` : 'not set'}`,
      `Professions channel: ${s.professions_channel_id ? `<#${s.professions_channel_id}> (read automatically)` : 'not set'}`,
      `Voice channels: ${voice.list(g).length ? voice.list(g).map((v) => `<#${v.channel_id}>${v.use === 'both' ? '' : ` (${v.use} only)`}`).join(', ') : 'none set (add some with /setup voice)'}`,
      `Reminders: ${mins.length ? `${mins.join(', ')} minutes before` : 'off'} · DMs ${s.dm_reminders ? 'on' : 'off'}`,
      `Discord Events tab: ${s.discord_events ? 'on' : 'off'}`,
      `Automatic DKP: ${s.dkp_per_raid ? `${s.dkp_per_raid} per raid attended` : 'off'}`,
      `Typed raid times are read as: ${config.timezone} (each person can override with /me timezone). Raid posts always show in the viewer's own local time.`,
    ].join('\n'));
  }

  if (sub === 'officer') {
    const role = i.options.getRole('role');
    settings.set(g, { officer_role_id: role.id });
    return say(i, `${role} can now create and manage raids, loot, DKP and attendance.`);
  }

  if (sub === 'calendar') {
    const channel = i.options.getChannel('channel');
    settings.set(g, { calendar_channel_id: channel?.id ?? null, calendar_message_id: null });
    if (!channel) return say(i, 'Calendar turned off. (You can delete the old calendar message.)');
    await i.deferReply(EPHEMERAL);
    await updateCalendar(i.client, g);
    return i.editReply(settings.get(g).calendar_message_id
      ? `📅 Calendar is live in ${channel} and will keep itself current. Tip: make that channel read-only for members.`
      : `I couldn't post in ${channel}. Check that I can View Channel, Send Messages and Embed Links there, then run this again.`);
  }

  if (sub === 'log') {
    const channel = i.options.getChannel('channel');
    settings.set(g, { log_channel_id: channel?.id ?? null });
    return say(i, channel ? `📜 Signup changes and officer actions will be logged in ${channel}.` : 'Logging turned off.');
  }

  if (sub === 'channels') {
    const picked = { raid_channel_id: i.options.getChannel('raids'), dungeon_channel_id: i.options.getChannel('dungeons'), chat_channel_id: i.options.getChannel('chat') };
    if (i.options.getBoolean('reset')) settings.set(g, { raid_channel_id: null, dungeon_channel_id: null, chat_channel_id: null });
    const changes = Object.fromEntries(Object.entries(picked).filter(([, ch]) => ch).map(([k, ch]) => [k, ch.id]));
    settings.set(g, changes);
    const s = settings.get(g);
    const show = (id) => (id ? `<#${id}>` : 'wherever the command is used');
    return say(i, [
      '**Channel routing**',
      `Raid signups (\`/raid create\`): ${show(s.raid_channel_id)}`,
      `Dungeon groups (\`/lfg\`): ${show(s.dungeon_channel_id)}`,
      `LFG chat (heads-up for each new signup, reminders, bench call-ups, quest sheets): ${s.chat_channel_id ? `<#${s.chat_channel_id}>` : 'same channel as the signup'}`,
      '-# Make sure I can View Channel, Send Messages and Embed Links in each of them. To limit which channels people can *type* commands in: Server Settings → Integrations → RaidBot.',
    ].join('\n'));
  }

  if (sub === 'roster') {
    const channel = i.options.getChannel('channel');
    if (settings.get(g).roster_channel_id !== channel.id) settings.set(g, { roster_msg_id: null });
    settings.set(g, { roster_channel_id: channel.id });
    await require('../rosterboard').update(g);
    return say(i, settings.get(g).roster_msg_id
      ? `📜 The official roster is up in ${channel}. It updates itself whenever anyone adds or changes a character.`
      : `I couldn't post in ${channel} . I need View Channel, Send Messages and Embed Links there.`);
  }

  if (sub === 'commissions') {
    const co = require('../commissions');
    const [channel, forum, archive] = ['channel', 'forum', 'archive'].map((k) => i.options.getChannel(k));
    const before = settings.get(g);
    if (!channel && !forum && !archive) {
      return say(i, [
        '**Crafting orders**',
        `Orders forum: ${before.orders_forum_id ? `<#${before.orders_forum_id}>` : 'not set'}`,
        `Board channel: ${before.commissions_channel_id ? `<#${before.commissions_channel_id}>` : 'not set'}`,
        `Archive: ${before.archive_channel_id ? `<#${before.archive_channel_id}>` : 'not set'}`,
        '-# Pick at least one of forum, archive or channel to change them.',
      ].join('\n'));
    }
    await i.deferReply(EPHEMERAL);
    const me = i.guild?.members?.me;
    const lacks = (ch, ...flags) => {
      const p = me && ch.permissionsFor ? ch.permissionsFor(me) : null;
      return p ? flags.filter((f) => !p.has(PermissionFlagsBits[f])) : [];
    };
    const lines = [];
    if (channel) {
      if (before.commissions_channel_id !== channel.id) settings.set(g, { commissions_panel_id: null, wishlist_msg_id: null });
      settings.set(g, { commissions_channel_id: channel.id });
    }
    if (forum) {
      if (before.orders_forum_id !== forum.id) settings.set(g, { orders_board_id: null, wishlist_post_id: null });
      settings.set(g, { orders_forum_id: forum.id });
      const r = await co.setupForum(forum);
      lines.push(r.tags
        ? `🧵 New orders become posts in ${forum}, tagged by profession and status. People can also just make a post there — title = what they need (like "Major Mana Potion x5"), tag the profession — and I'll turn it into an order. There's also a 🧺 guild bank wishlist post for mats people need.`
        : `🧵 New orders become posts in ${forum}, but I couldn't add the profession and status tags (${r.error}). Give me **Manage Channels** on that forum, then run this again.`);
      const missing = lacks(forum, 'ManageThreads');
      if (missing.length) lines.push('-# Also give me **Manage Threads** on that forum, so I can pin the board, retag posts people make themselves, and lock finished orders.');
    }
    if (archive) {
      settings.set(g, { archive_channel_id: archive.id });
      const missing = lacks(archive, 'ViewChannel', 'SendMessages', 'EmbedLinks');
      lines.push(missing.length
        ? `🗄️ ${archive} is the archive, but I can't post there yet. I need ${missing.join(', ')} in it.`
        : `🗄️ Every delivered order gets a short record in ${archive}${forum || before.orders_forum_id ? ' and its forum post is closed' : ''}.`);
    }
    await co.updateBoard(g);
    const s = settings.get(g);
    if (channel) {
      lines.unshift(s.commissions_panel_id
        ? `🛠️ The order board is up in ${channel}. Crafters press **Taking orders on/off** to get pinged for new orders.`
        : `I couldn't post the board in ${channel} . I need View Channel, Send Messages and Embed Links there.`);
    }
    if (forum) {
      lines.push(s.orders_board_id
        ? `📌 The order board is the first post in ${forum}${lacks(forum, 'ManageThreads').length ? ' (pin it by hand, or give me Manage Threads)' : ', pinned'}.`
        : `I couldn't make posts in ${forum} . I need View Channel, Send Messages (Create Posts) and Embed Links there.`);
    }
    return i.editReply(view.cut(lines.join('\n'), 1990));
  }

  if (sub === 'professions') {
    const channel = i.options.getChannel('channel');
    await i.deferReply(EPHEMERAL);
    let report;
    try {
      report = await require('../professions').scan(g, async (before) => [...(await channel.messages.fetch({ limit: 100, ...(before ? { before } : {}) })).values()]);
    } catch (e) {
      return i.editReply(`I couldn't read ${channel} . I need View Channel and Read Message History there. (${e.message})`);
    }
    if (settings.get(g).professions_channel_id !== channel.id) settings.set(g, { professions_panel_id: null });
    settings.set(g, { professions_channel_id: channel.id });
    await require('../services').updateProfessionPanel(i.client, g);
    const blank = report.posts && report.applied.length + report.waiting.length === 0;
    return i.editReply(view.cut([
      `⚒️ Read ${report.posts} posts in ${channel} and put a registration panel there. From now on I'll pick up new and edited posts by myself.`,
      report.applied.length ? `\n**Added to characters (${report.applied.length})**\n${report.applied.join('\n')}` : null,
      report.waiting.length ? `\n**Waiting for these people to add a character (${report.waiting.length})**\n${report.waiting.join('\n')}` : null,
      blank ? '\nEvery post looked empty to me. The bot needs **Message Content Intent** switched on in the Discord developer portal.' : null,
    ].filter(Boolean).join('\n'), 1990));
  }

  if (sub === 'voice') {
    const channel = i.options.getChannel('channel');
    if (i.options.getBoolean('remove')) {
      return say(i, voice.remove(g, channel.id) ? `${channel} is out of the list. Raids already using it keep it.` : `${channel} wasn't in the list.`);
    }
    voice.add(g, channel.id, i.options.getString('use') || 'both');
    const list = voice.list(g).map((v) => `<#${v.channel_id}>${v.use === 'both' ? '' : ` (${v.use} only)`}`).join(', ');
    return say(i, `🔊 Added ${channel}. New raids and runs get the first channel in this list that's free for their whole time slot: ${list}`);
  }

  if (sub === 'reminders') {
    const raw = i.options.getString('minutes').trim().toLowerCase();
    const dms = i.options.getBoolean('dms');
    let mins = [];
    if (raw !== 'off' && raw !== 'none' && raw !== '0') {
      mins = [...new Set(raw.split(/[,\s]+/).filter(Boolean).map(Number))];
      if (!mins.length || mins.some((m) => !Number.isInteger(m) || m < 1 || m > 2880)) return say(i, 'Give me whole minutes between 1 and 2880, like `60, 15`, or `off`.');
      mins.sort((a, b) => b - a);
    }
    settings.set(g, { reminders: mins.join(','), ...(dms === null ? {} : { dm_reminders: dms ? 1 : 0 }) });
    return say(i, `${mins.length ? `⏰ I'll ping the roster ${mins.join(' and ')} minutes before each raid.` : '⏰ Reminder pings are off.'} DMs are ${settings.get(g).dm_reminders ? 'on' : 'off'}.`);
  }

  if (sub === 'events') {
    const on = i.options.getBoolean('on');
    settings.set(g, { discord_events: on ? 1 : 0 });
    return say(i, on ? '🗓️ New raids and dungeon runs will also show in the server\'s Events tab (I need the Manage Events / Create Events permission).' : 'Raids won\'t be added to the Events tab anymore.');
  }

  if (sub === 'dkp') {
    const points = i.options.getInteger('points');
    settings.set(g, { dkp_per_raid: points });
    return say(i, points ? `🪙 Everyone on the roster or bench gets **${points} DKP** when a raid finishes.` : 'Automatic DKP is off. Officers can still use `/dkp award`.');
  }

  if (sub === 'roles') {
    await i.deferReply(EPHEMERAL);
    const names = [config.raiderRoleName, config.level60RoleName, ...Object.values(config.roles).map((r) => r.name), ...Object.keys(config.classes)].filter(Boolean);
    const made = [];
    try {
      for (const name of names) {
        if (!i.guild.roles.cache.some((r) => r.name === name)) {
          await i.guild.roles.create({ name, mentionable: true, reason: 'Raid bot setup' });
          made.push(name);
        }
      }
    } catch {
      return i.editReply('I need the **Manage Roles** permission for that.');
    }
    return i.editReply(made.length
      ? `Created: ${made.join(', ')}.\nMembers get these automatically from their main. Drag my bot role **above** them in Server Settings → Roles so I can hand them out.`
      : 'All roles already exist. 👍');
  }
}

module.exports = { setupCommand, reminderList };
