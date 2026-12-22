// GET  /api/admin/feed : queue with amounts and messages
// POST /api/admin/feed : { action, seq? } ; actions are listed in the switch below
import { json, bad, readJson } from '../../_lib/shop.js';
import { FEED, SOURCES, ensureTables, localNow, publicName, readFeed } from '../../_lib/feeding.js';

async function state(env) {
  const s = await readFeed(env);
  const small = await env.DB.prepare("SELECT * FROM tips WHERE status = 'small' ORDER BY seq DESC LIMIT 10").all();
  return json({ ...s, small: small.results, portionsPerDay: FEED.portionsPerDay, minTip: FEED.minTipCents / 100,
    ready: { kofi: !!(FEED.kofiUrl && env.KOFI_TOKEN), youtube: !!FEED.youtubeChannelId } });
}

export const onRequestGet = ({ env }) => state(env);

// Records one dropped portion. The count is checked inside the insert, so two quick
// clicks can never go over the daily limit.
async function drop(env, seq) {
  const { day } = localNow();
  const [added] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO feedings (day, slot, tip_seq, fed_at)
       SELECT ?1, n + 1, ?2, ?3 FROM (SELECT COUNT(*) AS n FROM feedings WHERE day = ?1)
        WHERE n < ?4 AND (?2 IS NULL OR EXISTS (SELECT 1 FROM tips WHERE seq = ?2 AND status = 'queued'))`
    ).bind(day, seq, new Date().toISOString(), FEED.portionsPerDay),
    env.DB.prepare("UPDATE tips SET status = 'fed' WHERE seq = ?1 AND EXISTS (SELECT 1 FROM feedings WHERE tip_seq = ?1)").bind(seq)
  ]);
  return added.meta.changes === 1;
}

export async function onRequestPost({ request, env }) {
  const b = await readJson(request);
  if (!b) return bad('Invalid request.');
  await ensureTables(env);
  const seq = Number(b.seq);
  const needsTip = ['feed', 'remove', 'hide'].includes(b.action);
  if (needsTip && !Number.isInteger(seq)) return bad('Missing tip.');

  switch (b.action) {
    case 'feed':
      if (!(await drop(env, seq))) return bad("Today's food is used up, or this tip was already fed.", 409);
      break;
    case 'finish': { // evening: whatever is left, waiting tips first
      const s = await readFeed(env);
      for (let i = 0; i < FEED.portionsPerDay - s.fedToday; i++) await drop(env, s.queue[i] ? s.queue[i].seq : null);
      break;
    }
    case 'undo': {
      const { day } = localNow();
      const last = await env.DB.prepare('SELECT slot, tip_seq FROM feedings WHERE day = ? ORDER BY slot DESC LIMIT 1').bind(day).first();
      if (!last) return bad('Nothing to undo today.', 409);
      await env.DB.batch([
        env.DB.prepare('DELETE FROM feedings WHERE day = ? AND slot = ?').bind(day, last.slot),
        env.DB.prepare("UPDATE tips SET status = 'queued' WHERE seq = ?").bind(last.tip_seq)
      ]);
      break;
    }
    case 'remove':
      await env.DB.prepare("UPDATE tips SET status = 'removed' WHERE seq = ? AND status = 'queued'").bind(seq).run();
      break;
    case 'hide':
      await env.DB.prepare("UPDATE tips SET name = 'A shrimp fan' WHERE seq = ?").bind(seq).run();
      break;
    case 'paused':
    case 'live':
      await env.DB.prepare('INSERT INTO feed_settings (key, value) VALUES (?1, ?2) ON CONFLICT (key) DO UPDATE SET value = ?2')
        .bind(b.action, b.on === true ? '1' : '0').run();
      break;
    case 'add': // a Super Chat, Bits or gift you saw on another platform
      if (!SOURCES.includes(b.source) || b.source === 'kofi') return bad('Pick YouTube, Twitch or TikTok.');
      await env.DB.prepare("INSERT INTO tips (message_id, created_at, source, name, cents, currency) VALUES (?, ?, ?, ?, 0, 'USD')")
        .bind('manual-' + crypto.randomUUID(), new Date().toISOString(), b.source, publicName(b.name, true)).run();
      break;
    case 'test':
      await env.DB.prepare("INSERT INTO tips (message_id, created_at, name, message, cents, currency) VALUES (?, ?, 'Test tip', 'Not a real payment', 0, 'USD')")
        .bind('test-' + crypto.randomUUID(), new Date().toISOString()).run();
      break;
    default:
      return bad('Unknown action.');
  }
  return state(env);
}
