// Commissions: a little order desk for crafters. Right now just Alchemy (see `commissions` in config.js).
//
// The #commissions channel holds one board (kept up to date, pinned if allowed) with the order queue and who's brewing,
// plus one small card per order. A new order pings only the alchemists who switched "taking orders" on; "Ready" pings
// the person who ordered. Nothing else ever pings anyone.
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
const config = require('./config');
const { db, settings, now } = require('./db');
const prof = require('./professions');
const view = require('./view');

db.exec(`
CREATE TABLE IF NOT EXISTS commissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  profession TEXT NOT NULL,
  item TEXT NOT NULL,
  qty INTEGER NOT NULL DEFAULT 1,
  need_by_ts INTEGER,
  need_by_text TEXT,
  mats TEXT,
  notes TEXT,
  requester_id TEXT NOT NULL,
  crafter_id TEXT,
  status TEXT NOT NULL DEFAULT 'requested',
  channel_id TEXT,
  message_id TEXT,
  created_ts INTEGER NOT NULL,
  updated_ts INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS crafter_status (
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  profession TEXT NOT NULL,
  available INTEGER NOT NULL DEFAULT 0,
  cooldown_until INTEGER,
  cooldown_notified INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (guild_id, user_id, profession)
);
`);

const OPEN = ['requested', 'accepted', 'ready'];
const orders = {
  create: (o) => db.prepare(`INSERT INTO commissions (guild_id,profession,item,qty,need_by_ts,need_by_text,mats,notes,requester_id,channel_id,created_ts,updated_ts)
                             VALUES (@guild_id,@profession,@item,@qty,@need_by_ts,@need_by_text,@mats,@notes,@requester_id,@channel_id,@t,@t)`)
    .run({ need_by_ts: null, need_by_text: null, mats: null, notes: null, channel_id: null, ...o, t: now() }).lastInsertRowid,
  get: (id) => db.prepare('SELECT * FROM commissions WHERE id=?').get(id),
  update: (id, fields) => {
    const keys = Object.keys(fields).filter((k) => ['status', 'crafter_id', 'message_id', 'channel_id'].includes(k));
    db.prepare(`UPDATE commissions SET ${keys.map((k) => `${k}=@${k}`).join(', ')}, updated_ts=@t WHERE id=@id`).run({ ...fields, id, t: now() });
  },
  // Open orders, soonest "need by" first, then oldest.
  open: (g, profession) => db.prepare(`SELECT * FROM commissions WHERE guild_id=? AND profession=? AND status IN ('requested','accepted','ready')
                                       ORDER BY need_by_ts IS NULL, need_by_ts, id`).all(g, profession),
  mine: (g, u) => db.prepare(`SELECT * FROM commissions WHERE guild_id=? AND (requester_id=? OR crafter_id=?)
                              ORDER BY status IN ('delivered','cancelled'), id DESC LIMIT 15`).all(g, u, u),
};

const crafter = {
  get: (g, u, p) => db.prepare('SELECT * FROM crafter_status WHERE guild_id=? AND user_id=? AND profession=?').get(g, u, p)
    || { guild_id: g, user_id: u, profession: p, available: 0, cooldown_until: null, cooldown_notified: 1 },
  set: (g, u, p, fields) => {
    db.prepare('INSERT OR IGNORE INTO crafter_status (guild_id,user_id,profession) VALUES (?,?,?)').run(g, u, p);
    const keys = Object.keys(fields).filter((k) => ['available', 'cooldown_until', 'cooldown_notified'].includes(k));
    db.prepare(`UPDATE crafter_status SET ${keys.map((k) => `${k}=@${k}`).join(', ')} WHERE guild_id=@g AND user_id=@u AND profession=@p`).run({ ...fields, g, u, p });
  },
  cooldownsDue: (t) => db.prepare('SELECT * FROM crafter_status WHERE cooldown_until IS NOT NULL AND cooldown_until <= ? AND cooldown_notified = 0').all(t),
};

