// Guild bank wishlist: people list mats they need (leveling a profession, saving up for something), others drop spares in
// the guild bank and press "I put some in". The list counts down, and the person gets one heads-up per drop-off.
//
// Lives next to the order board: its own post in the orders forum (tagged "Wishlist"), and/or a message in the
// commissions channel. Requests nobody has touched for 30 days clear themselves, so the list stays current.
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
const { db, settings, chars, now } = require('./db');
const view = require('./view');

db.exec(`
CREATE TABLE IF NOT EXISTS wishlist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  item TEXT NOT NULL,
  need INTEGER,
  got INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created_ts INTEGER NOT NULL,
  updated_ts INTEGER NOT NULL
);
`);

const EXPIRE_DAYS = 30;
const MAX_PER_PERSON = 15;

const wants = {
  // Adding an item you already have on your list updates it instead (new amount / note; the name as first typed and what
  // you got so far stay).
  add: ({ g, u, item, need, note }) => {
    const t = now();
    const old = db.prepare("SELECT * FROM wishlist WHERE guild_id=? AND user_id=? AND status='open' AND lower(item)=lower(?)").get(g, u, item);
    if (old) {
      db.prepare('UPDATE wishlist SET need=?, note=?, updated_ts=? WHERE id=?').run(need, note ?? old.note, t, old.id);
      return { id: old.id, updated: true };
    }
    const id = db.prepare('INSERT INTO wishlist (guild_id,user_id,item,need,note,created_ts,updated_ts) VALUES (?,?,?,?,?,?,?)').run(g, u, item, need, note, t, t).lastInsertRowid;
    return { id, updated: false };
  },
  get: (id) => db.prepare('SELECT * FROM wishlist WHERE id=?').get(id),
  open: (g) => db.prepare("SELECT * FROM wishlist WHERE guild_id=? AND status='open' ORDER BY created_ts, id").all(g),
  mine: (g, u) => db.prepare("SELECT * FROM wishlist WHERE guild_id=? AND user_id=? AND status='open' ORDER BY id").all(g, u),
  give: (id, n) => {
    const w = wants.get(id);
    const got = w.got + n;
    db.prepare('UPDATE wishlist SET got=?, status=?, updated_ts=? WHERE id=?').run(got, w.need && got >= w.need ? 'done' : 'open', now(), id);
    return wants.get(id);
  },
  remove: (id) => db.prepare("UPDATE wishlist SET status='removed', updated_ts=? WHERE id=?").run(now(), id),
  // Clears requests nobody touched for 30 days; returns the guilds that changed.
  expire: (t = now()) => {
    const old = db.prepare("SELECT DISTINCT guild_id FROM wishlist WHERE status='open' AND updated_ts < ?").all(t - EXPIRE_DAYS * 86400);
    db.prepare("UPDATE wishlist SET status='expired' WHERE status='open' AND updated_ts < ?").run(t - EXPIRE_DAYS * 86400);
    return old.map((r) => r.guild_id);
  },
};

const nameOf = (g, u) => chars.main(g, u)?.name || null;
const bar = (got, need) => {
  const full = Math.min(8, Math.round((got / need) * 8));
  return `${'▰'.repeat(full)}${'▱'.repeat(8 - full)}`;
};
const progress = (w) => (w.need ? `${w.got}/${w.need} ${bar(w.got, w.need)}` : w.got ? `${w.got} so far · any amount helps` : 'any amount helps');

