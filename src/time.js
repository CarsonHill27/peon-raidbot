// Turns things like "thursday 8pm", "12/9 7:30pm", "tomorrow 9pm" into a unix timestamp
// in the configured timezone, no matter what timezone the bot's machine runs in.
const chrono = require('chrono-node');
const { DateTime } = require('luxon');
const config = require('./config');

// "whenever", "tbd", "anytime", "flexible"… = no time yet, just gauging interest (only where the caller allows it).
const WHENEVER = /^\s*(whenever|any\s*time|anytime|tbd|tba|flex|flexible|sometime|some\s*day|someday|not sure|idk|interest(\s+check)?|\?+)\s*[!.]*\s*$/i;
const FLEX_DAYS = 14; // an interest check stays open this long unless someone sets a time
const isWhenever = (text) => WHENEVER.test(String(text || ''));

// needTime: require an explicit hour. If false, a bare date means the start of that day (or end, with endOfDay).
function parseWhen(text, { zone = config.timezone, nowMs = Date.now(), needTime = true, endOfDay = false, allowPast = false, whenever = false } = {}) {
  // No time yet: a placeholder end date for the interest check; everything time-based skips flexible posts.
  if (whenever && isWhenever(text)) return { ts: Math.floor(nowMs / 1000) + FLEX_DAYS * 86400, flexible: true };
  const wall = DateTime.fromMillis(nowMs, { zone });
  // chrono works in the machine's local time, so hand it a Date whose local fields = the guild's wall clock.
  const ref = new Date(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute);
  const [result] = chrono.parse(String(text), ref, { forwardDate: true });
  if (!result) return { error: `Couldn't read "${text}" as a date. Try something like "thursday 8pm" or "12/9 7:30pm"${whenever ? ' — or "whenever" to just gauge interest' : ''}.` };
  const s = result.start;
  const hasTime = s.isCertain('hour');
  if (needTime && !hasTime) return { error: `Add a time too, like "thursday 8pm" (got "${text}").` };

  let dt = DateTime.fromObject(
    { year: s.get('year'), month: s.get('month'), day: s.get('day'), hour: hasTime ? s.get('hour') : 0, minute: hasTime ? s.get('minute') || 0 : 0 },
    { zone },
  );
  // "7:15" or "thursday 8" with no am/pm: raids happen in the evening, so read it as PM.
  // (Left alone: 24-hour style like "07:15" or "19:15", and relative times like "in 2 hours" or "now".)
  const bareHour = hasTime && !s.isCertain('meridiem') && s.get('hour') >= 1 && s.get('hour') <= 11
    && !/\b(in|now|ago)\b/i.test(text) && !/(^|[^\d])0\d[:.]?\d\d\b/.test(text);
  if (bareHour) {
    const dayGiven = s.isCertain('day') || s.isCertain('weekday');
    if (dayGiven) dt = dt.plus({ hours: 12 });
    else {
      dt = wall.set({ hour: s.get('hour') + 12, minute: s.get('minute') || 0, second: 0, millisecond: 0 });
      if (dt.toMillis() < nowMs) dt = dt.plus({ days: 1 });
    }
  }
  if (!dt.isValid) return { error: 'That date doesn\'t look valid.' };
  if (!hasTime && endOfDay) dt = dt.endOf('day');
  const ts = Math.floor(dt.toSeconds());
  // A bare date ("today") is allowed to have started already; an exact time is not.
  if (!allowPast && hasTime && ts < Math.floor(nowMs / 1000) - 60) return { error: 'That time is in the past.' };
  return { ts };
}

// Start and end (unix seconds) of the raid lockout week containing ts.
function resetWeek(ts, zone = config.timezone, reset = config.reset) {
  const dt = DateTime.fromSeconds(ts, { zone });
  let start = dt.set({ weekday: reset.weekday, hour: reset.hour, minute: 0, second: 0, millisecond: 0 });
  if (start > dt) start = start.minus({ weeks: 1 });
  return { start: Math.floor(start.toSeconds()), end: Math.floor(start.plus({ weeks: 1 }).toSeconds()) };
}

// Plain-text time for places Discord can't localise by itself (menus, thread names). Always says which zone it is.
const fmt = (ts, zone = config.timezone) => DateTime.fromSeconds(ts, { zone }).toFormat('ccc LLL d, h:mm a ZZZZ');
const isZone = (zone) => typeof zone === 'string' && DateTime.local().setZone(zone).isValid;

module.exports = { parseWhen, resetWeek, fmt, isZone, isWhenever, FLEX_DAYS };
