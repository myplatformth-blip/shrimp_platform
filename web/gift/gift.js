// Lucky Shrimp gift page. The card is a normal product with the ID "gift", so stock, orders
// and alerts work as for any pack. Until that product is added in admin, the form stays closed.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const state = { qty: 1, method: 'pickup', slot: null };
  let shop = null;
  let gift = null;

  function pills(box, list, key) {
    box.replaceChildren(...list.map((o) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pill';
      b.textContent = o.label;
      b.setAttribute('aria-pressed', String(state[key] === o.id));
      b.addEventListener('click', () => {
        state[key] = o.id;
        [...box.children].forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        render();
      });
      return b;
    }));
  }

  const total = () => gift.price * state.qty + (state.method === 'delivery' ? shop.deliveryFee : 0);
  const slotLabel = () => shop.slots.find((s) => s.id === state.slot).label;

  function render() {
    $('qty').textContent = state.qty;
    $('g-address-field').hidden = state.method !== 'delivery';
    $('g-total').textContent = '$' + total();
    $('g-submit').textContent = 'Reserve for ' + slotLabel();
  }

  function closed(text) {
    $('gift-stock').textContent = text;
    $('gift-fields').hidden = true;
    $('hero-price').textContent = '';
  }

  async function load() {
    try {
      const res = await fetch('/api/shop', { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      shop = await res.json();
    } catch (e) {
      return closed("We can't show the cards right now. Text us at (818) 960-9642 and we'll reserve one for you.");
    }
    gift = shop.products.find((p) => p.id === 'gift');
    if (!gift) return closed('Gift cards open soon. Text us at (818) 960-9642 to hear first.');
    $('g-total').textContent = '$' + gift.price;
    if (gift.stock <= 0) return closed('All cards are reserved. Text us at (818) 960-9642 to join the list for the next ones.');
    if (!state.slot) state.slot = shop.slots[0].id;
    state.qty = Math.min(state.qty, gift.stock);
    $('hero-price').textContent = '$' + gift.price + ' · ' + gift.stock + ' left';
    $('gift-stock').textContent = gift.stock + (gift.stock === 1 ? ' card left' : ' cards left') + ' at $' + gift.price + ' each.';
    $('gift-fields').hidden = false;
    pills($('method'), shop.methods, 'method');
    pills($('slot'), shop.slots, 'slot');
    render();
  }

  $('inc').addEventListener('click', () => { state.qty = Math.min(state.qty + 1, shop.maxPacksPerOrder, gift.stock); render(); });
  $('dec').addEventListener('click', () => { state.qty = Math.max(state.qty - 1, 1); render(); });

  $('gift-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const name = $('g-name').value.trim();
    const phone = $('g-phone').value.trim();
    const address = $('g-address').value.trim();
    const fail = (msg) => { $('g-error').textContent = msg; $('g-error').hidden = false; };
    if (!name || phone.replace(/\D/g, '').length < 10) return fail('Please add your name and a 10-digit phone number so we can text you.');
    if (state.method === 'delivery' && address.length < 6) return fail('Please add the delivery address.');
    if (!$('g-ok').checked) return fail('Please confirm that they would enjoy keeping shrimp.');
    $('g-error').hidden = true;
    $('g-submit').disabled = true;
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product: 'gift', qty: state.qty, method: state.method, slot: state.slot, pay: 'later', name, phone, address })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 409) await load();
        return fail(data.error || 'Sorry, we could not save your reservation. Please try again or text us.');
      }
      $('g-done-title').textContent = 'Your gift is reserved, ' + name + '!';
      $('g-done-text').textContent = 'Order ' + data.id + ': ' + state.qty + (state.qty === 1 ? ' card' : ' cards') + ', ' +
        slotLabel() + '. Total $' + data.total + ', pay with Zelle when you get the envelope. ' +
        (state.method === 'delivery' ? "We'll text you to confirm the delivery." : "We'll text you the pickup address in East Burbank.");
      $('gift-body').hidden = true;
      $('gift-done').hidden = false;
      $('g-done-title').focus();
    } catch (e) {
      fail('Sorry, we could not save your reservation. Please try again or text us.');
    } finally {
      $('g-submit').disabled = false;
    }
  });

  load();
})();
