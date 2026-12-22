(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  let playing = false;

  function row(a, b) {
    const li = document.createElement('li');
    [a, b].forEach((t) => { const s = document.createElement('span'); s.textContent = t; li.append(s); });
    return li;
  }
  const ago = (iso) => {
    const m = Math.max(0, Math.round((Date.now() - new Date(iso)) / 60000));
    return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.floor(m / 60) + ' h ago'
      : new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  function screen(s) {
    const show = s.live && /^UC[\w-]{22}$/.test(s.channelId);
    if (show === playing) return;
    playing = show;
    const old = $('screen').querySelector('iframe');
    if (old) old.remove();
    $('off').hidden = show;
    if (!show) return;
    const f = document.createElement('iframe');
    f.src = 'https://www.youtube.com/embed/live_stream?channel=' + s.channelId + '&autoplay=1&mute=1&playsinline=1';
    f.title = 'Live video of the shrimp tank';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    $('screen').append(f);
  }

  function render(s) {
    screen(s);
    const claimed = s.queue.filter((t) => t.when === 'today').length;
    const free = Math.max(0, s.portionsPerDay - s.fedToday - claimed);
    $('pips').replaceChildren(...Array.from({ length: s.portionsPerDay }, (_, i) => {
      const p = document.createElement('span');
      p.className = 'pip' + (i < s.fedToday ? ' fed' : i < s.fedToday + claimed ? ' claimed' : '');
      return p;
    }));
    $('pips').setAttribute('aria-label', s.fedToday + ' of ' + s.portionsPerDay + " portions fed today, " + claimed + ' claimed');
    $('left').textContent = s.next === 'today'
      ? free + (free === 1 ? ' portion' : ' portions') + ' left today'
      : s.next ? 'Next free portion: ' + s.next : 'The feeding queue is full';

    const open = !s.paused && s.next && /^https:\/\/ko-fi\.com\//.test(s.kofiUrl);
    $('tip').hidden = !open;
    if (open) {
      $('tip').href = s.kofiUrl;
      $('tip').textContent = 'Tip $' + s.minTip + ' or more to feed them';
    }
    $('note').hidden = false;
    $('note').textContent = s.paused ? 'Tips are paused while we look after the tank.'
      : !s.next ? 'Please come back in a few days.'
      : !s.kofiUrl ? 'Tipping opens soon.'
      : s.next === 'today' ? 'We drop it by hand, on camera when the stream is on.'
      : "Today's food is spoken for. A tip now feeds them " + (s.next === 'tomorrow' ? 'tomorrow.' : 'on ' + s.next + '.');

    $('queue').replaceChildren(...(s.queue.length ? s.queue.slice(0, 8).map((t) => row(t.name, t.when)) : [row('Nobody yet', 'You could be first')]));
    $('recent').replaceChildren(...(s.recent.length ? s.recent.slice(0, 6).map((f) => row(f.name || 'The shop', ago(f.fedAt))) : [row('No feedings yet', '')]));
  }

  async function load() {
    try {
      const res = await fetch('/api/feed');
      if (!res.ok) throw new Error(String(res.status));
      render(await res.json());
    } catch {
      $('left').textContent = "We can't load the feeding list right now. Please try again in a minute.";
      $('tip').hidden = true; // never invite a payment we may not be able to record
    }
  }
  load();
  setInterval(() => { if (!document.hidden) load(); }, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
})();
