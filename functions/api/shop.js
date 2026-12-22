// GET /api/shop: what the shop page needs (live products and stock, slots, fees).
import { SHOP, json, productRow } from '../_lib/shop.js';

export async function onRequestGet({ env }) {
  const { results } = await env.DB
    .prepare('SELECT * FROM products WHERE active = 1 ORDER BY sort, name')
    .all();
  return json({ ...SHOP, products: results.map(productRow) });
}
