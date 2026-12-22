// Settings the server trusts. Products and stock live in the database;
// time slots, delivery fee and limits live here.
export const SHOP = {
  deliveryFee: 5,
  maxPacksPerOrder: 5,
  methods: [
    { id: 'pickup',   label: 'Pickup in Burbank (free)' },
    { id: 'delivery', label: 'Delivery within 10 mi (+$5)' }
  ],
  slots: [
    { id: 'sat-am', label: 'Sat 10–12' },
    { id: 'sat-pm', label: 'Sat 2–4' },
    { id: 'sun-am', label: 'Sun 10–12' },
    { id: 'wed-pm', label: 'Wed 6–8 pm' }
  ],
  // Card payment is off for now. To bring it back, add { id: 'card', label: 'Pay now by card' }
  // here and in web/config.js; it then shows for packs that have a Stripe link.
  pays: [
    { id: 'later', label: 'Zelle at pickup or delivery' }
  ]
};

export const ORDER_STATUSES = ['new', 'confirmed', 'ready', 'picked_up', 'no_show', 'cancelled'];

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

export function bad(message, status = 400) {
  return json({ error: message }, status);
}

export async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export function cleanText(value, max) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

export function orderId() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(5));
  return 'YB-' + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

export function productRow(p) {
  return {
    id: p.id, tag: p.tag, name: p.name, desc: p.description,
    price: p.price, stock: p.stock, active: !!p.active, sort: p.sort,
    paymentLink: p.payment_link
  };
}
