(function () {
  'use strict';
  const FALLBACK = window.SHOP_CONFIG;
  let C = FALLBACK;      // replaced by live data from /api/shop when available
  let live = false;
  const $ = (sel) => document.querySelector(sel);
  const money = (n) => '$' + n;
  const state = { product: null, qty: 1, method: 'pickup', slot: null, pay: 'later' };

  // Photo for each pack ID; packs added later in admin get the default.
  const PACK_PHOTOS = { p10: 'assets/shell.jpg', p20: 'assets/group.jpg', bundle: 'assets/plants.jpg' };
  const DEFAULT_PHOTO = 'assets/colony.jpg';

  const packs = () => C.products.filter((p) => p.id !== 'gift');
  const product = () => C.products.find((p) => p.id === state.product) || packs()[0];
  const label = (list, id) => (list.find((o) => o.id === id) || list[0]).label;
  // "Pay now by card" only shows when that pack has a Stripe Payment Link.
  const pays = () => C.pays.filter((o) => o.id !== 'card' || (product() && product().paymentLink));
  const totals = () => {
    const sub = product().price * state.qty;
    const fee = state.method === 'delivery' ? C.deliveryFee : 0;
    return { sub, fee, total: sub + fee };
  };

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function pickDefaults() {
    if (!packs().length) return;
    const current = packs().find((p) => p.id === state.product && p.stock > 0);
    state.product = (current || packs().find((p) => p.stock > 0) || packs()[0]).id;
    if (!C.slots.some((s) => s.id === state.slot)) state.slot = C.slots[0].id;
    state.qty = Math.max(1, Math.min(state.qty, product().stock));
  }

  // The gift card has its own page and form. It shows only while cards are left.
  function giftCard(p) {
    const a = el('a', 'card gift-link');
    a.href = '/gift/';
    const photo = el('img', 'photo');
    photo.src = 'assets/closeup.jpg';
    photo.alt = '';
    photo.loading = 'lazy';
    const bottom = el('span', 'bottom');
    bottom.append(el('span', 'price', money(p.price)),
      el('span', 'stock', p.stock + (p.stock === 1 ? ' card left' : ' cards left')));
    a.append(photo, el('span', 'tag', p.tag), el('span', 'name', p.name), el('span', 'desc', p.desc), bottom, el('span', 'cta', 'See the gift'));
    return a;
  }

  function renderProducts() {
    const box = $('#products');
    box.replaceChildren();
    C.products.forEach((p) => {
      if (p.id === 'gift') { if (p.stock > 0) box.append(giftCard(p)); return; }
      const on = p.id === state.product;
      const b = el('button', 'card');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(on));
      b.disabled = p.stock <= 0;
      const photo = el('img', 'photo');
      photo.src = PACK_PHOTOS[p.id] || DEFAULT_PHOTO;
      photo.alt = '';
      photo.loading = 'lazy';
      b.append(photo, el('span', 'tag', p.tag), el('span', 'name', p.name), el('span', 'desc', p.desc));
      const bottom = el('span', 'bottom');
      bottom.append(el('span', 'price', money(p.price)),
        el('span', 'stock', p.stock > 0 ? p.stock + (p.stock === 1 ? ' pack left' : ' packs left') : 'Sold out'));
      b.append(bottom, el('span', 'cta', p.stock <= 0 ? 'Back soon' : on ? 'Selected' : 'Choose this pack'));
      b.addEventListener('click', () => {
        state.product = p.id;
        state.qty = Math.min(state.qty, Math.max(1, p.stock));
        render();
        $('#order').scrollIntoView();
      });
      box.append(b);
    });
  }

  function renderPills(group, list) {
    const box = document.querySelector('[data-group="' + group + '"]');
    box.replaceChildren();
    if (list.length === 1) {   // nothing to choose, so show it as plain text
      box.append(el('span', 'only', list[0].label));
      return;
    }
    list.forEach((o) => {
      const b = el('button', 'pill', o.label);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(state[group] === o.id));
      b.addEventListener('click', () => { state[group] = o.id; render(); });
      box.append(b);
    });
  }

  function renderSummary() {
    const t = totals();
    $('#qty').textContent = state.qty;
    $('#qty-name').textContent = product().name;
    $('#s-title').textContent = state.qty + ' × ' + product().name;
    $('#s-meta').textContent = (state.method === 'delivery' ? 'Delivery' : 'Pickup') + ' · ' + label(C.slots, state.slot);
    $('#s-sub').textContent = money(t.sub);
    $('#s-fee').textContent = t.fee ? money(t.fee) : 'Free';
    $('#s-total').textContent = money(t.total);
    $('#address-field').hidden = state.method !== 'delivery';
    const soldOut = product().stock <= 0;
    $('#submit').disabled = soldOut;
    $('#submit').textContent = soldOut ? 'Sold out' : state.pay === 'card'
      ? 'Pay ' + money(t.total) + ' and reserve'
      : 'Reserve for ' + label(C.slots, state.slot);
  }

  function render() {
    if (!packs().length) {
      $('#products').replaceChildren(el('p', 'sub', 'New shrimp are growing. Check back soon!'));
      $('#order').hidden = true;
      return;
    }
    $('#order').hidden = false;
    if (!pays().some((o) => o.id === state.pay)) state.pay = 'later';
    renderProducts();
    renderPills('method', C.methods);
    renderPills('slot', C.slots);
    renderPills('pay', pays());
    renderSummary();
  }

  async function loadLive() {
    if (!FALLBACK.api) return;
    try {
      const res = await fetch(FALLBACK.api + '/shop', { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      C = await res.json();
      live = true;
      pickDefaults();
      render();
    } catch (e) {
      console.info('Live shop data not available, showing fallback.', e);
    }
  }

  $('#inc').addEventListener('click', () => {
    state.qty = Math.min(state.qty + 1, C.maxPacksPerOrder, Math.max(1, product().stock));
    renderSummary();
  });
  $('#dec').addEventListener('click', () => { state.qty = Math.max(state.qty - 1, 1); renderSummary(); });

  $('#order-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const field = (n) => form.elements.namedItem(n).value.trim();
    const name = field('name');
    const phone = field('phone');
    const address = field('address');
    const err = $('#error');
    const fail = (msg) => { err.textContent = msg; err.hidden = false; };

    if (!name || phone.replace(/\D/g, '').length < 10) return fail('Please add your name and a 10-digit phone number so we can text you.');
    if (state.method === 'delivery' && address.length < 6) return fail('Please add the delivery address.');
    err.hidden = true;

    const t = totals();
    const order = {
      product: state.product, qty: state.qty, method: state.method, slot: state.slot,
      pay: state.pay, name, phone, address
    };

    const btn = $('#submit');
    btn.disabled = true;
    let result = { id: '', total: t.total, paymentLink: product().paymentLink || '' };
    try {
      if (FALLBACK.api) {
        const res = await fetch(FALLBACK.api + '/orders', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(order)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          btn.disabled = false;
          if (res.status === 409) loadLive();
          return fail(data.error || 'Sorry, we could not save your reservation. Please try again or text us.');
        }
        result = data;
      } else {
        console.info('Demo mode, order not saved:', order);
      }
    } catch (e) {
      btn.disabled = false;
      return fail('Sorry, we could not save your reservation. Please try again or text us.');
    }
    btn.disabled = false;

    if (state.pay === 'card' && result.paymentLink) {
      window.location.href = result.paymentLink;
      return;
    }

    $('#done-title').textContent = "You're booked, " + name + '!';
    $('#done-summary').textContent = (result.id ? 'Order ' + result.id + ': ' : '') +
      state.qty + ' × ' + product().name + ', ' +
      (state.method === 'delivery' ? 'delivery' : 'pickup') + ', ' + label(C.slots, state.slot) +
      '. Total ' + money(result.total) + ', pay with Zelle ' + (state.method === 'delivery' ? 'on delivery.' : 'at pickup.');
    $('#form-body').hidden = true;
    $('#done').hidden = false;
    $('#done').scrollIntoView();
    loadLive();
  });

  $('#again').addEventListener('click', () => {
    state.qty = 1;
    $('#order-form').reset();
    $('#done').hidden = true;
    $('#form-body').hidden = false;
    render();
  });

  pickDefaults();
  render();
  loadLive();
})();
