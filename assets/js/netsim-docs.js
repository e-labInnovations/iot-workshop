/* Plays netsim stories (slides/netsim.js) on the docs site.
   Markup:  <div class="ns-doc" data-story="http"></div>
            data-story: a protocol story from slides/netsim.js, or a lab/extra story from assets/js/lab-stories.js
            data-snoop="0" hides the "someone on the same Wi-Fi sees" panel
   It starts playing by itself the first time it scrolls into view; Next / Auto / Reset take over from there. */
(function () {
  var $ = function (s, el) { return el.querySelector(s); };
  var $$ = function (s, el) { return [].slice.call(el.querySelectorAll(s)); };

  function player(el) {
    var key = el.getAttribute('data-story');
    var fn = (window.DOC_STORIES || {})[key] || NETSIM.STORIES[key];
    if (!fn) { el.textContent = 'Unknown animation: ' + key; return; }
    var snoop = el.getAttribute('data-snoop') !== '0';
    var opts = { fake: false, insecure: false, intro: 'TLS builds a private, locked tunnel before any data is sent. Set the two switches, then press Next ▶.' };
    el.classList.add('ns');
    if (!snoop) el.classList.add('ns-nosnoop');

    var ui = NETSIM.makeScene(el, {});
    if (!snoop) { var sn = $('.ns-snoop', el); if (sn) sn.remove(); ui.snoop = null; }
    var sim = NETSIM.Sim(el, ui);
    var st = { played: 0, busy: false, auto: false, story: null };

    if (key === 'tls') {
      var tg = document.createElement('div');
      tg.className = 'ns-toggles';
      tg.innerHTML = '<span>Server:</span><button class="btn" type="button" data-fake="0">Real</button><button class="btn" type="button" data-fake="1">Fake (attacker)</button>' +
        '<span class="gap">ESP32 code:</span><button class="btn" type="button" data-ins="0">setCACert(ca_cert.h)</button><button class="btn" type="button" data-ins="1">setInsecure()</button>';
      el.insertBefore(tg, el.firstChild);
      var sync = function () {
        $$('[data-fake]', tg).forEach(function (b) { b.setAttribute('aria-pressed', String((b.getAttribute('data-fake') === '1') === opts.fake)); });
        $$('[data-ins]', tg).forEach(function (b) { b.setAttribute('aria-pressed', String((b.getAttribute('data-ins') === '1') === opts.insecure)); });
      };
      tg.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.hasAttribute('data-fake')) opts.fake = b.getAttribute('data-fake') === '1';
        if (b.hasAttribute('data-ins')) opts.insecure = b.getAttribute('data-ins') === '1';
        sync(); load();
      });
      sync();
    }

    var N = function () { return st.story.steps.length; };
    function buttons() {
      var done = st.played >= N();
      $('[data-act=next]', el).disabled = done || st.busy;
      var a = $('[data-act=auto]', el);
      a.innerHTML = st.auto ? '<i data-lucide="pause"></i>Pause' : '<i data-lucide="play"></i>' + (done ? 'Replay' : 'Auto');
      if (window.lucide) lucide.createIcons({ attrs: { 'aria-hidden': 'true' } });
      if (st.played === 0 && !st.busy) { ui.say.textContent = st.story.intro; ui.count.textContent = N() + ' steps'; }
    }
    function load() {
      st.auto = false; sim.st.gen++;
      st.story = fn(opts);
      sim.build(st.story); sim.clear();
      st.played = 0; st.busy = false;
      buttons();
    }
    function next() {
      if (st.busy || st.played >= N()) return;
      st.busy = true; buttons();
      sim.runStep(st.played, false).then(function () { st.played++; }, function (e) {
        if (e !== NETSIM.CANCEL) console.error(e);
      }).then(function () {
        st.busy = false; buttons();
        if (st.auto) {
          if (st.played < N()) setTimeout(function () { if (st.auto) next(); }, 1400);
          else { st.auto = false; buttons(); }
        }
      });
    }
    function reset() { load(); }
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'next') { st.auto = false; next(); }
      if (act === 'reset') reset();
      if (act === 'auto') {
        if (st.played >= N() && !st.auto) { load(); st.auto = true; buttons(); next(); return; }
        st.auto = !st.auto; buttons(); if (st.auto) next();
      }
    });
    load();

    // play by itself once, the first time it scrolls into view
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (ents) {
        if (ents[0].isIntersecting) { io.disconnect(); if (st.played === 0) { st.auto = true; buttons(); next(); } }
      }, { threshold: 0.6 });
      io.observe(el);
    }
    // positions are in pixels: rebuild if the width changes a lot
    var w = el.offsetWidth;
    window.addEventListener('resize', function () { if (Math.abs(el.offsetWidth - w) > 40) { w = el.offsetWidth; load(); } });
  }

  window.NETSIM_DOCS = { init: function () { $$('.ns-doc', document).forEach(player); } };
})();
