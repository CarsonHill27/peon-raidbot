// The background timer. Once a minute it: closes signups at the deadline, sends reminders,
// wraps up finished raids (attendance, DKP, repeats) and keeps the calendar's "in 2 hours" text honest.
const { raids, signups, settings, now } = require('./db');
const roster = require('./roster');
const { refreshRaid, finishRaid, dm, chunk, updateCalendar, log, reminderMarks, chatChannelId } = require('./services');
const view = require('./view');

async function sendReminder(client, raid, minutes, firstOne) {
  const people = signups.forRaid(raid.id).filter((s) => roster.isIn(s) || s.status === 'tentative');
  if (!people.length) return;
  try {
    const ch = await client.channels.fetch(chatChannelId(raid));
    // One ping for the whole group via the temporary sign-up role; falls back to @-ing each person.
    const role = require('./raidroles').mention(raid);
    const parts = role ? [role] : chunk(people.map((s) => `<@${s.user_id}>`));
    await ch.send(`⏰ **${raid.title}** starts <t:${raid.start_ts}:R>! ${minutes >= 45 ? 'Sort your consumables and repairs.' : 'Get online and head to the entrance.'}${raid.voice_channel_id ? ` Voice: <#${raid.voice_channel_id}>` : ''} ${view.raidLink(raid)}\n${parts[0]}`);
    for (const p of parts.slice(1)) await ch.send(p);
  } catch (e) {
    console.warn(`Reminder for #${raid.id} failed:`, e.message);
  }
  if (firstOne) {
    for (const s of people) {
      await dm(client, raid.guild_id, s.user_id, `⏰ **${raid.title}** starts <t:${raid.start_ts}:R> (<t:${raid.start_ts}:t>). You're ${s.status === 'tentative' ? 'tentative' : `on the roster${s.name ? ` as ${s.name}` : ''}`}. ${view.raidLink(raid)}\n-# Turn these off with /me dms in the server.`);
    }
  }
}

async function tick(client) {
  const t = now();
  await require('./commissions').tick(client, t, dm).catch((e) => console.error('Commissions tick failed:', e));
  await require('./guests').sync(client).catch((e) => console.warn('Guest pass sync failed:', e.message)); // roles on/off
  for (const raid of raids.live()) {
    try {
      // 0. "Whenever" interest checks: nothing time-based applies. Close it if nobody set a time within two weeks.
      if (raid.flexible) {
        if (t >= raid.start_ts) {
          await finishRaid(client, raid);
          const n = signups.forRaid(raid.id).filter((s) => roster.isIn(s) || s.status === 'tentative').length;
          await dm(client, raid.guild_id, raid.leader_id, `🕓 Your ${raid.flex_day ? `**${raid.title}** for ${require('./time').dayName(raid.flex_day)} closed without a time` : `interest check for **${raid.title}** closed after two weeks without a time`} — ${n} ${n === 1 ? 'person was' : 'people were'} interested. Post it again with a time whenever you're ready!\n-# Turn these off with /me dms in the server.`);
          await log(client, raid.guild_id, `🕓 Interest check #${raid.id} ${raid.title} closed (no time set, ${n} interested)`);
        }
        continue;
      }
      // 1. Finished?
      if (t >= raid.start_ts + raid.duration_min * 60) {
        await finishRaid(client, raid);
        continue;
      }
      // 1a. Sign-up role safety net: catches sign-ups changed by commands that don't redraw the card. No-op if nothing changed.
      await require('./raidroles').sync(client, raid.id);
      // 1b. Start time just passed → redraw the card so it shows "In progress" and the Finished button.
      if (!raid.started && roster.inProgress(raid, t)) {
        raids.update(raid.id, { started: 1 });
        await refreshRaid(client, raid.id);
      }
      // 2. Signup deadline passed → lock once (an officer can still unlock).
      if (raid.status === 'open' && raid.deadline_min && !raid.deadline_done && t >= raid.start_ts - raid.deadline_min * 60) {
        raids.update(raid.id, { status: 'locked', deadline_done: 1 });
        await refreshRaid(client, raid.id);
        await log(client, raid.guild_id, `🔒 Signups for #${raid.id} ${raid.title} closed at the deadline`);
      }
      // 3. Reminders. Each mark fires once; if several are overdue (bot was offline) only one message goes out.
      if (t < raid.start_ts) {
        const marks = reminderMarks(raid.guild_id);
        const sent = raid.reminded.split(',').filter(Boolean).map(Number); // -1 in here means "the one-time DM has gone out"
        const due = marks.filter((m) => !sent.includes(m) && t >= raid.start_ts - m * 60);
        if (due.length) {
          const dmNow = !sent.includes(-1);
          raids.update(raid.id, { reminded: [...sent, ...due, ...(dmNow ? [-1] : [])].join(',') });
          await sendReminder(client, raid, Math.min(...due), dmNow);
        }
      }
    } catch (e) {
      console.error(`Scheduler problem on raid #${raid.id}:`, e);
    }
  }
}

function start(client) {
  let busy = false;
  const run = async () => {
    if (busy) return;
    busy = true;
    try { await tick(client); } catch (e) { console.error('Scheduler error:', e); } finally { busy = false; }
  };
  run();
  setInterval(run, 60_000);
  // Redraw every live signup on startup, so posts pick up layout changes and anything missed while the bot was off.
  (async () => { for (const r of raids.live()) await refreshRaid(client, r.id); })().catch((e) => console.error('Startup refresh failed:', e));
  // Professions board: redraw whenever anyone's professions change, and post it now if it's missing.
  const { updateProfessionPanel, touchProfessionPanel } = require('./services');
  require('./professions').onChange((g) => touchProfessionPanel(client, g));
  for (const s of settings.withProfessions()) updateProfessionPanel(client, s.guild_id);
  // Commission desk: keep the board current and post it if it's missing.
  require('./commissions').start(client);
  require('./rosterboard').start(client);
  require('./raidroles').start(client).catch((e) => console.warn('Sign-up role startup failed:', e.message));
  require('./level60').start(client).catch((e) => console.warn('Level 60 role setup failed:', e.message));
  // Calendars get a full refresh on startup in case anything changed while the bot was off.
  for (const s of settings.withCalendar()) updateCalendar(client, s.guild_id);
}

module.exports = { start, tick };
