// /logs — Warcraft Logs status, a weekly-report preview, and "post the recap now". Posting is officers-only.
const config = require('../config');
const { wcl: cache, state } = require('../db');
const wcl = require('../wcl');
const reports = require('../reports');
const { EPHEMERAL, isOfficer, log } = require('../services');

const say = (i, content) => (i.deferred ? i.editReply({ content }) : i.reply({ content, ...EPHEMERAL }));

async function logsCommand(i) {
  const sub = i.options.getSubcommand();
  if (sub === 'status') {
    await i.deferReply(EPHEMERAL);
    const lines = [`📊 Posts go to <#${config.reports?.channelId}>. Weekly report: Tuesdays at 11 AM.`];
    if (!wcl.hasKey()) lines.push('🔌 Warcraft Logs: **not hooked up** (no API key on the server yet). The weekly report still posts the bot\'s own stats.');
    else {
      try {
        const { guild, rate } = await wcl.guildInfo();
        lines.push(`🔌 Warcraft Logs: **connected** to ${guild ? `**${guild.name}** (${guild.server?.name || '?'}, ${guild.faction?.name || '?'})` : `guild ${config.reports.warcraftLogs.guildId} (not found!)`}`);
        if (rate) lines.push(`-# API use this hour: ${Math.round(rate.pointsSpentThisHour)}/${rate.limitPerHour} points`);
      } catch (e) { lines.push(`🔌 Warcraft Logs: key is set but the API said: ${e.message}`); }
      const seeded = state.get('wcl_seeded');
      lines.push(seeded ? `📚 Read ${cache.count()} log(s) · ${cache.kills().length} boss(es) killed so far` : '📚 Hasn\'t read the guild\'s logs yet (happens within 10 minutes of the key going in)');
      const kills = cache.kills();
      if (kills.length) lines.push(`-# Latest first kill: ${kills.at(-1).name} (<t:${Math.floor(kills.at(-1).first_ms / 1000)}:D>)`);
    }
    return say(i, lines.join('\n'));
  }
  if (!isOfficer(i, null)) return i.reply({ content: 'Only officers can do that.', ...EPHEMERAL });
  if (sub === 'weekly') {
    await i.deferReply(EPHEMERAL);
    const msg = await reports.weeklyMessage(i.client);
    if (!i.options.getBoolean('post')) return i.editReply({ content: 'Preview (only you can see this). Use `post:true` to put it in the channel.', ...msg });
    const ch = await reports.channel(i.client);
    if (!ch) return say(i, 'Can\'t find the reports channel.');
    await ch.send(msg);
    await log(i.client, i.guildId, `📈 <@${i.user.id}> posted the weekly report early`);
    return say(i, `Posted in ${ch}.`);
  }
  if (sub === 'recap') {
    if (!wcl.hasKey()) return i.reply({ content: 'Warcraft Logs isn\'t hooked up yet.', ...EPHEMERAL });
    await i.deferReply(EPHEMERAL);
    const list = await wcl.guildReports(Date.now() - 7 * 86400_000, 5);
    const newest = list.sort((a, b) => b.startTime - a.startTime)[0];
    if (!newest) return say(i, 'No guild logs in the last week.');
    cache.saw(newest, Date.now());
    const s = await reports.processReport(i.client, newest.code);
    if (!s?.pulls) return say(i, `The newest log (${newest.title}) has no boss pulls yet.`);
    await log(i.client, i.guildId, `🧾 <@${i.user.id}> posted the recap for ${newest.code}`);
    return say(i, `Posted the recap for **${newest.title}**.`);
  }
}

module.exports = { logsCommand };
