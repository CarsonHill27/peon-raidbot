// Signup rules: role caps, auto-bench when full, auto-promote when a slot opens, party building.
const { signups } = require('./db');

const bucket = (role) => (role === 'tank' ? 'tank' : role === 'healer' ? 'healer' : 'dps');
const capFor = (raid, b) => raid[`cap_${b}`];
// "Late" still holds a roster spot.
const isIn = (s) => s.status === 'confirmed' || s.status === 'late';

function rosteredIn(raid, b, exceptUser) {
  return signups.forRaid(raid.id).filter((s) => isIn(s) && s.user_id !== exceptUser && s.role && bucket(s.role) === b).length;
}

/**
 * Put a user on a raid.
 * wanted: 'confirmed' | 'late' | 'tentative' | 'bench' | 'absent'
 * Returns { status, autoBench, promoted: [userIds] }
 */
function signUp(raid, userId, char, wanted, { force = false, keepTime = false } = {}) {
  const before = signups.get(raid.id, userId);
  let status = wanted;
  let autoBench = false;

  if ((wanted === 'confirmed' || wanted === 'late') && char && !force) {
    const b = bucket(char.role);
    if (rosteredIn(raid, b, userId) >= capFor(raid, b)) {
      status = 'bench';
      autoBench = true;
    }
  }

  // Re-clicking the same thing (or flipping between Sign Up and Late) shouldn't cost you your place in line.
  const charId = char ? char.id : null;
  const same = before && before.char_id === charId
    && (before.status === status || (isIn(before) && (status === 'confirmed' || status === 'late')));
  signups.put(raid.id, userId, charId, status, autoBench, keepTime || same);

  const promoted = raid.status === 'open' ? promote(raid) : [];
  return { status, autoBench, promoted };
}

function remove(raid, userId) {
  const removed = signups.remove(raid.id, userId);
  const promoted = removed && raid.status === 'open' ? promote(raid) : [];
  return { removed, promoted };
}

// Fill open slots with people who got auto-benched, oldest signup first.
function promote(raid) {
  const promoted = [];
  for (const b of ['tank', 'healer', 'dps']) {
    let open = capFor(raid, b) - rosteredIn(raid, b);
    if (open <= 0) continue;
    const waiting = signups.forRaid(raid.id).filter((s) => s.status === 'bench' && s.auto_bench && s.role && bucket(s.role) === b);
    for (const s of waiting) {
      if (open <= 0) break;
      signups.put(raid.id, s.user_id, s.char_id, 'confirmed', false, true);
      promoted.push(s.user_id);
      open--;
    }
  }
  return promoted;
}

/**
 * Split rostered players into 5-man parties.
 * Anyone an officer pinned to a group (group_no) stays there. Everyone else is placed automatically:
 * tanks and healers spread out, melee packed into the first groups, ranged after.
 */
function buildGroups(players, groupSize = 5) {
  const maxPinned = Math.max(0, ...players.map((p) => p.group_no || 0));
  const n = Math.max(1, Math.ceil(players.length / groupSize), maxPinned);
  const groups = Array.from({ length: n }, () => []);

  const free = [];
  for (const p of players) {
    const g = p.group_no ? groups[p.group_no - 1] : null;
    if (g && g.length < groupSize) g.push(p); else free.push(p);
  }

  const firstOpen = (start = 0) => {
    for (let i = 0; i < n; i++) {
      const g = (start + i) % n;
      if (groups[g].length < groupSize) return g;
    }
    groups.push([]); // pinned groups were lopsided; open an overflow group
    return groups.length - 1;
  };
  // Spread: prefer groups that don't have this role yet.
  const spread = (role) => free.filter((p) => p.role === role).forEach((p) => {
    const order = groups.map((g, i) => i).filter((i) => groups[i].length < groupSize)
      .sort((a, b) => groups[a].filter((x) => x.role === role).length - groups[b].filter((x) => x.role === role).length || a - b);
    groups[order.length ? order[0] : firstOpen()].push(p);
  });
  const pack = (role) => free.filter((p) => p.role === role).forEach((p) => groups[firstOpen(0)].push(p));

  spread('tank');
  spread('healer');
  pack('melee');
  pack('ranged');
  free.filter((p) => !['tank', 'healer', 'melee', 'ranged'].includes(p.role)).forEach((p) => groups[firstOpen(0)].push(p));
  return groups;
}

// A live raid is "in progress" once its start time has passed — but never sooner than 10 minutes after it was posted,
// so a run posted for "now" still gets a normal signup window.
const POSTED_GRACE = 600;
function inProgress(raid, t = Math.floor(Date.now() / 1000)) {
  const live = raid.status === 'open' || raid.status === 'locked';
  return live && !raid.flexible && t >= Math.max(raid.start_ts, (raid.created_ts || 0) + POSTED_GRACE);
}

module.exports = { signUp, remove, promote, buildGroups, bucket, isIn, inProgress };
