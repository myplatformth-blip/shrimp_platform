// GET  /api/feedback?t=TOKEN : order summary for the feedback page
// POST /api/feedback         : save the customer's rating (one per order, can be updated)
import { json, bad, readJson, cleanText } from '../_lib/shop.js';
import { notifyAdmins, adminUrl } from '../_lib/telegram.js';

async function findOrder(env, token) {
  if (!token || token.length > 64) return null;
  return env.DB
    .prepare('SELECT id, name, product_name, qty, status FROM orders WHERE feedback_token = ?')
    .bind(token)
    .first();
}

export async function onRequestGet({ request, env }) {
  const token = new URL(request.url).searchParams.get('t');
  const order = await findOrder(env, token);
  if (!order) return bad('We could not find that order.', 404);
  const existing = await env.DB.prepare('SELECT rating, all_alive, comment FROM feedback WHERE order_id = ?').bind(order.id).first();
  return json({ name: order.name, item: order.qty + ' × ' + order.product_name, feedback: existing || null });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const body = await readJson(request);
  if (!body) return bad('Invalid request.');
  const order = await findOrder(env, String(body.t ?? ''));
  if (!order) return bad('We could not find that order.', 404);

  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return bad('Please pick 1 to 5 stars.');
  const allAlive = body.allAlive === true ? 1 : body.allAlive === false ? 0 : null;
  const comment = cleanText(body.comment, 1000);

  await env.DB.prepare(
    `INSERT INTO feedback (order_id, rating, all_alive, comment, created_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (order_id) DO UPDATE SET rating = excluded.rating, all_alive = excluded.all_alive,
       comment = excluded.comment, created_at = excluded.created_at`
  ).bind(order.id, rating, allAlive, comment, new Date().toISOString()).run();

  if (rating <= 3 || allAlive === 0) {
    notifyAdmins(context, [
      '⚠️ Feedback needs a reply: order ' + order.id,
      '★'.repeat(rating) + '☆'.repeat(5 - rating) + (allAlive === 0 ? ' · lost some shrimp' : ''),
      order.name + ' · ' + order.qty + ' × ' + order.product_name,
      comment ? '"' + comment + '"' : '',
      adminUrl(request)
    ].filter(Boolean).join('\n'));
  }

  return json({ ok: true });
}
