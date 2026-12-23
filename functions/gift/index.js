// GET /gift/: open only while the gift card is visible in admin and has stock.
// Otherwise visitors go to the shop. The redirect is temporary, because cards come back.
export async function onRequestGet({ env, request, next }) {
  let gift;
  try {
    gift = await env.DB.prepare("SELECT stock FROM products WHERE id = 'gift' AND active = 1").first();
  } catch {
    return next(); // the page shows its own message when the shop data can't load
  }
  if (gift && gift.stock > 0) return next();
  return new Response(null, {
    status: 302,
    headers: { Location: new URL('/#shop', request.url).toString(), 'Cache-Control': 'no-store' }
  });
}
