/* Deck engine: scaling, navigation, step reveals, title blocks, widget lifecycle.
   Widgets register with Deck.widget(name, { init(el), enter(el), leave(el) }). */
(() => {
  const DECK_TITLE = 'IoT from scratch';
  const HOSTS = 'Mohammed Ashad & Jemshihas';

  const stage = document.getElementById('stage');
  const slides = [...stage.querySelectorAll('.slide')];
  const bar = document.getElementById('bar');
  const widgets = {};
  const inited = new Set();
  let cur = -1;

  // ---- title block on every slide
  let part = '';
  slides.forEach((s, i) => {
    part = s.dataset.part || part;
    const tb = document.createElement('div');
    tb.className = 'tblock';
    tb.innerHTML = `<div class="part">${part}</div><div>${DECK_TITLE}, ${HOSTS}</div><div>Sheet <b>${i + 1}</b> of ${slides.length}</div>`;
    s.appendChild(tb);
  });

  // ---- scale the 1280x720 stage to the window
  function fit() {
    const k = Math.min(innerWidth / 1280, innerHeight / 720);
    stage.style.transform = `translate(-50%, -50%) scale(${k})`;
  }

  const steps = (s) => [...s.querySelectorAll('.step')];
  // "#12" = sheet 12, "#live" = the slide with id="live"
  const fromHashIdx = () => {
    const k = decodeURIComponent(location.hash.slice(1));
    if (/^\d+$/.test(k)) return parseInt(k, 10) - 1;
    const i = slides.findIndex((s) => s.id === k);
    return i >= 0 ? i : 0;
  };

  function callWidget(s, fn) {
    const name = s.dataset.widget;
    if (!name) return;
    for (const n of name.split(/\s+/)) {
      const w = widgets[n];
      if (!w) continue;
      if (fn === 'enter' && !inited.has(s.id + n)) { inited.add(s.id + n); w.init?.(s); }
      try { w[fn]?.(s); } catch (e) { console.error(n, e); }
    }
  }

  function show(i, { revealAll = false } = {}) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    if (i === cur) return;
    const prev = slides[cur];
    if (prev) { callWidget(prev, 'leave'); prev.classList.remove('active'); }
    slides.forEach((s, j) => s.classList.toggle('past', j < i));
    cur = i;
    const s = slides[cur];
    steps(s).forEach((el) => el.classList.toggle('on', revealAll));
    s.classList.add('active');
    callWidget(s, 'enter');
    bar.style.width = `${((cur + 1) / slides.length) * 100}%`;
    const hash = `#${cur + 1}`;
    if (location.hash !== hash) history.replaceState(null, '', hash);
    document.title = `${s.dataset.title || s.querySelector('h1,h2')?.textContent || 'Slide'} (${cur + 1}/${slides.length})`;
  }

  function next() {
    const hidden = steps(slides[cur]).filter((el) => !el.classList.contains('on'));
    if (hidden.length) { hidden[0].classList.add('on'); slides[cur].dispatchEvent(new CustomEvent('step', { detail: steps(slides[cur]).length - hidden.length + 1 })); return; }
    show(cur + 1);
  }
  function prev() {
    const shown = steps(slides[cur]).filter((el) => el.classList.contains('on'));
    if (shown.length) { shown[shown.length - 1].classList.remove('on'); return; }
    show(cur - 1, { revealAll: true });
  }

  // ---- keyboard
  let gotoBuf = '';
  const gotoEl = document.getElementById('goto');
  const help = document.getElementById('help');
  addEventListener('keydown', (e) => {
    const t = e.target;
    if (t.matches?.('input, textarea, select, [contenteditable]')) { if (e.key === 'Escape') t.blur(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (/^[0-9]$/.test(k)) { gotoBuf += k; gotoEl.textContent = `Go to sheet ${gotoBuf}`; gotoEl.style.display = 'block'; return; }
    if (k === 'Enter' && gotoBuf) { show(parseInt(gotoBuf, 10) - 1); gotoBuf = ''; gotoEl.style.display = 'none'; return; }
    if (k === 'Escape') { gotoBuf = ''; gotoEl.style.display = 'none'; help.classList.remove('show'); return; }
    if (t.matches?.('button') && (k === ' ' || k === 'Enter')) return; // let buttons work
    if (['ArrowRight', 'PageDown', ' ', 'ArrowDown'].includes(k)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'PageUp', 'ArrowUp'].includes(k)) { e.preventDefault(); prev(); }
    else if (k === 'Home') show(0);
    else if (k === 'End') show(slides.length - 1);
    else if (k === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
    else if (k === '?') help.classList.toggle('show');
  });

  // ---- touch: horizontal swipe on empty areas
  let x0 = null, y0 = null;
  addEventListener('touchstart', (e) => {
    if (e.target.closest('button, input, select, a, .no-swipe')) { x0 = null; return; }
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
  }, { passive: true });
  addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) (dx < 0 ? next : prev)();
    x0 = null;
  });

  document.getElementById('prevBtn').addEventListener('click', prev);
  document.getElementById('nextBtn').addEventListener('click', next);
  document.getElementById('helpBtn').addEventListener('click', () => help.classList.toggle('show'));
  help.addEventListener('click', (e) => { if (e.target === help) help.classList.remove('show'); });

  addEventListener('resize', fit);
  addEventListener('hashchange', () => show(fromHashIdx(), { revealAll: true }));

  window.Deck = {
    widget(name, def) { widgets[name] = def; },
    get current() { return slides[cur]; },
    start() {
      slides.forEach((s, i) => { if (!s.id) s.id = `s${i + 1}`; });
      if (window.lucide) window.lucide.createIcons({ attrs: { 'aria-hidden': 'true' } });
      fit();
      document.body.classList.add('instant');
      show(fromHashIdx(), { revealAll: !!location.hash && location.hash !== '#1' });
      requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('instant')));
    },
  };
})();
