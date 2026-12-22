// GET /api/admin/products : every product, hidden ones too
// PUT /api/admin/products : { id, tag, name, desc, price, stock, active, sort, paymentLink } (creates if new)
import { json, bad, readJson, cleanText, productRow } from '../../_lib/shop.js';

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare('SELECT * FROM products ORDER BY sort, name').all();
  return json({ products: results.map(productRow) });
}

export async function onRequestPut({ request, env }) {
  const b = await readJson(request);
  if (!b) return bad('Invalid request.');
  const id = cleanText(b.id, 40).toLowerCase().replace(/[^a-z0-9-]/g, '-');
  const name = cleanText(b.name, 80);
  const price = Number(b.price);
  const stock = Number(b.stock);
  const sort = Number(b.sort ?? 0);
  const link = cleanText(b.paymentLink, 300);
  if (!id || !name) return bad('Each pack needs an id and a name.');
  if (!Number.isInteger(price) || price < 0 || price > 10000) return bad('Price must be a whole number of dollars.');
  if (!Number.isInteger(stock) || stock < 0 || stock > 10000) return bad('Stock must be a whole number, 0 or more.');
  if (link && !/^https:\/\/(buy\.stripe\.com|checkout\.stripe\.com|square\.link)\//.test(link)) return bad('Payment link must be a Stripe or Square checkout link.');

  await env.DB.prepare(
    `INSERT INTO products (id, tag, name, description, price, stock, sort, active, payment_link)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET tag = excluded.tag, name = excluded.name, description = excluded.description,
       price = excluded.price, stock = excluded.stock, sort = excluded.sort, active = excluded.active,
       payment_link = excluded.payment_link`
  ).bind(id, cleanText(b.tag, 40), name, cleanText(b.desc, 300), price, stock,
    Number.isInteger(sort) ? sort : 0, b.active === false ? 0 : 1, link).run();

  return json({ ok: true, id });
}
