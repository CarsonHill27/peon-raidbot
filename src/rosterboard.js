// The official guild roster: one message in the roster channel that keeps itself current. Every main, grouped by role,
// with spec, professions and alts. It's rebuilt whenever someone adds, edits or removes a character (from anywhere:
// /char, a signup, the roster's own buttons) or their professions change.
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
const config = require('./config');
const { chars, settings, guests } = require('./db');
const view = require('./view');

const profsOf = (c) => (c.professions || '').split(',').filter(Boolean);
// { Alchemy: 265, ... } from "Alchemy:265,...".
const skillsOf = (c) => Object.fromEntries((c.prof_skill || '').split(',').filter(Boolean).map((x) => x.split(':')).map(([p, n]) => [p, Number(n)]));
// Skill-boosting gear: the ids they ticked, and the bonus for one profession (only the best item per group counts).
const gearOf = (c) => (c.prof_gear || '').split(',').filter(Boolean);
function gearBonus(c, p) {
  const mine = new Set(gearOf(c));
  const best = {};
  let total = 0;
  for (const x of config.skillGear?.[p] || []) {
    if (!mine.has(x.id)) continue;
    if (x.group) best[x.group] = Math.max(best[x.group] || 0, x.bonus);
    else total += x.bonus;
  }
  return total + Object.values(best).reduce((a, b) => a + b, 0);
}
// Trained skill + gear (null if they never gave a skill level).
const totalSkill = (c, p) => (skillsOf(c)[p] ? skillsOf(c)[p] + gearBonus(c, p) : null);
const canSkinRaidBosses = (c) => profsOf(c).includes('Skinning') && (totalSkill(c, 'Skinning') || 0) >= (config.skillGear?.raidSkin || 315);
// One profession: "Alchemy 265", "Skinning 300 +20 → 320", or "Skinning (+10 gear)" with no skill level given.
function profPart(c, p) {
  const skill = skillsOf(c)[p];
  const bonus = gearBonus(c, p);
  if (skill && bonus) return `${p} ${skill} +${bonus} → ${skill + bonus}`;
  if (skill) return `${p} ${skill}`;
  return bonus ? `${p} (+${bonus} gear)` : p;
}
// "Alchemy 265 · Herbalism" — or "no professions yet" once they've said so; empty if they never answered.
function profText(c, sep = ' · ') {
  const list = profsOf(c).map((p) => profPart(c, p));
  return list.length ? list.join(sep) : c.prof_set ? 'no professions yet' : '';
}
const levelText = (c) => (c.level ? `lvl ${c.level} · ` : '');

