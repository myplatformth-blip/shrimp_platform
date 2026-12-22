(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  // /feed/overlay/?for=twitch announces only Twitch and website tips. Twitch does not allow
  // showing activity from other platforms on its stream, so each platform gets its own address.
  const only = new URLSearchParams(location.search).get('for');
  const mine = (t) => !only || t.source === 'kofi' || t.source === only;
  let lastTip = null;       // newest tip already announced; null until the first load
  let seenFed = null;       // feedings already announced
  const waiting = [];
  let busy = false;

  function next() {
    if (busy || !waiting.length) return;
    busy = true;
    const a = waiting.shift();
    $('who').textContent = a.who;
    $('what').textContent = a.what;
    $('alert').classList.add('on');
    setTimeout(() => { $('alert').classList.remove('on'); setTimeout(() => { busy = false; next(); }, 600); }, 7000);
  }

  function render(s) {
    const newest = Math.max(0, ...s.queue.map((t) => t.seq), ...s.recent.map((f) => f.tipSeq || 0));
    if (lastTip !== null) {
      s.queue.filter((t) => t.seq > lastTip && mine(t)).forEach((t) =>
        waiting.push({ who: t.name, what: 'is feeding the shrimp ' + (/^(today|tomorrow|later)$/.test(t.when) ? t.when : 'on ' + t.when) }));
      s.recent.filter((f) => f.name && !seenFed.has(f.id) && mine(f)).reverse().forEach((f) =>
        waiting.push({ who: 'Food is in!', what: 'Thank you, ' + f.name }));
    }
    lastTip = Math.max(lastTip || 0, newest);
    seenFed = new Set(s.recent.map((f) => f.id));
    $('bar').hidden = false;
    $('pips').replaceChildren(...Array.from({ length: s.portionsPerDay }, (_, i) => {
      const p = document.createElement('i');
      if (i < s.fedToday) p.className = 'fed';
      return p;
    }));
    $('next').textContent = s.paused || !s.next ? '' : 'Next free portion: ' + s.next;
    next();
  }

  async function load() {
    try {
      const res = await fetch('/api/feed');
      if (res.ok) render(await res.json());
    } catch { /* keep the last picture on stream and try again */ }
  }
  load();
  setInterval(load, 5000);
})();
