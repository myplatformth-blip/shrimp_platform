(function () {
  'use strict';
  const C = window.SHOP_CONFIG;
  const $ = (sel) => document.querySelector(sel);
  const money = (n) => '$' + n;

  const firstInStock = C.products.find((p) => p.stock > 0) || C.products[0];
  const state = { product: firstInStock.id, qty: 1, method: 'pickup', slot: C.slots[0].id, pay: 'later' };

  const product = () => C.products.find((p) => p.id === state.product);
  const label = (list, id) => list.find((o) => o.id === id).label;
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

  function renderProducts() {
    const box = $('#products');
    box.replaceChildren();
    C.products.forEach((p) => {
      const on = p.id === state.product;
      const b = el('button', 'card');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(on));
      b.disabled = p.stock <= 0;
      b.append(el('span', 'tag', p.tag), el('span', 'name', p.name), el('span', 'desc', p.desc));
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
    $('#submit').textContent = state.pay === 'card'
      ? 'Pay ' + money(t.total) + ' and reserve'
      : 'Reserve for ' + label(C.slots, state.slot);
  }

  function render() {
    renderProducts();
    renderPills('method', C.methods);
    renderPills('slot', C.slots);
    renderPills('pay', C.pays);
    renderSummary();
  }

  $('#inc').addEventListener('click', () => {
    state.qty = Math.min(state.qty + 1, C.maxPacksPerOrder, product().stock);
    renderSummary();
  });
  $('#dec').addEventListener('click', () => { state.qty = Math.max(state.qty - 1, 1); renderSummary(); });

  $('#order-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const name = form.elements.namedItem("name").value.trim();
    const phone = form.elements.namedItem("phone").value.trim();
    const err = $('#error');
    if (!name || phone.replace(/\D/g, '').length < 10) {
      err.textContent = 'Please add your name and a 10-digit phone number so we can text you the pickup spot.';
      err.hidden = false;
      return;
    }
    err.hidden = true;

    const t = totals();
    const order = {
      product: state.product, productName: product().name, qty: state.qty,
      method: state.method, slot: state.slot, slotLabel: label(C.slots, state.slot),
      pay: state.pay, total: t.total, name, phone, createdAt: new Date().toISOString()
    };

    const btn = $('#submit');
    btn.disabled = true;
    try {
      if (C.orderEndpoint) {
        const res = await fetch(C.orderEndpoint, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(order)
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
      } else {
        console.info('Demo mode, order not saved:', order);
      }
    } catch (e) {
      err.textContent = 'Sorry, we could not save your reservation. Please try again or text us.';
      err.hidden = false;
      btn.disabled = false;
      return;
    }
    btn.disabled = false;

    if (state.pay === 'card' && product().paymentLink) {
      window.location.href = product().paymentLink;
      return;
    }

    $('#done-title').textContent = "You're booked, " + name + '!';
    $('#done-summary').textContent = state.qty + ' × ' + product().name + ', ' +
      (state.method === 'delivery' ? 'delivery' : 'pickup') + ', ' + order.slotLabel +
      '. Total ' + money(t.total) + ', ' + (state.pay === 'card' ? 'paid by card' : 'pay at pickup') + '.';
    $('#form-body').hidden = true;
    $('#done').hidden = false;
    $('#done').scrollIntoView();
  });

  $('#again').addEventListener('click', () => {
    state.qty = 1;
    $('#order-form').reset();
    $('#done').hidden = true;
    $('#form-body').hidden = false;
    render();
  });

  render();
})();