// Everyone who has the profession (from /professions), one entry per person, with a character name when we know one.
function craftersOf(g, profession) {
  const row = prof.overview(g).find((r) => r.profession === profession);
  const people = new Map();
  for (const p of row?.people || []) if (!people.has(p.user_id) || (!people.get(p.user_id).name && p.name)) people.set(p.user_id, p);
  return [...people.values()].map((p) => ({ ...p, ...crafter.get(g, p.user_id, profession) }));
}
const isCrafter = (g, u, profession) => craftersOf(g, profession).some((c) => c.user_id === u);
const available = (g, profession) => craftersOf(g, profession).filter((c) => c.available);

const STATE = { requested: '🟣 Waiting for an alchemist', accepted: '🟡 Being made', ready: '🟢 Ready for pickup', delivered: '✅ Delivered', cancelled: '❌ Cancelled' };
const COLOR = { requested: 0x9b59b6, accepted: 0xf1c40f, ready: 0x2ecc71, delivered: 0x7f8c8d, cancelled: 0x4f545c };
const needBy = (o) => (o.need_by_ts ? `<t:${o.need_by_ts}:d> (<t:${o.need_by_ts}:R>)` : o.need_by_text ? view.plain(o.need_by_text, 60) : null);
const who = (c) => (c.name ? `**${view.plain(c.name, 24)}** <@${c.user_id}>` : `<@${c.user_id}>`);

// The card for one order.
function orderMessage(o) {
  const setup = config.commissions[o.profession];
  const info = setup?.info?.[o.item];
  const lines = [
    info ? `-# ${info}` : null,
    `Ordered by <@${o.requester_id}> <t:${o.created_ts}:R>`,
    needBy(o) ? `**Need by:** ${needBy(o)}` : null,
    o.mats ? `**Mats:** ${view.plain(o.mats, 120)}` : null,
    o.notes ? `> ${view.plain(o.notes, 300)}` : null,
    `${STATE[o.status]}${o.crafter_id && o.status !== 'requested' ? ` — <@${o.crafter_id}>` : ''}`,
  ].filter(Boolean);
  const embed = new EmbedBuilder().setColor(COLOR[o.status])
    .setAuthor({ name: `${setup?.emoji || '🔨'} ${o.profession} order #${o.id}` })
    .setTitle(`${view.plain(o.item, 90)}${o.qty > 1 ? ` ×${o.qty}` : ''}`)
    .setDescription(lines.join('\n\n'))
    .setFooter({ text: view.TAG });
  const b = (action, label, style) => new ButtonBuilder().setCustomId(`co:${action}:${o.id}`).setLabel(label).setStyle(style);
  const row = {
    requested: [b('accept', 'I\'ll make it', ButtonStyle.Success), b('cancel', 'Cancel order', ButtonStyle.Secondary)],
    accepted: [b('ready', 'Ready', ButtonStyle.Success), b('drop', 'Can\'t after all', ButtonStyle.Secondary), b('cancel', 'Cancel order', ButtonStyle.Secondary)],
    ready: [b('done', 'Delivered', ButtonStyle.Success)],
  }[o.status];
  return { embeds: [embed], components: row ? [new ActionRowBuilder().addComponents(...row)] : [] };
}

