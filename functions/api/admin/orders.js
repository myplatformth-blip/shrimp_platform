// GET   /api/admin/orders?view=open|all   : orders with feedback, newest first
// PATCH /api/admin/orders                 : { id, status?, notes? }
import { ORDER_STATUSES, json, bad, readJson, cleanText } from '../../_lib/shop.js';

export async function onRequestGet({ request, env }) {
  const view = new URL(request.url).searchParams.get('view') || 'open';
  const where = view === 'all' ? '' : "WHERE o.status IN ('new', 'confirmed', 'ready')";
  const { results } = await env.DB.prepare(
    `SELECT o.*, f.rating, f.all_alive, f.comment AS feedback_comment
       FROM orders o LEFT JOIN feedback f ON f.order_id = o.id
       ${where}
      ORDER BY o.created_at DESC LIMIT 500`
  ).all();
  return json({ orders: results });
}

export async function onRequestPatch({ request, env }) {
  const body = await readJson(request);
  if (!body || !body.id) return bad('Missing order id.');
  const order = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(String(body.id)).first();
  if (!order) return bad('Order not found.', 404);

  const status = body.status ?? order.status;
  if (!ORDER_STATUSES.includes(status)) return bad('Unknown status.');
  const notes = body.notes === undefined ? order.notes : cleanText(body.notes, 1000);

  const wasOpen = !['cancelled', 'no_show'].includes(order.status);
  const isOpen = !['cancelled', 'no_show'].includes(status);
  const stmts = [env.DB.prepare('UPDATE orders SET status = ?, notes = ? WHERE id = ?').bind(status, notes, order.id)];
  // Cancelling or a no-show puts the packs back in stock; reopening takes them out again.
  if (wasOpen && !isOpen) stmts.push(env.DB.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').bind(order.qty, order.product_id));
  if (!wasOpen && isOpen) stmts.push(env.DB.prepare('UPDATE products SET stock = MAX(stock - ?, 0) WHERE id = ?').bind(order.qty, order.product_id));
  await env.DB.batch(stmts);

  return json({ ok: true });
}
