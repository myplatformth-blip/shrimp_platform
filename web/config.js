// Fallback shop settings, used only when the live API (/api/shop) is not reachable,
// e.g. when opening index.html straight from disk. Live products and stock are edited
// on the /admin page; slots and fees live in functions/_lib/shop.js.
window.SHOP_CONFIG = {
  deliveryFee: 5,          // USD, for delivery within 10 miles
  maxPacksPerOrder: 5,

  products: [
    { id: 'p10',    tag: 'Most popular',   name: '10 Blue Dream shrimp',    price: 35, stock: 5,
      desc: 'Mixed sizes, hand-picked for deep blue. A great start for a new colony.',
      paymentLink: '' },   // Stripe Payment Link URL, e.g. https://buy.stripe.com/...
    { id: 'p20',    tag: 'Best value',     name: '20 Blue Dream shrimp',    price: 65, stock: 3,
      desc: 'Double pack for faster colony growth or a bigger tank.',
      paymentLink: '' },
    { id: 'bundle', tag: 'Starter bundle', name: '10 shrimp + live plants', price: 45, stock: 4,
      desc: '10 shrimp plus a cup of the stem plants and moss they were raised on.',
      paymentLink: '' }
  ],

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
  // here and in functions/_lib/shop.js; it then shows for packs that have a Stripe link.
  pays: [
    { id: 'later', label: 'Zelle at pickup or delivery' }
  ],

  // Live API. Set to '' to run in demo mode where nothing is saved.
  api: '/api'
};