function boardMessage(g) {
  const open = wants.open(g);
  const people = new Map();
  for (const w of open) people.set(w.user_id, [...(people.get(w.user_id) || []), w]);
  const blocks = [...people.entries()].map(([u, list]) => {
    const name = nameOf(g, u);
    return [`${name ? `**${view.plain(name, 24)}** ` : ''}<@${u}>`,
      ...list.map((w) => `• **${view.plain(w.item, 50)}** — ${progress(w)}${w.note ? ` · *${view.plain(w.note, 60)}*` : ''}`)].join('\n');
  });
  const embed = new EmbedBuilder().setColor(0xe67e22)
    .setTitle('🧺 Guild bank wishlist')
    .setDescription([
      'Leveling a profession or saving up mats? Press **Add to my list**.\nGot spares? Put them in the guild bank and press **I put some in** — the list counts down and they get a heads-up.',
      blocks.length ? view.fitLines(blocks, { sep: '\n\n', max: 3500 }) : '*Nobody needs anything right now.*',
    ].join('\n\n'))
    .setFooter({ text: `Requests clear themselves after ${EXPIRE_DAYS} days without an update · ${view.TAG}` });
  const b = (id, label, style, emoji) => new ButtonBuilder().setCustomId(`wl:${id}`).setLabel(label).setStyle(style).setEmoji(emoji);
  return {
    embeds: [embed],
    components: [new ActionRowBuilder().addComponents(
      b('add', 'Add to my list', ButtonStyle.Primary, '🧺'), b('give', 'I put some in', ButtonStyle.Success, '🏦'), b('mine', 'My list', ButtonStyle.Secondary, '📝'),
    )],
    allowedMentions: { parse: [] },
  };
}

// ---------- keeping it posted ----------
let client = null;
const timers = new Map();

async function inForum(g, s, payload) {
  const co = require('./commissions');
  try {
    if (s.wishlist_post_id) {
      try {
        const th = await client.channels.fetch(s.wishlist_post_id);
        if (th.archived) await th.setArchived(false);
        await (await th.messages.fetch(th.id)).edit(payload);
        return;
      } catch { /* deleted — make a new one */ }
    }
    const forum = await client.channels.fetch(s.orders_forum_id);
    await co.setupForum(forum); // adds the Wishlist tag if it's missing
    const th = await forum.threads.create({
      name: '🧺 Guild bank wishlist', autoArchiveDuration: 10080, appliedTags: [co.tagId(forum, 'Wishlist')].filter(Boolean), message: payload,
    });
    settings.set(g, { wishlist_post_id: th.id });
    co.touchBoard(g); // the order board links to it
  } catch (e) {
    console.warn('Wishlist post update failed:', e.message);
  }
}
async function inChannel(g, s, payload) {
  try {
    const ch = await client.channels.fetch(s.commissions_channel_id);
    if (s.wishlist_msg_id) {
      try { await (await ch.messages.fetch(s.wishlist_msg_id)).edit(payload); return; } catch { /* deleted — post a new one */ }
    }
    settings.set(g, { wishlist_msg_id: (await ch.send(payload)).id });
  } catch (e) {
    console.warn('Wishlist message update failed:', e.message);
  }
}
async function update(g) {
  if (!client) return;
  const s = settings.get(g);
  const payload = boardMessage(g);
  if (s.orders_forum_id) await inForum(g, s, payload);
  if (s.commissions_channel_id) await inChannel(g, s, payload);
}
function touch(g) {
  if (!client) return;
  clearTimeout(timers.get(g));
  const t = setTimeout(() => { timers.delete(g); update(g); }, 2000);
  t.unref?.();
  timers.set(g, t);
}
function start(c) { client = c; }
function tick(t = now()) { for (const g of wants.expire(t)) touch(g); }

// One heads-up for the person who asked: a message in the wishlist post if there is one, otherwise a DM.
async function announce(w, giverId, n) {
  const s = settings.get(w.guild_id);
  const text = `🏦 <@${giverId}> put **${n} ${view.plain(w.item, 60)}** in the guild bank for <@${w.user_id}>${w.need ? ` — ${Math.min(w.got, w.need)}/${w.need}` : ''}${w.status === 'done' ? '. That\'s all of it! ✅' : '.'}`;
  if (s.wishlist_post_id && client) {
    try {
      const th = await client.channels.fetch(s.wishlist_post_id);
      if (th.archived) await th.setArchived(false);
      await th.send({ content: text, allowedMentions: { users: [w.user_id] } });
      return;
    } catch { /* fall back to a DM */ }
  }
  if (client) await require('./services').dm(client, w.guild_id, w.user_id, `${text}\n-# Turn these off with /me dms in the server.`).catch(() => {});
}

module.exports = { wants, boardMessage, update, touch, start, tick, announce, progress, EXPIRE_DAYS, MAX_PER_PERSON };
