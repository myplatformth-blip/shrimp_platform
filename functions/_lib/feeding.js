import { FEEDING_TABLES } from './feeding-tables.js';

// Settings and rules for "Feed the shrimp". A tip never adds food: it only claims
// one of the day's fixed portions, and waits for a later day when they are used up.
export const FEED = {
  portionsPerDay: 4,            // one normal daily amount of food, split into this many portions
  feedDays: [0, 1, 2, 3, 4, 5, 6], // 0 = Sunday. Remove days to give the tank a rest.
  lastFeedHour: 20,             // tips after 8 pm are planned for the next feeding day
  maxDaysAhead: 7,              // stop inviting tips when the queue is longer than this
  minTipCents: 300,
  currency: 'USD',
  timeZone: 'America/Los_Angeles',
  kofiUrl: 'https://ko-fi.com/yourbuddyshrimp', // empty hides the tip button
  youtubeChannelId: 'UCPY0B2iV0KwFObC4XMIMPHg'        // starts with UC (@YourBuddyShrimp) ; empty shows the photo
};

// Where a tip can come from. Ko-fi arrives by itself; the others are added in admin for now.
export const SOURCES = ['kofi', 'youtube', 'twitch', 'tiktok'];

export function localNow(now = new Date(), timeZone = FEED.timeZone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23'
  }).formatToParts(now).map((p) => [p.type, p.value]));
  return { day: parts.year + '-' + parts.month + '-' + parts.day, hour: Number(parts.hour) };
}

function addDays(day, n) {
  const d = new Date(day + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d;
}

// The day a tip gets its portion, when `ahead` tips are already waiting. Null = queue is full.
export function planDay(ahead, fedToday, now = new Date(), cfg = FEED) {
  const { day, hour } = localNow(now, cfg.timeZone);
  let left = ahead;
  for (let n = 0; n <= cfg.maxDaysAhead; n++) {
    const d = addDays(day, n);
    let room = cfg.feedDays.includes(d.getUTCDay()) ? cfg.portionsPerDay : 0;
    if (n === 0) room = hour >= cfg.lastFeedHour ? 0 : Math.max(0, room - fedToday);
    if (left < room) {
      return n === 0 ? 'today' : n === 1 ? 'tomorrow'
        : d.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'short', day: 'numeric' });
    }
    left -= room;
  }
  return null;
}

// Names go straight onto a public stream, so links and handles are not shown.
export function publicName(raw, isPublic) {
  const name = String(raw ?? '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (isPublic === false || !name || /https?:|www\.|[@/\\<>]|\.[a-z]{2,}\b/i.test(name)) return 'A shrimp fan';
  return Array.from(name).slice(0, 24).join('');
}

export function toCents(amount) {
  const text = String(amount ?? '').trim();
  return /^\d{1,6}(\.\d{1,2})?$/.test(text) ? Math.round(Number(text) * 100) : null;
}

let tablesReady = false;
export async function ensureTables(env) {
  if (tablesReady) return;
  await env.DB.batch(FEEDING_TABLES.map((sql) => env.DB.prepare(sql)));
  tablesReady = true;
}

// Everything the page, the stream alert and admin need to know right now.
export async function readFeed(env, now = new Date()) {
  await ensureTables(env);
  const { day } = localNow(now);
  const [fed, queue, recent, settings] = await env.DB.batch([
    env.DB.prepare('SELECT COUNT(*) AS n FROM feedings WHERE day = ?').bind(day),
    env.DB.prepare("SELECT * FROM tips WHERE status = 'queued' ORDER BY seq"),
    env.DB.prepare(`SELECT f.day, f.slot, f.fed_at, f.tip_seq, t.name, t.source FROM feedings f
                    LEFT JOIN tips t ON t.seq = f.tip_seq ORDER BY f.day DESC, f.slot DESC LIMIT 8`),
    env.DB.prepare('SELECT key, value FROM feed_settings')
  ]);
  const flags = Object.fromEntries(settings.results.map((s) => [s.key, s.value === '1']));
  const fedToday = fed.results[0].n;
  return {
    day, fedToday, queue: queue.results.map((t, i) => ({ ...t, when: planDay(i, fedToday, now) || 'later' })),
    recent: recent.results, paused: !!flags.paused, live: !!flags.live,
    next: planDay(queue.results.length, fedToday, now)
  };
}
