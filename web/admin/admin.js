(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const STATUSES = [
    ['new', 'New'], ['confirmed', 'Confirmed'], ['ready', 'Ready'],
    ['picked_up', 'Picked up'], ['no_show', 'No-show'], ['cancelled', 'Cancelled']
  ];
  let pickupAddress = '';

  function el(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v === undefined || v === null || v === false) return;
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k in e && typeof v !== 'string') e[k] = v;
      else e.setAttribute(k, v === true ? '' : v);
    });
    kids.flat().forEach((k) => e.append(k instanceof Node ? k : document.createTextNode(String(k ?? ''))));
    return e;
  }

  async function api(path, opts) {
    const res = await fetch('/api/admin/' + path, {
      ...opts,
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin'
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Request failed (' + res.status + ')');
    return data;
  }

  function showError(err) {
    const box = $('#error');
    box.textContent = err ? String(err.message || err) : '';
    box.hidden = !err;
  }

  function smsLink(phone, body) {
    let digits = String(phone).replace(/\D/g, '');
    if (digits.length === 10) digits = '1' + digits;
    return 'sms:+' + digits + '?&body=' + encodeURIComponent(body);
  }

  const when = (iso) => new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const stars = (n) => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);

  // ---- Summary ----
  async function loadSummary() {
    const s = await api('summary');
    pickupAddress = s.pickupAddress || '';
    $('#st-open').textContent = s.openOrders;
    $('#st-month').textContent = s.monthPickedUp;
    $('#st-rev').textContent = '$' + s.monthRevenue;
    $('#st-rating').textContent = s.avgRating ? s.avgRating.toFixed(1) + ' ★' : '–';
    $('#fb-meta').textContent = s.feedbackCount + ' ratings so far' +
      (s.lossReports ? ', ' + s.lossReports + ' with shrimp lost' : '') + '.';
    const box = $('#feedback');
    box.replaceChildren();
    if (!s.recentFeedback.length) box.append(el('p', { class: 'muted' }, 'No ratings yet. Send the feedback link after each pickup.'));
    s.recentFeedback.forEach((f) => box.append(el('div', { class: 'fb-card' },
      el('div', { class: 'stars', 'aria-label': f.rating + ' of 5 stars' }, stars(f.rating)),
      el('strong', {}, f.name + ' · ' + f.qty + ' × ' + f.product_name),
      el('div', { class: 'muted' }, when(f.created_at) + (f.all_alive === 0 ? ' · Lost some shrimp' : f.all_alive === 1 ? ' · All alive' : '')),
      f.comment ? el('p', {}, f.comment) : ''
    )));
  }

  // ---- Orders ----
  async function saveOrder(id, patch) {
    try {
      showError(null);
      await api('orders', { method: 'PATCH', body: JSON.stringify({ id, ...patch }) });
      await Promise.all([loadOrders(), loadSummary(), loadStock()]);
    } catch (e) { showError(e); }
  }

  function orderCard(o) {
    const first = o.name.split(' ')[0];
    const confirmMsg = 'Hi ' + first + '! Your Buddy here. Your ' + o.qty + ' × ' + o.product_name +
      ' is reserved for ' + o.slot_label + '.' +
      (o.method === 'pickup' && pickupAddress ? ' Pickup address: ' + pickupAddress + '.' : '') +
      ' Order ' + o.id + '. Text back if anything changes.';
    const readyMsg = 'Hi ' + first + ', your ' + (o.product_id === 'gift' ? 'gift envelope is' : 'shrimp are bagged and') + ' ready! See you at ' + o.slot_label + '.';
    const feedbackMsg = 'Thanks for getting shrimp from Your Buddy, ' + first + '! How are they doing? ' +
      'Tell us in 30 seconds: ' + location.origin + '/feedback/?t=' + o.feedback_token;

    const select = el('select', {
      'aria-label': 'Status for order ' + o.id,
      onchange: (e) => saveOrder(o.id, { status: e.target.value })
    }, STATUSES.map(([v, l]) => el('option', { value: v, selected: v === o.status }, l)));

    const notes = el('textarea', { placeholder: 'Private notes (e.g. Zelle received)', 'aria-label': 'Notes' });
    notes.value = o.notes || '';
    notes.addEventListener('change', () => saveOrder(o.id, { notes: notes.value }));

    return el('article', { class: 'order-card' },
      el('div', {},
        el('h3', {}, o.slot_label + ' · ' + o.name),
        el('div', { class: 'meta' }, o.id + ' · booked ' + when(o.created_at))),
      el('div', { class: 'meta' },
        el('strong', {}, o.qty + ' × ' + o.product_name), el('br'),
        (o.method === 'delivery' ? 'Delivery: ' + o.address : 'Pickup'), el('br'),
        '$' + o.total + ' · ' + (o.pay === 'card' ? 'card' : 'Zelle at handoff')),
      el('div', { class: 'meta' },
        el('a', { href: 'tel:' + o.phone }, o.phone), el('br'),
        o.rating ? el('span', { class: o.all_alive === 0 ? 'badge warn' : 'badge' }, stars(o.rating) + (o.all_alive === 0 ? ' · lost shrimp' : '')) : ''),
      el('div', { class: 'actions' },
        select,
        el('a', { class: 'btn btn-sm', href: smsLink(o.phone, confirmMsg) }, 'Text confirmation'),
        el('a', { class: 'btn btn-outline btn-sm', href: smsLink(o.phone, readyMsg) }, 'Text "ready"'),
        o.status === 'picked_up' ? el('a', { class: 'btn btn-outline btn-sm', href: smsLink(o.phone, feedbackMsg) }, 'Text feedback link') : ''),
      notes
    );
  }

  async function loadOrders() {
    const { orders } = await api('orders?view=' + ($('#show-all').checked ? 'all' : 'open'));
    const box = $('#orders');
    box.replaceChildren();
    if (!orders.length) box.append(el('p', { class: 'muted' }, 'No open orders right now.'));
    orders.forEach((o) => box.append(orderCard(o)));
  }

  // ---- Stock ----
  function stockRow(p, isNew) {
    const f = {
      id: el('input', { class: 'w-id', value: p.id || '', 'aria-label': 'ID', readOnly: !isNew }),
      tag: el('input', { class: 'w-sm', value: p.tag || '', 'aria-label': 'Label' }),
      name: el('input', { class: 'w-md', value: p.name || '', 'aria-label': 'Name' }),
      desc: el('input', { class: 'w-lg', value: p.desc || '', 'aria-label': 'Description' }),
      price: el('input', { type: 'number', min: '0', step: '1', value: String(p.price ?? ''), 'aria-label': 'Price' }),
      stock: el('input', { type: 'number', min: '0', step: '1', value: String(p.stock ?? 0), 'aria-label': 'Stock' }),
      sort: el('input', { type: 'number', step: '1', value: String(p.sort ?? 0), 'aria-label': 'Sort order' }),
      active: el('input', { type: 'checkbox', checked: p.active !== false, 'aria-label': 'Visible' }),
      link: el('input', { class: 'w-md', value: p.paymentLink || '', placeholder: 'https://buy.stripe.com/…', 'aria-label': 'Stripe link' })
    };
    const save = el('button', {
      type: 'button', class: 'btn btn-sm',
      onclick: async () => {
        try {
          showError(null);
          await api('products', { method: 'PUT', body: JSON.stringify({
            id: f.id.value, tag: f.tag.value, name: f.name.value, desc: f.desc.value,
            price: Number(f.price.value), stock: Number(f.stock.value), sort: Number(f.sort.value),
            active: f.active.checked, paymentLink: f.link.value
          }) });
          await loadStock();
        } catch (e) { showError(e); }
      }
    }, 'Save');
    return el('tr', {}, Object.values(f).map((input) => el('td', {}, input)), el('td', {}, save));
  }

  async function loadStock() {
    const { products } = await api('products');
    $('#stock-rows').replaceChildren(...products.map((p) => stockRow(p, false)));
    $('#add-gift').hidden = products.some((p) => p.id === 'gift');
  }
  $('#add-pack').addEventListener('click', () => $('#stock-rows').append(stockRow({ active: true }, true)));

  // Fills in a row for the Lucky Shrimp gift card. Nothing is saved until Save is pressed.
  $('#add-gift').addEventListener('click', () => {
    $('#stock-rows').append(stockRow({
      id: 'gift', tag: 'Gift', name: 'Lucky Shrimp gift card',
      desc: 'A red envelope with a card for 10 shrimp and live plants. They collect them when their tank is ready.',
      price: 48, stock: 5, sort: 10, active: true
    }, true));
    $('#add-gift').hidden = true;
  });

  // ---- Tabs and refresh ----
  document.querySelectorAll('[role="tab"]').forEach((t) => t.addEventListener('click', () => {
    document.querySelectorAll('[role="tab"]').forEach((x) => x.setAttribute('aria-selected', String(x === t)));
    ['orders', 'stock', 'feedback', 'feed'].forEach((n) => { $('#tab-' + n).hidden = n !== t.dataset.tab; });
  }));
  $('#show-all').addEventListener('change', () => loadOrders().catch(showError));

  async function loadAll() {
    try {
      showError(null);
      await loadSummary();
      await Promise.all([loadOrders(), loadStock()]);
    } catch (e) { showError(e); }
  }
  $('#refresh').addEventListener('click', loadAll);
  loadAll();
})();