// The board at the top of #commissions.
function boardMessage(g, profession = 'Alchemy') {
  const setup = config.commissions[profession];
  const t = now();
  const people = craftersOf(g, profession).sort((a, b) => b.available - a.available);
  const cdName = setup.cooldown?.name;
  const crafterLine = (c) => {
    const cd = !cdName ? '' : c.cooldown_until && c.cooldown_until > t ? ` · ${cdName} <t:${c.cooldown_until}:R>` : c.cooldown_until ? ` · ${cdName} ready` : '';
    return `${c.available ? '🟢' : '⚪'} ${who(c)}${c.available ? '' : ' · not taking orders'}${cd}`;
  };
  const open = orders.open(g, profession);
  const line = (o) => `\`#${o.id}\` **${view.plain(o.item, 50)}**${o.qty > 1 ? ` ×${o.qty}` : ''} · <@${o.requester_id}>${needBy(o) ? ` · by ${needBy(o)}` : ''}${o.crafter_id && o.status === 'accepted' ? ` · <@${o.crafter_id}> on it` : ''}`;
  const waiting = open.filter((o) => o.status !== 'ready');
  const ready = open.filter((o) => o.status === 'ready');
  const embed = new EmbedBuilder().setColor(0x9b59b6)
    .setTitle(`${setup.emoji} ${profession} commissions`)
    .setDescription([
      `${setup.blurb}\nPress **Order** — pick what you need, how many and by when. An alchemist who's taking orders gets pinged once.`,
      `**Alchemists**\n${people.length ? people.map(crafterLine).join('\n') : '*Nobody has registered Alchemy yet — set it in #professions.*'}`,
    ].join('\n\n'))
    .addFields(
      { name: `📋 Queue — ${waiting.length}`, value: waiting.length ? view.fitLines(waiting.map(line), { max: 1000 }) : '*Nothing waiting.*' },
      ...(ready.length ? [{ name: `✅ Ready for pickup — ${ready.length}`, value: view.fitLines(ready.map(line), { max: 1000 }) }] : []),
    )
    .setFooter({ text: `Updates by itself · ${view.TAG}` });
  const b = (id, label, style, emoji) => {
    const x = new ButtonBuilder().setCustomId(`co:${id}:${profession}`).setLabel(label).setStyle(style);
    return emoji ? x.setEmoji(emoji) : x;
  };
  const buttons = [b('order', 'Order', ButtonStyle.Primary, setup.emoji), b('mine', 'My orders', ButtonStyle.Secondary),
    b('avail', 'Taking orders on/off', ButtonStyle.Secondary)];
  if (cdName) buttons.push(b('cd', `Used ${cdName.toLowerCase()}`, ButtonStyle.Secondary));
  return { embeds: [embed], components: [new ActionRowBuilder().addComponents(...buttons)] };
}

// ---------- keeping the board current ----------
let client = null;
const timers = new Map();
async function updateBoard(g) {
  const s = settings.get(g);
  if (!client || !s.commissions_channel_id) return;
  try {
    const ch = await client.channels.fetch(s.commissions_channel_id);
    const payload = boardMessage(g);
    if (s.commissions_panel_id) {
      try { await (await ch.messages.fetch(s.commissions_panel_id)).edit(payload); return; } catch { /* deleted — post a new one */ }
    }
    const msg = await ch.send(payload);
    settings.set(g, { commissions_panel_id: msg.id });
    await Promise.resolve(msg.pin?.()).catch(() => {});
  } catch (e) {
    console.warn('Commissions board update failed:', e.message);
  }
}
function touchBoard(g) {
  if (!client || !settings.get(g).commissions_channel_id) return;
  clearTimeout(timers.get(g));
  const t = setTimeout(() => { timers.delete(g); updateBoard(g); }, 2500);
  t.unref?.();
  timers.set(g, t);
}
function start(c) {
  client = c;
  prof.onChange((g) => touchBoard(g)); // a new alchemist registering shows up on the board
  for (const s of settings.withCommissions()) updateBoard(s.guild_id);
}

// Once a minute: tell alchemists (privately) when their transmute is ready again, and refresh the board's timer.
async function tick(c, t = now(), dm) {
  for (const row of crafter.cooldownsDue(t)) {
    crafter.set(row.guild_id, row.user_id, row.profession, { cooldown_notified: 1 });
    const name = config.commissions[row.profession]?.cooldown?.name || 'Cooldown';
    if (dm) await dm(c, row.guild_id, row.user_id, `⚗️ Your **${name.toLowerCase()}** is ready again.\n-# Turn these off with /me dms in the server.`);
    touchBoard(row.guild_id);
  }
}

module.exports = { orders, crafter, craftersOf, isCrafter, available, orderMessage, boardMessage, updateBoard, touchBoard, start, tick, OPEN };
