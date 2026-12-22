// Home page carousel: scrolls by itself, and can be swiped, stepped or paused.
(function () {
  'use strict';
  const root = document.getElementById('carousel');
  if (!root) return;
  const track = root.querySelector('.track');
  const slides = Array.from(track.children);
  const total = slides.length;
  const toggle = root.querySelector('[data-act="toggle"]');
  const count = root.querySelector('.count');
  const video = root.querySelector('video');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PHOTO_MS = 5000;
  const VIDEO_MS = 12000;
  const INTRO_MS = 8000;   // first slide carries the headline, so give time to read

  // A copy of the first slide at the end lets the loop keep moving forward.
  const copy = slides[0].cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  const title = copy.querySelector('h1');      // keep a single h1 on the page
  if (title) {
    const p = document.createElement('p');
    p.className = 'h1';
    p.textContent = title.textContent;
    title.replaceWith(p);
  }
  track.append(copy);

  let playing = !calm;
  let held = false;      // pointer over the carousel, or keyboard focus inside it
  let timer = 0;
  let settle = 0;
  let current = 0;

  const position = () => Math.round(track.scrollLeft / track.clientWidth);
  const go = (i, smooth) => track.scrollTo({ left: i * track.clientWidth, behavior: smooth && !calm ? 'smooth' : 'instant' });

  function next() {
    if (position() >= total) go(0, false);
    go(position() + 1, true);
  }
  function prev() {
    if (position() === 0) go(total, false);
    go(position() - 1, true);
  }

  function schedule() {
    clearTimeout(timer);
    if (!playing || held || document.hidden) return;
    timer = setTimeout(next, current === 0 ? INTRO_MS : slides[current].contains(video) ? VIDEO_MS : PHOTO_MS);
  }

  // The host does not support partial downloads, which Safari needs to stream a video,
  // so fetch the whole (small) file and play it from memory.
  let loading;
  function loadVideo() {
    if (!loading) {
      loading = fetch(video.dataset.src)
        .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); })
        .then((b) => { video.src = URL.createObjectURL(b); })
        .catch(() => { loading = null; });   // the poster image stays; try again next time
    }
    return loading;
  }
  function updateVideo() {
    const here = slides[current].contains(video);
    if (here || slides[(current + 1) % total].contains(video)) {
      loadVideo().then(() => {
        if (video.src && playing && slides[current].contains(video)) video.play().catch(() => {});
      });
    }
    if (!here || !playing) video.pause();
  }

  function paint() {
    count.textContent = (current + 1) + ' / ' + total;
    root.classList.toggle('paused', !playing);
    toggle.setAttribute('aria-label', playing ? 'Pause slideshow' : 'Play slideshow');
    updateVideo();
    schedule();
  }

  track.addEventListener('scroll', () => {
    clearTimeout(timer);
    clearTimeout(settle);
    settle = setTimeout(() => {
      if (position() >= total) go(0, false);
      current = position() % total;
      paint();
    }, 120);
  }, { passive: true });

  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'next') next();
    else if (b.dataset.act === 'prev') prev();
    else { playing = !playing; paint(); }
  });
  track.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
  });

  const hold = (v) => () => { held = v; schedule(); };
  root.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hold(true)(); });
  root.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hold(false)(); });
  root.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) hold(true)(); });
  root.addEventListener('focusout', hold(false));
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('resize', () => go(current, false));

  root.querySelector('.controls').hidden = false;
  paint();
})();
