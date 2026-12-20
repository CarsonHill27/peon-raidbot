// Everything that happens when someone presses a button on a raid post.
const { ActionRowBuilder, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
const config = require('../config');
const { chars, raids, signups, reserves } = require('../db');
const roster = require('../roster');
const view = require('../view');
const { resetWeek } = require('../time');
const { EPHEMERAL, say, isLive, isOfficer, finishRaid, refreshRaid, announcePromotions, syncDiscordRoles, log, touchCalendar } = require('../services');
const { resolveRole, tidyName, badName } = require('./char');

const STATUS_WORD = { confirmed: 'signed up', late: 'signed up (late)', tentative: 'tentative', bench: 'on the bench', absent: 'absent' };
const raidFrom = (i, idx = 1) => raids.get(Number(i.customId.split(':')[idx]));

// Friendly warnings shown privately after a signup.
function notices(raid, userId, c, result, isNew, charCount) {
  const out = [];
  if (result.autoBench) out.push(`**${c.name}**'s role is full, so you're on the **bench**. You'll be moved up automatically if a spot opens.`);
  if (c && roster.isIn(result)) {
    const key = view.attuneKey(raid);
    if (key && !view.hasAttune(c, key)) {
      const a = config.attunements[key];
      out.push(`🔑 **${c.name}** isn't marked attuned for ${a.name}. Once you have the ${a.item}: \`/char attune\`.`);
    }
    if (raid.kind !== 'dungeon' && raid.kind !== 'custom' && !raid.flexible) {
      const wk = resetWeek(raid.start_ts);
      const clash = raids.sameLockout(raid, c.id, wk.start, wk.end);
      if (clash.length) out.push(`⚠️ **${c.name}** is also on **${clash[0].title}** (<t:${clash[0].start_ts}:f>) in the same weekly lockout.`);
    }
    if (raid.sr_count && !reserves.forUser(raid.id, userId).length) out.push(`🎁 This raid uses soft reserves — press **Soft reserve** to pick ${raid.sr_count === 1 ? 'your item' : `up to ${raid.sr_count} items`}.`);
  }
  if (isNew && charCount > 1 && !result.autoBench && c) out.push(`Signed up as **${c.name}**. Press **Change character** to bring someone else.`);
  return out;
}

async function signupButton(i) {
  const [, raidId, wanted] = i.customId.split(':');
  const raid = raids.get(Number(raidId));
  if (!isLive(raid)) return say(i, 'This raid is closed.');
  if (raid.status === 'locked' && wanted !== 'absent') return say(i, '🔒 The roster is locked — you can still mark yourself Absent, or ping an officer for a change.');

  const current = signups.get(raid.id, i.user.id);
  const myChars = chars.list(i.guildId, i.user.id);

  // Casual events: no roles, no characters — just going / maybe / can't.
  if (raid.kind === 'casual') {
    const result = roster.signUp(raid, i.user.id, myChars[0] || null, wanted);
    await i.update(view.raidMessage(raids.get(raid.id)));
    touchCalendar(i.client, raid.guild_id);
    require('../raidroles').sync(i.client, raid.id);
    await log(i.client, raid.guild_id, `📋 <@${i.user.id}> → **${{ confirmed: 'going', tentative: 'maybe', absent: 'can\'t make it' }[result.status] || result.status}** on #${raid.id} ${raid.title}`);
    return undefined;
  }

  // First time here? Walk them through class → spec → name without leaving the post.
  if (!myChars.length && wanted !== 'absent') {
    const menu = new StringSelectMenuBuilder().setCustomId(`qc:${raid.id}:${wanted}`).setPlaceholder('Your class')
      .addOptions(Object.entries(config.classes).map(([name, c]) => ({ label: name, value: name, emoji: c.emoji })));
    return i.reply({ content: 'Welcome! Quick setup (one time only) — what class are you bringing?', components: [new ActionRowBuilder().addComponents(menu)], ...EPHEMERAL });
  }

  // Use the character they already picked for this raid, otherwise their main.
  const c = (current?.char_id && chars.get(current.char_id)) || myChars[0] || null;
  const result = roster.signUp(raid, i.user.id, c, wanted);

  await i.update(view.raidMessage(raids.get(raid.id)));
  touchCalendar(i.client, raid.guild_id);
  require('../raidroles').sync(i.client, raid.id); // sign-up role on/off
  await announcePromotions(i.client, raid, result.promoted);
  await log(i.client, raid.guild_id, `📋 <@${i.user.id}> → **${STATUS_WORD[result.status]}**${c ? ` (${c.name})` : ''} on #${raid.id} ${raid.title}`);

  const notes = notices(raid, i.user.id, c, result, !current, myChars.length);
  if (c && !c.prof_set && wanted !== 'absent') {
    const step = require('./rosterboard').setupPrompt(c, notes.join('\n'));
    await i.followUp({ ...step, ...EPHEMERAL });
  } else if (notes.length) await say(i, notes.join('\n'));
}

async function leaveButton(i) {
  const raid = raidFrom(i);
  if (!isLive(raid)) return say(i, 'This raid is closed.');
  if (raid.status === 'locked') return say(i, '🔒 The roster is locked — mark yourself Absent instead so the leader sees it.');
  const { removed, promoted } = roster.remove(raid, i.user.id);
  if (!removed) return say(i, 'You\'re not on this one.');
  reserves.clear(raid.id, i.user.id);
  await i.update(view.raidMessage(raids.get(raid.id)));
  touchCalendar(i.client, raid.guild_id);
  require('../raidroles').sync(i.client, raid.id); // sign-up role on/off
  await announcePromotions(i.client, raid, promoted);
  await log(i.client, raid.guild_id, `📋 <@${i.user.id}> removed their signup from #${raid.id} ${raid.title}`);
}

// The Finished button that appears once a raid's start time has passed.
async function finishButton(i) {
  const raid = raidFrom(i);
  if (!isLive(raid)) return say(i, 'This one is already closed.');
  // Raids: leader or officers. Dungeon runs are casual, so anyone in the group can call it.
  const inGroup = (raid.kind === 'dungeon' || raid.kind === 'casual') && roster.isIn(signups.get(raid.id, i.user.id) || {});
  if (!isOfficer(i, raid) && !inGroup) return say(i, raid.kind !== 'dungeon' && raid.kind !== 'casual' ? 'Only the raid leader or an officer can finish the raid.' : raid.kind === 'dungeon' ? 'Only someone in the group (or an officer) can finish this run.' : 'Only the raid leader or an officer can finish the raid.');
  await i.deferUpdate();
  await finishRaid(i.client, raid);
  await log(i.client, raid.guild_id, `🏁 <@${i.user.id}> finished #${raid.id} ${raid.title}`);
  return say(i, raid.kind === 'dungeon' || raid.kind === 'casual' ? `🏁 **${raid.title}** wrapped up. GG!` : `🏁 **${raid.title}** is closed and attendance is recorded. Fix any no-shows with \`/attendance mark\`.`);
}

// ---------- quick setup for people with no characters ----------
async function quickClass(i) {
  const [, raidId, wanted] = i.customId.split(':');
  const cls = i.values[0];
  const options = Object.entries(config.classes[cls].specs).flatMap(([spec, rolesFor]) =>
    rolesFor.map((r) => ({ label: `${spec} — ${config.roles[r].name}`, value: `${spec}|${r}`, emoji: config.roles[r].emoji })));
  const menu = new StringSelectMenuBuilder().setCustomId(`qs:${raidId}:${wanted}:${cls}`).setPlaceholder('Your spec').addOptions(options);
  return i.update({ content: `${config.classes[cls].emoji} **${cls}** — and your spec?`, components: [new ActionRowBuilder().addComponents(menu)] });
}

async function quickSpec(i) {
  const [, raidId, wanted, cls] = i.customId.split(':');
  const [spec, role] = i.values[0].split('|');
  const modal = new ModalBuilder().setCustomId(`qn:${raidId}:${wanted}:${cls}:${spec}:${role}`).setTitle(`${spec} ${cls}`)
    .addComponents(new ActionRowBuilder().addComponents(
      new TextInputBuilder().setCustomId('name').setLabel('Character name').setStyle(TextInputStyle.Short).setMinLength(2).setMaxLength(24).setRequired(true),
    ));
  return i.showModal(modal);
}

async function quickName(i) {
  const [, raidId, wanted, cls, spec, role] = i.customId.split(':');
  const done = (content, components = []) => (i.isFromMessage() ? i.update({ content, components }) : i.reply({ content, components, ...EPHEMERAL }));
  const r = resolveRole(cls, spec, role);
  if (r.error) return done(r.error);
  const name = tidyName(i.fields.getTextInputValue('name'));
  if (badName(name)) return done(`${badName(name)} Press Sign Up again to retry.`);
  const c = chars.upsert(i.guildId, i.user.id, { name, cls, spec, role: r.role });
  require('../professions').applyClaims(i.guildId, i.user.id); // professions they posted before having a character
  await syncDiscordRoles(i.member, chars.main(i.guildId, i.user.id));

  const raid = raids.get(Number(raidId));
  if (!isLive(raid) || raid.status === 'locked') return done(`Saved ${view.describeChar(c)} — but that raid closed in the meantime.`);
  const result = roster.signUp(raid, i.user.id, c, wanted);
  await refreshRaid(i.client, raid.id);
  await announcePromotions(i.client, raid, result.promoted);
  await log(i.client, raid.guild_id, `📋 <@${i.user.id}> → **${STATUS_WORD[result.status]}** (${c.name}, new character) on #${raid.id} ${raid.title}`);
  const notes = notices(raid, i.user.id, c, result, false, 1);
  const lead = [`Saved ${view.describeChar(c)} and you're **${STATUS_WORD[result.status]}** for ${raid.title}.`, ...notes].join('\n');
  const fresh = chars.get(c.id);
  if (!fresh.prof_set) { // finish setting up the character: professions (or "None yet")
    const step = require('./rosterboard').setupPrompt(fresh, lead);
    return done(step.content, step.components);
  }
  return done(`${lead}\n-# Add alts any time with \`/char add\`.`);
}

// ---------- character swap ----------
async function swapButton(i) {
  const raid = raidFrom(i);
  if (!isLive(raid)) return say(i, 'This raid is closed.');
  if (raid.status === 'locked') return say(i, '🔒 The roster is locked.');
  const myChars = chars.list(i.guildId, i.user.id);
  if (!myChars.length) return say(i, 'You don\'t have a character yet — press **Sign Up** and I\'ll walk you through it.');
  const current = signups.get(raid.id, i.user.id);
  const menu = new StringSelectMenuBuilder().setCustomId(`pick:${raid.id}`).setPlaceholder('Which character?')
    .addOptions(myChars.slice(0, 25).map((c) => ({
      label: c.name, description: `${c.spec} ${c.class} · ${config.roles[c.role].name}`, value: String(c.id),
      emoji: config.classes[c.class]?.emoji, default: current?.char_id === c.id,
    })));
  return i.reply({ content: `Pick your character for **${raid.title}**:`, components: [new ActionRowBuilder().addComponents(menu)], ...EPHEMERAL });
}

async function pickSelect(i) {
  const raid = raidFrom(i);
  const c = chars.get(Number(i.values[0]));
  if (!raid || raid.status !== 'open' || !c || c.user_id !== i.user.id) {
    return i.update({ content: 'That didn\'t work — the raid may be locked now.', components: [] });
  }
  const current = signups.get(raid.id, i.user.id);
  const wanted = current && current.status !== 'absent' ? (current.auto_bench ? 'confirmed' : current.status) : 'confirmed';
  const result = roster.signUp(raid, i.user.id, c, wanted);
  await refreshRaid(i.client, raid.id);
  await announcePromotions(i.client, raid, result.promoted);
  await log(i.client, raid.guild_id, `📋 <@${i.user.id}> switched to ${c.name} (${STATUS_WORD[result.status]}) on #${raid.id} ${raid.title}`);
  const notes = notices(raid, i.user.id, c, result, false, 1);
  return i.update({ content: [`You're bringing **${c.name}** — ${STATUS_WORD[result.status]}.`, ...notes].join('\n'), components: [] });
}

// ---------- signup note ----------
async function noteButton(i) {
  const raid = raidFrom(i);
  if (!isLive(raid)) return say(i, 'This raid is closed.');
  const current = signups.get(raid.id, i.user.id);
  if (!current) return say(i, 'Pick a signup option first, then add a note.');
  const input = new TextInputBuilder().setCustomId('note').setLabel('Note for the raid leader (blank to clear)')
    .setStyle(TextInputStyle.Paragraph).setMaxLength(100).setRequired(false).setPlaceholder('e.g. "15 min late" or "can tank if needed"');
  if (current.note) input.setValue(current.note);
  return i.showModal(new ModalBuilder().setCustomId(`notem:${raid.id}`).setTitle('Signup note').addComponents(new ActionRowBuilder().addComponents(input)));
}

async function noteModal(i) {
  const raid = raidFrom(i);
  if (!isLive(raid) || !signups.get(raid.id, i.user.id)) return say(i, 'That raid closed in the meantime.');
  const note = i.fields.getTextInputValue('note').trim();
  signups.setNote(raid.id, i.user.id, note);
  await i.deferReply(EPHEMERAL);
  await refreshRaid(i.client, raid.id);
  return say(i, note ? `📝 Note saved: *${note}*` : 'Note cleared.');
}

// ---------- soft reserves ----------
async function reserveButton(i) {
  const raid = raidFrom(i);
  if (!isLive(raid) || !raid.sr_count) return say(i, 'Soft reserves aren\'t open on this raid.');
  if (raid.status === 'locked') return say(i, '🔒 Reserves are locked with the roster.');
  const current = signups.get(raid.id, i.user.id);
  if (!current || current.status === 'absent') return say(i, 'Sign up first, then reserve.');
  const mine = reserves.forUser(raid.id, i.user.id);
  const modal = new ModalBuilder().setCustomId(`srm:${raid.id}`).setTitle(view.cut(`Soft reserve — ${raid.title}`, 45));
  for (let n = 0; n < raid.sr_count; n++) {
    const input = new TextInputBuilder().setCustomId(`item${n}`).setLabel(raid.sr_count === 1 ? 'Item name' : `Item ${n + 1}`)
      .setStyle(TextInputStyle.Short).setMaxLength(80).setRequired(false).setPlaceholder('Exact item name, as it drops');
    if (mine[n]) input.setValue(mine[n].item);
    modal.addComponents(new ActionRowBuilder().addComponents(input));
  }
  return i.showModal(modal);
}

async function reserveModal(i) {
  const raid = raidFrom(i);
  if (!isLive(raid) || raid.status === 'locked') return say(i, 'Reserves just locked — ask an officer.');
  const items = [];
  for (let n = 0; n < raid.sr_count; n++) {
    let v = '';
    try { v = i.fields.getTextInputValue(`item${n}`).trim().replace(/\s+/g, ' '); } catch { /* fewer boxes than before */ }
    if (v) items.push(v);
  }
  reserves.set(raid.id, i.user.id, items);
  await i.deferReply(EPHEMERAL);
  await refreshRaid(i.client, raid.id);
  await log(i.client, raid.guild_id, `🎁 <@${i.user.id}> reserved ${items.length ? items.map((x) => `**${x}**`).join(', ') : 'nothing'} on #${raid.id} ${raid.title}`);
  return say(i, items.length ? `🎁 Reserved: ${items.map((x) => `**${x}**`).join(', ')}\n-# \`/sr list\` shows everyone's reserves.` : 'Your reserves are cleared.');
}

module.exports = {
  signupButton, leaveButton, finishButton, quickClass, quickSpec, quickName, swapButton, pickSelect, noteButton, noteModal, reserveButton, reserveModal,
};

// ---------- 🎟️ guest pass (pugs) ----------
// gp:<raid>  → pass straight away if they've never made a character; if they're on the roster, ask first.
// gpy:<raid> → "yes, I'm a pug" from that question.
async function guestButton(i) {
  const [kind, raidId] = i.customId.split(':');
  const gp = require('../guests');
  const guild = config.guild.name;
  const raid = raids.get(Number(raidId));
  const already = gp.isGuest(i.guildId, i.user.id);
  if (kind === 'gp' && !already && chars.list(i.guildId, i.user.id).length) {
    const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
    return i.reply({
      content: `You're already on the **${guild}** roster, so you don't need a pass. Just hit **Sign Up**.\nNot actually in ${guild}? Grab a pass and your characters come off the guild roster.`,
      components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`gpy:${raidId}`).setLabel('I\'m a pug, give me a pass').setEmoji('🎟️').setStyle(ButtonStyle.Secondary))],
      ...EPHEMERAL,
    });
  }
  const role = await gp.give(i.guild, i.user.id, i.user.id);
  if (raid) await refreshRaid(i.client, raid.id); // their name gets the 🎟️ if they're already signed up
  await log(i.client, i.guildId, `🎟️ <@${i.user.id}> took a guest pass${raid ? ` on #${raid.id} ${raid.title}` : ''}`);
  const signed = raid && signups.get(raid.id, i.user.id);
  const text = [
    `🎟️ **${already ? 'Your guest pass is renewed' : `Welcome! You've got a guest pass for ${guild}`}**${role ? ` (${role})` : ''}.`,
    signed ? 'You\'re already signed up. You\'ll show with a 🎟️ on the card.' : 'Next: hit **Sign Up** on the card. It\'ll ask for your character the first time.',
    '-# You won\'t go on the guild roster. The pass lasts while you\'re signed up for something (or 24 hours if you don\'t sign up), then the role comes off on its own.',
  ].join('\n');
  return kind === 'gpy' ? i.update({ content: text, components: [] }) : i.reply({ content: text, ...EPHEMERAL });
}
module.exports.guestButton = guestButton;
