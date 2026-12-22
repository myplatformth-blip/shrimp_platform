// POST /api/kofi : Ko-fi calls this after each payment. Set the same address in Ko-fi > Webhooks,
// and save Ko-fi's verification token as the secret KOFI_TOKEN in Cloudflare.
import { json, bad, cleanText } from '../_lib/shop.js';
import { FEED, ensureTables, publicName, toCents } from '../_lib/feeding.js';

async function sameSecret(a, b) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest('SHA-256', enc.encode(s))));
  const p = new Uint8Array(x), q = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < p.length; i++) diff |= p[i] ^ q[i];
  return diff === 0;
}

export async function onRequestPost({ request, env }) {
  if (!env.KOFI_TOKEN) return bad('Tips are not set up yet: add KOFI_TOKEN.', 503);
  const text = await request.text();
  if (text.length > 50000) return bad('Too large.', 413);
  let tip = null;
  try { tip = JSON.parse(new URLSearchParams(text).get('data')); } catch { /* answered below */ }
  if (!tip || typeof tip !== 'object') return bad('Invalid request.');
  if (!(await sameSecret(String(tip.verification_token ?? ''), env.KOFI_TOKEN))) return bad('Not allowed.', 403);

  // Shop orders and memberships don't claim a portion. Answer 200 so Ko-fi stops resending.
  if (tip.type !== 'Donation') return json({ ok: true, ignored: true });

  const id = cleanText(tip.message_id, 100);
  const cents = toCents(tip.amount);
  if (!id || cents === null) return bad('Missing id or amount.');
  const currency = cleanText(tip.currency, 3).toUpperCase();
  const status = currency === FEED.currency && cents >= FEED.minTipCents ? 'queued' : 'small';

  await ensureTables(env);
  const saved = await env.DB.prepare(
    'INSERT OR IGNORE INTO tips (message_id, created_at, name, message, cents, currency, status) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).bind(id, new Date().toISOString(), publicName(tip.from_name, tip.is_public),
    cleanText(tip.message, 300), cents, currency, status).run();
  return json({ ok: true, duplicate: saved.meta.changes === 0 });
}
