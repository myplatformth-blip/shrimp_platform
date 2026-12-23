// POST /api/orders: save a reservation and take the packs out of stock.
import { SHOP, json, bad, readJson, cleanText, orderId } from '../_lib/shop.js';
import { notifyAdmins, adminUrl } from '../_lib/telegram.js';

export async function onRequestPost(context) {
  const { request, env } = context;
  const body = await readJson(request);
  if (!body) return bad('Invalid request.');

  const qty = Number(body.qty);
  const name = cleanText(body.name, 60);
  const phone = cleanText(body.phone, 30);
  const digits = phone.replace(/\D/g, '');
  const address = cleanText(body.address, 200);
  const method = SHOP.methods.find((m) => m.id === body.method);
  const slot = SHOP.slots.find((s) => s.id === body.slot);
  const pay = SHOP.pays.find((p) => p.id === body.pay);

  if (!Number.isInteger(qty) || qty < 1 || qty > SHOP.maxPacksPerOrder) return bad('Pick between 1 and ' + SHOP.maxPacksPerOrder + ' packs.');
  if (!name) return bad('Please add your name.');
  if (digits.length < 10 || digits.length > 11) return bad('Please add a 10-digit phone number.');
  if (!method || !slot || !pay) return bad('Please choose pickup or delivery, a time and a payment option.');
  if (method.id === 'delivery' && address.length < 6) return bad('Please add a delivery address.');

  const product = await env.DB
    .prepare('SELECT * FROM products WHERE id = ? AND active = 1')
    .bind(String(body.product ?? ''))
    .first();
  if (!product) return bad('That pack is no longer available.', 409);

  // Take stock first; the WHERE clause makes this safe if two people order at once.
  const taken = await env.DB
    .prepare('UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?')
    .bind(qty, product.id, qty)
    .run();
  if (!taken.meta || taken.meta.changes !== 1) {
    return bad(product.stock > 0 ? 'Only ' + product.stock + ' of that pack left.' : 'That pack just sold out.', 409);
  }

  const fee = method.id === 'delivery' ? SHOP.deliveryFee : 0;
  const order = {
    id: orderId(),
    created_at: new Date().toISOString(),
    total: product.price * qty + fee,
    feedback_token: crypto.randomUUID()
  };

  try {
    await env.DB.prepare(
      `INSERT INTO orders (id, created_at, product_id, product_name, qty, method, slot, slot_label,
        pay, total, name, phone, address, feedback_token)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(order.id, order.created_at, product.id, product.name, qty, method.id, slot.id, slot.label,
      pay.id, order.total, name, phone, method.id === 'delivery' ? address : '', order.feedback_token).run();
  } catch (err) {
    await env.DB.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').bind(qty, product.id).run();
    throw err;
  }

  const left = product.stock - qty;
  notifyAdmins(context, [
    '🦐 New order ' + order.id,
    qty + ' × ' + product.name + ' · $' + order.total,
    (method.id === 'delivery' ? 'Delivery: ' + address : 'Pickup') + ' · ' + slot.label,
    name + ' · ' + phone,
    'Pay: ' + pay.label,
    left <= 1 ? '⚠️ ' + (left <= 0 ? 'Now sold out: ' : 'Only 1 left: ') + product.name : '',
    adminUrl(request)
  ].filter(Boolean).join('\n'));

  return json({
    id: order.id,
    total: order.total,
    paymentLink: pay.id === 'card' ? product.payment_link || '' : ''
  }, 201);
}