function boardMessage(g) {
  const guestIds = guests.ids(g); // pugs with a guest pass aren't guild members
  const all = chars.all(g).filter((c) => !guestIds.has(c.user_id));
  const mains = all.filter((c) => c.is_main).sort((a, b) => a.class.localeCompare(b.class) || a.name.localeCompare(b.name));
  const altsOf = (u) => all.filter((c) => c.user_id === u && !c.is_main);
  const line = (c) => {
    // Phone-friendly: short first line (who + spec), then small lines underneath: the Discord person and professions,
    // the off-spec, and each alt.
    const small = [
      [`<@${c.user_id}>`, profText(c)].filter(Boolean).join(' · '),
      c.offspec ? `off-spec ${c.offspec} ${config.roles[c.offspec_role]?.emoji || ''}`.trim() : null,
      ...altsOf(c.user_id).map((a) => `└ ${view.classEmoji(a.class)} **${view.plain(a.name, 20)}** · ${a.spec} ${a.class}${a.level ? ` · ${a.level}` : ''}${profText(a) ? ` · ${profText(a)}` : ''}`),
    ].filter(Boolean);
    return `${view.classEmoji(c.class)} **${view.plain(c.name, 24)}** · ${c.spec} ${c.class}${c.level ? ` · ${c.level}` : ''}${small.map((x) => `\n-# ${x}`).join('')}`;
  };
  const byRole = (r) => mains.filter((c) => c.role === r);
  const dps = byRole('melee').length + byRole('ranged').length;
  // People whose off-spec covers a role, e.g. "🛡️ 2 tanks (+1 off-spec)".
  const off = (...roles) => mains.filter((c) => roles.includes(c.offspec_role) && !roles.includes(c.role)).length;
  const offLine = () => {
    const parts = [['tank', off('tank')], ['healer', off('healer')], ['dps', off('melee', 'ranged')]].filter(([, n]) => n).map(([r, n]) => `+${n} ${r}`);
    return parts.length ? `-# Off-specs: ${parts.join(' · ')}` : null;
  };
  const classes = Object.keys(config.classes).map((k) => [k, mains.filter((c) => c.class === k).length]).filter(([, n]) => n);
  const thanks = config.roster?.thanks;
  const bossSkinners = all.filter(canSkinRaidBosses);

  const embed = new EmbedBuilder().setColor(0x5865f2)
    .setTitle(`📜 ${config.guild.name} — Guild Roster`)
    .setDescription([
      mains.length
        ? [`**${mains.length} members**`, `🛡️ ${byRole('tank').length} tanks · 💚 ${byRole('healer').length} healers · ⚔️ ${dps} dps`,
          offLine(), classes.map(([k, n]) => `${view.classEmoji(k)} ${n}`).join('  ')].filter(Boolean).join('\n')
        : '*Nobody is on the roster yet — be the first!*',
      '-# ➕ add yourself · 👥 add alts · ✏️ change spec, professions, levels · 🔁 off-spec'
        .replace('<#professions>', settings.get(g).professions_channel_id ? `<#${settings.get(g).professions_channel_id}>` : '#professions'),
      bossSkinners.length ? `🔪 **Can skin raid bosses** (${config.skillGear.raidSkin}+)\n-# ${bossSkinners.map((c) => `${view.plain(c.name, 24)} (${totalSkill(c, 'Skinning')})`).join(' · ')}` : null,
      thanks || null,
    ].filter(Boolean).join('\n\n'))
    .setFooter({ text: `Updates by itself · ${view.TAG}` });
  const roles = Object.keys(config.roles);
  roles.forEach((r, n) => {
    const list = byRole(r);
    const value = list.length ? view.fitLines(list.map(line), { max: 1000 }) : '*nobody yet*';
    embed.addFields({ name: `${config.roles[r].emoji}  ${config.roles[r].label} — ${list.length}`, value: n < roles.length - 1 ? `${value}\n​` : value });
  });
  const b = (id, label, style, emoji) => new ButtonBuilder().setCustomId(`rs:${id}`).setLabel(label).setStyle(style).setEmoji(emoji);
  return {
    embeds: [embed],
    components: [new ActionRowBuilder().addComponents(
      b('add', 'Add a character', ButtonStyle.Primary, '➕'), b('alt', 'Add an alt', ButtonStyle.Secondary, '👥'), b('edit', 'Edit character', ButtonStyle.Secondary, '✏️'),
      b('off', 'Off-spec', ButtonStyle.Secondary, '🔁'),
    )],
    allowedMentions: { parse: [] }, // the roster never pings anyone
  };
}

// ---------- keeping it posted ----------
let client = null;
const timers = new Map();
async function update(g) {
  const s = settings.get(g);
  if (!client || !s.roster_channel_id) return;
  const payload = boardMessage(g);
  try {
    const ch = await client.channels.fetch(s.roster_channel_id);
    if (s.roster_msg_id) {
      try { await (await ch.messages.fetch(s.roster_msg_id)).edit(payload); return; } catch { /* deleted — post a new one */ }
    }
    const msg = await ch.send(payload);
    settings.set(g, { roster_msg_id: msg.id });
    await Promise.resolve(msg.pin?.()).catch(() => {});
  } catch (e) {
    if (e.code === 10003) settings.set(g, { roster_channel_id: null, roster_msg_id: null }); // channel was deleted
    console.warn('Roster update failed:', e.message);
  }
}
function touch(g) {
  if (!client || !g || !settings.get(g).roster_channel_id) return;
  clearTimeout(timers.get(g));
  const t = setTimeout(() => { timers.delete(g); update(g); }, 2000);
  t.unref?.();
  timers.set(g, t);
}
function start(c) {
  client = c;
  chars.onChange((g) => touch(g));
  require('./professions').onChange((g) => touch(g));
  for (const s of settings.withRoster()) update(s.guild_id);
}

module.exports = { boardMessage, update, touch, start, profsOf, skillsOf, profText, gearOf, gearBonus, totalSkill, canSkinRaidBosses };
