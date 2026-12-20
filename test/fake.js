// A pretend Discord, so every command and button can be exercised without a connection.
const { Collection, PermissionsBitField, PermissionFlagsBits } = require('discord.js');

let seq = 1000;
const nextId = () => String(++seq);

// Serialises a payload the way discord.js would, and enforces Discord's size limits.
function check(payload, where) {
  if (typeof payload === 'string') payload = { content: payload };
  const json = {
    ...payload,
    embeds: (payload.embeds || []).map((e) => (e.toJSON ? e.toJSON() : e)),
    components: (payload.components || []).map((c) => (c.toJSON ? c.toJSON() : c)),
  };
  const fail = (msg) => { throw new Error(`${where}: ${msg}`); };
  if ((json.content || '').length > 2000) fail(`content too long (${json.content.length})`);
  if (!json.content && !json.embeds.length && !json.components.length && !(json.files || []).length) fail('empty message');
  for (const e of json.embeds) {
    const len = (e.title || '').length + (e.description || '').length + (e.footer?.text || '').length
      + (e.fields || []).reduce((n, f) => n + f.name.length + f.value.length, 0);
    if (len > 6000) fail(`embed too long (${len})`);
    if ((e.title || '').length > 256) fail('embed title too long');
    if ((e.description || '').length > 4096) fail('embed description too long');
    if ((e.fields || []).length > 25) fail('too many fields');
    for (const f of e.fields || []) {
      if (!f.value || f.value.length > 1024) fail(`bad field value "${f.name}" (${f.value?.length})`);
      if (!f.name || f.name.length > 256) fail('bad field name');
    }
  }
  if (json.components.length > 5) fail('too many rows');
  for (const row of json.components) {
    if (!row.components.length || row.components.length > 5) fail('bad row size');
    for (const c of row.components) {
      if (c.custom_id && c.custom_id.length > 100) fail('custom id too long');
      if (c.options && (c.options.length > 25 || !c.options.length)) fail('bad option count');
    }
  }
  return json;
}

