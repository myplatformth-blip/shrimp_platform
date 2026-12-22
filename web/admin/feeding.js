// Feeding tab: drop a portion, then press its button so the page and the stream thank the right person.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const SOURCE = { kofi: 'Ko-fi', youtube: 'YouTube', twitch: 'Twitch', tiktok: 'TikTok' };
  const money = (t) => t.source !== 'kofi' ? SOURCE[t.source] : 'Ko-fi · ' + ( t.cents ? '$' + (t.cents / 100).toFixed(2) + (t.currency === 'USD' ? '' : ' ' + t.currency) : 'No payment');

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function button(cls, text, body) {
    const b = el('button', 'btn btn-sm ' + cls, text);
    b.type = 'button';
    b.addEventListener('click', () => send(body, b));
    return b;
  }

  function card(t, full) {
    const c = el('article', 'order-card');
    const head = el('div');
    head.append(el('h3', '', t.name), el('div', 'meta', money(t) + (t.status === 'small' ? ' · too small or another currency, no portion' : ' · planned ' + t.when)));
    c.append(head);
    if (t.message) c.append(el('div', 'meta', '“' + t.message + '”'));
    if (t.status === 'queued') {
      const a = el('div', 'actions');
      const fed = button('', 'I dropped the food', { action: 'feed', seq: t.seq });
      fed.disabled = full;
      a.append(fed, button('btn-outline', 'Hide name', { action: 'hide', seq: t.seq }), button('btn-outline', 'Remove from queue', { action: 'remove', seq: t.seq }));
      c.append(a);
    }
    return c;
  }

  function render(s) {
    const full = s.fedToday >= s.portionsPerDay;
    $('feed-today').textContent = s.fedToday + ' of ' + s.portionsPerDay + ' portions fed today.' + (full ? ' No more food today.' : '');
    const missing = [!s.ready.kofi && 'Ko-fi', !s.ready.youtube && 'YouTube'].filter(Boolean);
    $('feed-setup').textContent = missing.length ? 'Not connected yet: ' + missing.join(' and ') + '.' : '';
    $('feed-finish').disabled = full;
    $('feed-undo').disabled = s.fedToday === 0;
    $('feed-live').checked = s.live;
    $('feed-paused').checked = s.paused;
    const cards = [...s.queue, ...s.small].map((t) => card(t, full));
    $('feed-queue').replaceChildren(...(cards.length ? cards : [el('p', 'muted', 'No tips are waiting.')]));
  }

  async function call(opts) {
    const res = await fetch('/api/admin/feed', { ...opts, headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Request failed (' + res.status + ')');
    return data;
  }
  const show = (e) => { $('error').textContent = e ? e.message : ''; $('error').hidden = !e; };

  async function send(body, control) {
    if (control) control.disabled = true;
    try { show(null); render(await call({ method: 'POST', body: JSON.stringify(body) })); }
    catch (e) { await load(); show(e); }
  }
  async function load() { try { render(await call()); } catch (e) { show(e); } }

  $('feed-finish').addEventListener('click', () => send({ action: 'finish' }, $('feed-finish')));
  $('feed-undo').addEventListener('click', () => send({ action: 'undo' }, $('feed-undo')));
  $('feed-test').addEventListener('click', () => send({ action: 'test' }).then(() => {}));
  $('feed-add').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('feed-name').value;
    $('feed-name').value = '';
    await send({ action: 'add', source: $('feed-source').value, name }, e.submitter);
    if (e.submitter) e.submitter.disabled = false;
  });
  $('feed-live').addEventListener('change', (e) => send({ action: 'live', on: e.target.checked }));
  $('feed-paused').addEventListener('change', (e) => send({ action: 'paused', on: e.target.checked }));
  const tab = document.querySelector('[data-tab="feed"]');
  tab.addEventListener('click', load);
  $('refresh').addEventListener('click', () => { if (tab.getAttribute('aria-selected') === 'true') load(); });
  setInterval(() => { if (!document.hidden && tab.getAttribute('aria-selected') === 'true') load(); }, 15000);
})();