function makeWorld() {
  const channels = new Map();
  const dms = [];
  const guild = {
    id: 'G1',
    events: [],
    roles: {
      cache: new Collection(),
      create: async ({ name, ...rest }) => {
        const r = { id: nextId(), name, ...rest, toString() { return `<@&${this.id}>`; },
          setName: async (n) => { r.name = n; return r; },
          // deleting a role takes it off everyone, like Discord does
          delete: async () => { guild.roles.cache.delete(r.id); r.deleted = true; for (const u of users.values()) u.member.roles.cache.delete(r.id); } };
        guild.roles.cache.set(r.id, r); return r;
      },
      fetch: async (id) => (id ? guild.roles.cache.get(id) || null : guild.roles.cache),
    },
    members: { fetch: async (id) => user(id).member },
    scheduledEvents: {
      create: async (data) => { const e = { id: nextId(), ...data }; guild.events.push(e); return e; },
      edit: async (id, data) => Object.assign(guild.events.find((e) => e.id === id), data),
      delete: async (id) => { guild.events = guild.events.filter((e) => e.id !== id); },
    },
  };
  const channel = (id) => {
    if (!channels.has(id)) {
      const ch = {
        id, sent: [], toString: () => `<#${id}>`,
        send: async (payload) => {
          const msg = {
            id: nextId(), payload: check(payload, `send in ${id}`), edits: 0,
            edit: async (p) => { msg.payload = { ...msg.payload, ...check(p, 'edit') }; msg.edits++; return msg; },
            startThread: async ({ name }) => { if (name.length > 100) throw new Error('thread name'); return channel(`thread-${msg.id}`); },
          };
          ch.sent.push(msg);
          return msg;
        },
        messages: { fetch: async (mid) => { const m = ch.sent.find((x) => x.id === mid); if (!m) throw Object.assign(new Error('Unknown Message'), { code: 10008 }); return m; } },
      };
      channels.set(id, ch);
    }
    return channels.get(id);
  };
  // A forum channel: posts are threads whose first message has the thread's id (like real Discord).
  const thread = (id, { parent, name, ownerId, appliedTags = [] }) => {
    const th = channel(id);
    Object.assign(th, {
      name, ownerId, guildId: guild.id, parentId: parent.id, parent, appliedTags: [...appliedTags], archived: false, locked: false, pinned: false,
      members: { list: [], add: async (u) => { th.members.list.push(u); } },
      url: `https://discord.com/channels/${guild.id}/${id}`,
      isThread: () => true,
      setAppliedTags: async (tags) => {
        if (tags.length > 5) throw new Error('max 5 tags');
        if (th.ownerId !== 'bot' && !parent.botCanManageThreads) throw new Error('Missing Permissions');
        th.appliedTags = [...tags];
      },
      setArchived: async (a) => { th.archived = a; },
      edit: async (d) => { if ('locked' in d && !parent.botCanManageThreads) throw new Error('Missing Permissions'); Object.assign(th, d); },
      pin: async () => { if (!parent.botCanManageThreads) throw new Error('Missing Permissions'); th.pinned = true; },
      delete: async () => { if (!parent.botCanManageThreads) throw new Error('Missing Permissions'); th.deleted = true; channels.delete(id); },
    });
    const send = th.send;
    th.send = async (p) => { if (th.locked) throw new Error('thread locked'); return send(p); };
    return th;
  };
  const forum = (id) => {
    const ch = channel(id);
    if (ch.type) return ch;
    Object.assign(ch, {
      type: 15, availableTags: [], topic: null, botCanManageChannels: true, botCanManageThreads: true, posts: [],
      setAvailableTags: async (tags) => {
        if (!ch.botCanManageChannels) throw new Error('Missing Permissions');
        if (tags.length > 20) throw new Error('max 20 tags');
        ch.availableTags = tags.map((t) => ({ id: t.id || nextId(), ...t }));
      },
      setTopic: async (t) => { if (!ch.botCanManageChannels) throw new Error('Missing Permissions'); ch.topic = t; },
      threads: {
        create: async ({ name, message, appliedTags = [], ownerId = 'bot' }) => {
          if (!name || name.length > 100) throw new Error(`bad post title (${name?.length})`);
          if (appliedTags.length > 5) throw new Error('max 5 tags');
          const th = thread(nextId(), { parent: ch, name, ownerId, appliedTags });
          const starter = await th.send(message);
          th.sent.pop();
          starter.id = th.id; // the first message of a forum post has the post's id
          th.sent.push(starter);
          ch.posts.push(th);
          return th;
        },
      },
    });
    return ch;
  };

  const client = {
    user: { id: 'bot' },
    channels: { fetch: async (id) => channel(id) },
    guilds: { fetch: async () => guild },
    users: { send: async (id, content) => { check(content, 'dm'); dms.push({ id, content }); } },
  };
  const users = new Map();
  const user = (id, { admin = false } = {}) => {
    if (!users.has(id)) {
      const roles = new Collection();
      users.set(id, {
        user: { id, username: `user_${id}`, toString: () => `<@${id}>` },
        member: {
          guild,
          roles: {
            cache: roles,
            add: async (list) => [].concat(list).forEach((r) => roles.set(r.id, r)),
            remove: async (list) => [].concat(list).forEach((r) => roles.delete(r.id)),
          },
        },
        perms: new PermissionsBitField(admin ? [PermissionFlagsBits.Administrator] : []),
      });
    }
    return users.get(id);
  };

  // Builds an interaction. kind: 'command' | 'button' | 'select' | 'modal' | 'autocomplete'
  function interaction(kind, userId, spec = {}) {
    const u = user(userId, { admin: spec.admin });
    const o = spec.opts || {};
    const val = (k) => (k in o ? o[k] : null);
    const i = {
      out: [], modal: null, replied: false, deferred: false,
      client, guild, guildId: guild.id, channelId: spec.channelId || 'raids', channel: channel(spec.channelId || 'raids'),
      user: u.user, member: u.member, memberPermissions: u.perms, message: spec.message,
      commandName: spec.command, customId: spec.customId, values: spec.values || [],
      inGuild: () => true,
      isAutocomplete: () => kind === 'autocomplete',
      isChatInputCommand: () => kind === 'command',
      isButton: () => kind === 'button',
      isStringSelectMenu: () => kind === 'select',
      isModalSubmit: () => kind === 'modal',
      isFromMessage: () => spec.fromMessage !== false,
      isRepliable: () => kind !== 'autocomplete',
      options: {
        getSubcommand: () => spec.sub ?? null,
        getString: val, getInteger: val, getNumber: val, getBoolean: val,
        getUser: (k) => (val(k) ? user(val(k)).user : null),
        getRole: (k) => (val(k) ? { id: val(k), toString: () => `<@&${val(k)}>` } : null),
        getChannel: (k) => (val(k) ? channel(val(k)) : null),
        get: (k) => (k in o ? { value: o[k] } : null),
        getFocused: () => ({ name: spec.focused, value: o[spec.focused] ?? '' }),
      },
      fields: { getTextInputValue: (k) => { if (!(k in (spec.fields || {}))) throw new Error('no field'); return spec.fields[k]; } },
      reply: async (p) => { if (i.replied || i.deferred) throw new Error('already replied'); i.replied = true; i.out.push({ via: 'reply', ...check(p, 'reply') }); },
      deferUpdate: async () => { if (i.replied || i.deferred) throw new Error('already replied'); i.deferred = true; i.deferredUpdate = true; },
      deferReply: async () => { if (i.replied || i.deferred) throw new Error('already replied'); i.deferred = true; },
      editReply: async (p) => {
        if (!i.deferred && !i.replied) throw new Error('nothing to edit');
        i.out.push({ via: 'editReply', ...check(p, 'editReply') });
        if (i.deferredUpdate && spec.message) await spec.message.edit(p); // deferUpdate + editReply edits the post itself
      },
      followUp: async (p) => { if (!i.deferred && !i.replied) throw new Error('followUp before reply'); i.out.push({ via: 'followUp', ...check(p, 'followUp') }); },
      update: async (p) => {
        if (i.replied || i.deferred) throw new Error('already replied');
        i.replied = true; i.out.push({ via: 'update', ...check(p, 'update') });
        if (spec.message) await spec.message.edit(p); // pressing a button on a post edits that post
      },
      showModal: async (m) => {
        if (i.replied || i.deferred) throw new Error('modal after reply');
        i.replied = true; i.modal = m.toJSON();
        if (i.modal.title.length > 45) throw new Error('modal title too long');
        if (i.modal.components.length > 5) throw new Error('modal too big');
        for (const row of i.modal.components) for (const c of row.components) if (c.label.length > 45) throw new Error(`label too long: ${c.label}`);
      },
      respond: async (list) => { if (list.length > 25) throw new Error('too many choices'); i.out.push({ via: 'respond', list }); },
      fetchReply: async () => ({ id: nextId() }),
    };
    i.text = () => i.out.map((x) => x.content || x.embeds?.[0]?.description || '').join('\n');
    return i;
  }

  return { client, guild, channel, forum, thread, dms, interaction, user };
}

module.exports = { makeWorld, check };
