/* Interactive widgets for the IoT deck. Each one is scoped to its slide element. */
(() => {
  const $ = (sel, el) => el.querySelector(sel);
  const $$ = (sel, el) => [...el.querySelectorAll(sel)];
  const icons = () => window.lucide?.createIcons({ attrs: { 'aria-hidden': 'true' } });
  const press = (btns, active) => btns.forEach((b) => b.setAttribute('aria-pressed', String(b === active)));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // scale factor of the stage (DOM rects are scaled, layout px are not)
  const scaleOf = (el) => el.getBoundingClientRect().width / el.offsetWidth || 1;

  /* ------------------------------------------------------------ IoT loop */
  Deck.widget('loop', {
    enter(s) {
      const nodes = $$('.ln', s); let i = 0;
      nodes.forEach((n) => n.classList.remove('hot'));
      s._t = setInterval(() => { nodes.forEach((n, j) => n.classList.toggle('hot', j === i)); i = (i + 1) % nodes.length; }, 1300);
    },
    leave(s) { clearInterval(s._t); },
  });

  /* ------------------------------------------------------------ flip cards */
  Deck.widget('flip', { init(s) { $$('.flip', s).forEach((f) => f.addEventListener('click', () => f.classList.toggle('open'))); } });

  /* ------------------------------------------------------------ boards explorer */
  const BOARDS = {
    uno: { name: 'Arduino Uno R3', img: 'arduino-uno', chip: 'ATmega328P, 8-bit, 16 MHz', ram: '2 KB', flash: '32 KB', radio: null, price: '₹350 to 700',
      best: 'Learning electronics. Simple and tough, but no Wi-Fi, and 2 KB of RAM fills up fast.' },
    esp8266: { name: 'NodeMCU (ESP8266)', img: 'nodemcu-esp8266', chip: 'Tensilica L106, 80/160 MHz', ram: '~80 KB', flash: '4 MB', radio: 'Wi-Fi', price: '₹250 to 350',
      best: 'Cheap Wi-Fi projects. The older sibling of the ESP32: one core, one analog pin, no Bluetooth.' },
    esp32: { name: 'ESP32 DevKit', img: 'esp32-devkit', chip: 'Dual-core Xtensa LX6, 240 MHz', ram: '520 KB', flash: '4 MB', radio: 'Wi-Fi + Bluetooth/BLE', price: '₹350 to 450',
      best: 'Connected devices. Two fast cores, Wi-Fi and Bluetooth built in, many pins, Arduino-compatible. Today\'s board.' },
    pico: { name: 'Raspberry Pi Pico W', img: 'pico-w', chip: 'RP2040, dual Cortex-M0+, 133 MHz', ram: '264 KB', flash: '2 MB', radio: 'Wi-Fi + BLE', price: '₹600 to 700',
      best: 'MicroPython and precise I/O (PIO). Great board; smaller community for IoT libraries than ESP32.' },
    stm32: { name: 'STM32 "Blue Pill"', img: 'stm32-bluepill', chip: 'STM32F103, Cortex-M3, 72 MHz', ram: '20 KB', flash: '64 KB', radio: null, price: '₹250 to 400',
      best: 'Industry-style embedded work (registers, HAL, RTOS). Needs an extra module for any wireless.' },
    rpi: { name: 'Raspberry Pi 4', img: 'raspberry-pi-4', chip: 'Quad Cortex-A72, 1.5 GHz (Linux)', ram: '1 to 8 GB', flash: 'microSD', radio: 'Wi-Fi + BT + Ethernet', price: '₹4,500+',
      best: 'Not a microcontroller: a full Linux computer. Use it as a gateway, camera box or Node-RED server, not on every sensor.' },
  };
  Deck.widget('boards', {
    init(s) {
      const btns = $$('.board', s), out = $('.board-detail', s);
      const pick = (b) => {
        press(btns, b); const d = BOARDS[b.dataset.k];
        out.innerHTML = `<h3>${d.name}</h3><dl class="spec">
          <dt>Processor</dt><dd>${d.chip}</dd><dt>RAM</dt><dd>${d.ram}</dd><dt>Storage</dt><dd>${d.flash}</dd>
          <dt>Wireless</dt><dd>${d.radio ? `<span class="pill">${d.radio}</span>` : '<span class="pill no">none</span>'}</dd>
          <dt>Price (India)</dt><dd>${d.price}</dd></dl><p class="tagline">${d.best}</p>`;
      };
      btns.forEach((b) => b.addEventListener('click', () => pick(b)));
      pick(btns.find((b) => b.dataset.k === 'esp32'));
    },
  });

  /* ------------------------------------------------------------ photo hotspots */
  Deck.widget('hotspots', {
    init(s) {
      const hs = $$('.hs', s), out = $('.hs-detail', s);
      const pick = (h) => { press(hs, h); out.innerHTML = `<h3>${h.dataset.title}</h3><p class="small">${h.dataset.text}</p>`; };
      hs.forEach((h) => h.addEventListener('click', () => pick(h)));
      pick(hs[0]);
    },
  });

  /* ------------------------------------------------------------ Arduino simulator */
  const CODE = [
    '<span class="k">const int</span> LED = <span class="n">2</span>;',
    '',
    '<span class="k">void</span> <span class="f">setup</span>() {',
    '  <span class="f">pinMode</span>(LED, OUTPUT);',
    '  Serial.<span class="f">begin</span>(<span class="n">115200</span>);',
    '  Serial.<span class="f">println</span>(<span class="s">"Hello!"</span>);',
    '}',
    '',
    '<span class="k">void</span> <span class="f">loop</span>() {',
    '  <span class="f">digitalWrite</span>(LED, HIGH);',
    '  Serial.<span class="f">println</span>(<span class="s">"ON"</span>);',
    '  <span class="f">delay</span>(<span class="n">1000</span>);',
    '  <span class="f">digitalWrite</span>(LED, LOW);',
    '  Serial.<span class="f">println</span>(<span class="s">"OFF"</span>);',
    '  <span class="f">delay</span>(<span class="n">1000</span>);',
    '}',
  ];
  const OPS = [
    { l: 1, ph: 'start', note: 'Global variables are created first: LED means pin 2.' },
    { l: 3, ph: 'setup', note: 'Power on or reset: <b>setup()</b> starts. It runs exactly once.' },
    { l: 4, ph: 'setup', note: 'Pin 2 becomes an <b>output</b>, so we can switch it on and off.' },
    { l: 5, ph: 'setup', note: 'Start the serial link to the laptop at 115200 bits per second.' },
    { l: 6, ph: 'setup', note: 'Send a line to the Serial Monitor.', print: 'Hello!' },
    { l: 7, ph: 'setup', note: '<b>setup()</b> is finished. It will never run again.' },
    { l: 9, ph: 'loop', note: '<b>loop()</b> starts. When it ends, it starts again, forever.', loopStart: true },
    { l: 10, ph: 'loop', note: 'Pin 2 goes HIGH (3.3 V): the LED turns <b>on</b>.', led: true },
    { l: 11, ph: 'loop', note: 'Report it on the Serial Monitor.', print: 'ON' },
    { l: 12, ph: 'loop', note: '<b>delay(1000)</b>: wait 1000 ms. The chip does nothing else meanwhile.', ms: 1000 },
    { l: 13, ph: 'loop', note: 'Pin 2 goes LOW (0 V): the LED turns <b>off</b>.', led: false },
    { l: 14, ph: 'loop', note: 'Report it.', print: 'OFF' },
    { l: 15, ph: 'loop', note: 'Wait another second.', ms: 1000 },
    { l: 16, ph: 'loop', note: 'End of <b>loop()</b>: jump back to the top of loop().' },
  ];
  Deck.widget('arduino', {
    init(s) {
      const code = $('.code', s);
      code.innerHTML = CODE.map((c, i) => `<div class="ln" data-l="${i + 1}"><i>${i + 1}</i><span>${c || '&nbsp;'}</span></div>`).join('');
      const st = s._sim = { pc: 0, round: 0, millis: 0, running: false, speed: 1, timer: null, raf: null };
      const lines = $$('.ln', code), led = $('.mcu .led', s), serial = $('.serial .out', s), note = $('.note-text', s);
      const tag = $('.phase .tag', s), round = $('.round', s), mil = $('.millis', s), bar = $('.delaybar > div', s);
      const runBtn = $('[data-act=run]', s);

      const render = (op) => {
        lines.forEach((ln) => ln.classList.toggle('cur', +ln.dataset.l === op.l));
        tag.className = `tag ${op.ph}`; tag.textContent = op.ph === 'loop' ? 'inside loop()' : op.ph === 'setup' ? 'inside setup()' : 'starting';
        round.textContent = st.round ? `Loop round ${st.round}` : 'Loop round 0';
        mil.textContent = `millis() = ${st.millis}`;
        note.innerHTML = op.note;
      };
      const print = (t) => {
        const d = document.createElement('div'); d.textContent = t; serial.appendChild(d);
        while (serial.children.length > 6) serial.firstChild.remove();
      };
      const exec = (op) => {
        if (op.loopStart) st.round++;
        if ('led' in op) led.classList.toggle('on', op.led);
        if (op.print) print(op.print);
        if (op.l === 7) lines.slice(2, 7).forEach((ln) => ln.classList.add('done-once'));
        st.millis += op.ms || 1;
        render(op);
      };
      const advance = () => { st.pc = st.pc + 1 >= OPS.length ? OPS.findIndex((o) => o.loopStart) : st.pc + 1; };

      const tick = () => {
        const op = OPS[st.pc];
        exec(op);
        const wait = op.ms ? op.ms / st.speed : 700 / st.speed;
        if (op.ms) {
          const t0 = performance.now();
          const anim = (now) => { const p = Math.min(1, (now - t0) / wait); bar.style.width = `${p * 100}%`; if (p < 1 && st.running) st.raf = requestAnimationFrame(anim); };
          st.raf = requestAnimationFrame(anim);
        } else bar.style.width = '0';
        advance();
        if (st.running) st.timer = setTimeout(tick, wait);
      };
      const stop = () => { st.running = false; clearTimeout(st.timer); cancelAnimationFrame(st.raf); runBtn.innerHTML = '<i data-lucide="play"></i> Run'; icons(); };
      st.stop = stop;
      const reset = () => {
        stop(); Object.assign(st, { pc: 0, round: 0, millis: 0 }); led.classList.remove('on'); serial.innerHTML = ''; bar.style.width = '0';
        lines.forEach((ln) => ln.classList.remove('cur', 'done-once')); note.innerHTML = 'Press <b>Run</b> or <b>Step</b> to power on the board.';
        tag.className = 'tag'; tag.textContent = 'powered off'; round.textContent = 'Loop round 0'; mil.textContent = 'millis() = 0';
      };
      runBtn.addEventListener('click', () => {
        if (st.running) return stop();
        st.running = true; runBtn.innerHTML = '<i data-lucide="pause"></i> Pause'; icons(); tick();
      });
      $('[data-act=step]', s).addEventListener('click', () => { stop(); tick(); });
      $('[data-act=reset]', s).addEventListener('click', reset);
      const spBtns = $$('[data-speed]', s);
      spBtns.forEach((b) => b.addEventListener('click', () => { st.speed = +b.dataset.speed; press(spBtns, b); }));
      press(spBtns, spBtns[0]);
      reset();
    },
    leave(s) { s._sim?.stop(); },
  });

  /* ------------------------------------------------------------ delay() vs millis() */
  Deck.widget('delaymillis', {
    init(s) {
      const A = $('.dm-delay', s), B = $('.dm-millis', s);
      const st = s._dm = { t0: performance.now(), a: { hit: 0, n: 0 }, b: { hit: 0, n: 0 }, pending: [] };
      const score = (el, o) => { $('.score', el).innerHTML = `${o.hit}<small> of ${o.n} presses seen</small>`; };
      const flash = (el, ok) => { el.classList.remove('flash', 'miss'); void el.offsetWidth; el.classList.add('flash'); if (!ok) el.classList.add('miss'); };
      st.frame = () => {
        const t = (performance.now() - st.t0) % 2000;
        const on = t < 1000;
        $('.bigled', A).classList.toggle('on', on); $('.bigled', B).classList.toggle('on', on);
        const reading = t > 1880;
        const sa = $('.state', A); sa.className = `state ${reading ? 'free' : 'block'}`;
        sa.textContent = reading ? 'digitalRead(BUTTON)  ← checking now' : `stuck in delay(1000)… ${on ? 'LED on' : 'LED off'}`;
        // resolve pending presses for the delay() version
        const now = performance.now();
        st.pending = st.pending.filter((p) => {
          if (reading && now - p <= 300) { st.a.hit++; score(A, st.a); flash(A, true); return false; }
          if (now - p > 300) { score(A, st.a); flash(A, false); return false; }
          return true;
        });
        st.raf = requestAnimationFrame(st.frame);
      };
      $('[data-act=press]', s).addEventListener('click', () => {
        st.a.n++; st.b.n++; st.b.hit++; st.pending.push(performance.now());
        score(B, st.b); flash(B, true); score(A, st.a);
      });
      $('[data-act=reset]', s).addEventListener('click', () => { st.a = { hit: 0, n: 0 }; st.b = { hit: 0, n: 0 }; score(A, st.a); score(B, st.b); });
      score(A, st.a); score(B, st.b);
    },
    enter(s) { s._dm.t0 = performance.now(); s._dm.raf = requestAnimationFrame(s._dm.frame); },
    leave(s) { cancelAnimationFrame(s._dm.raf); },
  });

  /* ------------------------------------------------------------ LDR voltage divider */
  Deck.widget('ldr', {
    init(s) {
      const r = $('input[type=range]', s);
      const upd = () => {
        const x = +r.value;
        const R = 200000 * Math.pow(1 / 200, x / 100);               // 200 kΩ dark … 1 kΩ bright
        const V = 3.3 * 10000 / (R + 10000);
        const adc = Math.round(V / 3.3 * 4095), pct = Math.round(adc / 4095 * 100);
        $('.r-val', s).textContent = R >= 1000 ? `${(R / 1000).toFixed(R < 10000 ? 1 : 0)} kΩ` : `${Math.round(R)} Ω`;
        $('.v-val', s).textContent = `${V.toFixed(2)} V`;
        $('.adc-val', s).textContent = adc;
        $('.pct-val', s).textContent = `${pct} %`;
        $('.meter > div', s).style.width = `${pct}%`;
        $('.sunicon', s).style.opacity = 0.2 + x / 125;
      };
      r.addEventListener('input', upd); upd();
    },
  });

  /* ------------------------------------------------------------ HTTP polling vs MQTT push */
  Deck.widget('race', {
    init(s) {
      const H = $('.lane-http', s), M = $('.lane-mqtt', s);
      const st = s._race = { poll: 3000, pk: [], http: { req: 0, bytes: 0, lat: null, queue: [] }, mqtt: { bytes: 0, lat: null }, timers: [] };
      const TRAVEL = 650;
      const packet = (lane, from, label, cls, done) => {
        const w = $('.wire', lane); const el = document.createElement('div');
        el.className = `p ${cls || ''}`; el.textContent = label; w.appendChild(el);
        st.pk.push({ el, from, t0: performance.now(), done });
      };
      const fmtB = (b) => b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : b > 1e3 ? `${(b / 1e3).toFixed(1)} KB` : `${b} B`;
      const stats = () => {
        const perDay = (86400000 / st.poll) * 420;
        $('.stats', H).innerHTML = `requests <b>${st.http.req}</b><br>data <b>${fmtB(st.http.bytes)}</b><br>last delay <b>${st.http.lat == null ? '–' : (st.http.lat / 1000).toFixed(1) + ' s'}</b><br><span class="tiny">idle cost ≈ ${fmtB(perDay)}/day</span>`;
        $('.stats', M).innerHTML = `connections <b>1</b><br>data <b>${fmtB(st.mqtt.bytes)}</b><br>last delay <b>${st.mqtt.lat == null ? '–' : (st.mqtt.lat / 1000).toFixed(1) + ' s'}</b><br><span class="tiny">idle cost ≈ 6 KB/day</span>`;
        $('.q', H).classList.toggle('show', st.http.queue.length > 0);
        $('.q', H).textContent = `${st.http.queue.length} waiting`;
      };
      const poll = () => {
        st.http.req++; st.http.bytes += 250; stats();
        packet(H, 0, 'GET /cmd?', '', () => {
          if (st.http.queue.length) {
            const t = st.http.queue.shift(); st.http.bytes += 190; stats();
            packet(H, 1, 'LED ON', 'cmd', () => { st.http.lat = performance.now() - t; stats(); });
          } else { st.http.bytes += 170; stats(); packet(H, 1, '204 none', 'waste'); }
        });
      };
      const ping = () => { st.mqtt.bytes += 4; stats(); packet(M, 0, 'ping', 'ping', () => packet(M, 1, 'pong', 'ping')); };
      st.frame = (now) => {
        st.pk = st.pk.filter((p) => {
          const k = Math.min(1, (now - p.t0) / TRAVEL);
          p.el.style.left = `${(p.from ? 1 - k : k) * 100}%`;
          if (k >= 1) { p.el.remove(); p.done?.(); return false; }
          return true;
        });
        st.raf = requestAnimationFrame(st.frame);
      };
      st.start = () => {
        st.timers.forEach(clearInterval);
        st.timers = [setInterval(poll, st.poll), setInterval(ping, 8000)];
        st.raf = requestAnimationFrame(st.frame);
      };
      st.stop = () => { st.timers.forEach(clearInterval); cancelAnimationFrame(st.raf); st.pk.forEach((p) => p.el.remove()); st.pk = []; };
      $('[data-act=cmd]', s).addEventListener('click', () => {
        const t = performance.now();
        st.http.queue.push(t); stats();
        st.mqtt.bytes += 20; stats();
        packet(M, 1, 'LED ON', 'cmd', () => { st.mqtt.lat = performance.now() - t; stats(); });
      });
      const pb = $$('[data-poll]', s);
      pb.forEach((b) => b.addEventListener('click', () => { st.poll = +b.dataset.poll; press(pb, b); st.stop(); st.start(); stats(); }));
      press(pb, pb.find((b) => +b.dataset.poll === st.poll));
      $('[data-act=reset]', s).addEventListener('click', () => { Object.assign(st, { http: { req: 0, bytes: 0, lat: null, queue: [] }, mqtt: { bytes: 0, lat: null } }); stats(); });
      stats();
    },
    enter(s) { s._race.start(); },
    leave(s) { s._race.stop(); },
  });

  /* ------------------------------------------------------------ pub/sub sandbox */
  const match = (filter, topic) => {
    const f = filter.trim().split('/'), t = topic.split('/');
    for (let i = 0; i < f.length; i++) {
      if (f[i] === '#') return i === f.length - 1;
      if (i >= t.length) return false;
      if (f[i] !== '+' && f[i] !== t[i]) return false;
    }
    return f.length === t.length;
  };
  Deck.widget('pubsub', {
    init(s) {
      const ps = $('.ps', s), svg = $('svg.links', s), hub = $('.hub', s);
      const subs = $$('.sub', s), err = $('.ps-err', s);
      const topicIn = $('.pub-topic', s), payIn = $('.pub-payload', s);
      const center = (el, side) => {
        const k = scaleOf(ps), pr = ps.getBoundingClientRect(), r = el.getBoundingClientRect();
        const x = side === 'r' ? r.right : side === 'l' ? r.left : (r.left + r.right) / 2;
        return [(x - pr.left) / k, ((r.top + r.bottom) / 2 - pr.top) / k];
      };
      const fly = (a, b, cls, ms = 450) => new Promise((res) => {
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('r', 9); c.setAttribute('class', `dotp ${cls || ''}`); svg.appendChild(c);
        const t0 = performance.now();
        const step = (now) => {
          const k = Math.min(1, (now - t0) / ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          c.setAttribute('cx', a[0] + (b[0] - a[0]) * e); c.setAttribute('cy', a[1] + (b[1] - a[1]) * e);
          if (k < 1) requestAnimationFrame(step); else { c.remove(); res(); }
        };
        requestAnimationFrame(step);
      });
      const publish = async (srcCard, topic, payload) => {
        err.textContent = '';
        if (!topic || /[+#]/.test(topic)) { err.textContent = 'Publish topics can\'t contain + or #. Wildcards are only for subscribing.'; return; }
        subs.forEach((c) => c.classList.remove('hit', 'miss'));
        srcCard.classList.add('hit'); setTimeout(() => srcCard.classList.remove('hit'), 600);
        await fly(center(srcCard, 'r'), center(hub));
        const filterOf = (c) => { const i = c.querySelector('input'); return i ? i.value : c.querySelector('.flt').textContent; };
        const hits = subs.filter((c) => match(filterOf(c), topic));
        subs.forEach((c) => { if (!hits.includes(c)) c.classList.add('miss'); });
        await Promise.all(hits.map((c) => fly(center(hub), center(c, 'l')).then(() => {
          c.classList.add('hit'); $('.last', c).textContent = `${topic}: ${payload}`;
        })));
        setTimeout(() => subs.forEach((c) => c.classList.remove('miss')), 1600);
      };
      $$('[data-pub]', s).forEach((b) => b.addEventListener('click', () => {
        const [src, topic, payload] = b.dataset.pub.split('|');
        topicIn.value = topic; payIn.value = payload;
        publish($(`[data-src=${src}]`, s), topic, payload);
      }));
      $('.pub-go', s).addEventListener('click', () => publish($('[data-src=you]', s), topicIn.value.trim(), payIn.value));
      [topicIn, payIn].forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') $('.pub-go', s).click(); }));
    },
  });

  /* ------------------------------------------------------------ Last Will + retained */
  Deck.widget('lwt', {
    init(s) {
      const dev = $('.n-dev', s), link = $('.l-dev', s), pill = $('.n-dash .status-pill', s), cnt = $('.count', s), late = $('.n-late', s);
      const st = s._lwt = { online: true, retained: 'online', timer: null };
      const setPill = (el, v) => { el.className = `status-pill ${v}`; el.textContent = v === 'wait' ? 'online?' : v; };
      const unplug = $('[data-act=unplug]', s), plug = $('[data-act=plug]', s);
      unplug.addEventListener('click', () => {
        if (!st.online) return;
        st.online = false; dev.classList.add('dead'); link.classList.add('cut'); setPill(pill, 'wait');
        let left = 45;
        cnt.textContent = `Broker heard nothing… waiting ${left} s (1.5 × keep-alive)`;
        st.timer = setInterval(() => {
          left -= 3;
          if (left > 0) { cnt.textContent = `Broker heard nothing… waiting ${left} s (1.5 × keep-alive)`; return; }
          clearInterval(st.timer); st.retained = 'offline'; setPill(pill, 'offline');
          cnt.textContent = 'Broker published the Last Will: status = offline (retained)';
        }, 200);
      });
      plug.addEventListener('click', () => {
        clearInterval(st.timer); st.online = true; dev.classList.remove('dead'); link.classList.remove('cut');
        st.retained = 'online'; setPill(pill, 'online'); cnt.textContent = 'Device reconnected and published status = online (retained)';
      });
      $('[data-act=join]', s).addEventListener('click', () => {
        late.classList.remove('dead'); setPill($('.status-pill', late), st.retained);
        $('.count', late).textContent = 'Got the retained status instantly';
      });
    },
    leave(s) { clearInterval(s._lwt?.timer); },
  });

  /* ------------------------------------------------------------ live MQTT over WebSocket */
  Deck.widget('livemqtt', {
    init(s) {
      const log = $('.log', s), conn = $('.conn', s);
      const st = s._live = { client: null };
      const line = (html, cls) => { const d = document.createElement('div'); d.className = cls || ''; d.innerHTML = html; log.appendChild(d); while (log.children.length > 14) log.firstChild.remove(); };
      const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
      const setConn = (ok, text) => { conn.className = `conn ${ok === true ? 'ok' : ok === false ? 'bad' : ''}`; conn.textContent = text; };
      st.disconnect = () => { st.client?.end(true); st.client = null; setConn(null, 'Not connected'); };
      $('[data-act=connect]', s).addEventListener('click', () => {
        if (!window.mqtt) { line('mqtt.js did not load', 'err'); return; }
        st.disconnect();
        const url = $('.f-url', s).value.trim(), filter = $('.f-sub', s).value.trim();
        setConn(null, 'Connecting…'); line(`connect ${esc(url)}`, 'sys');
        const c = st.client = window.mqtt.connect(url, { clientId: `slides-${Math.random().toString(16).slice(2, 8)}`, connectTimeout: 8000, reconnectPeriod: 0, clean: true });
        c.on('connect', () => { setConn(true, 'Connected'); line('connected ✓', 'sys'); c.subscribe(filter, { qos: 0 }, (e) => line(e ? `subscribe failed: ${esc(e.message)}` : `subscribed to ${esc(filter)}`, e ? 'err' : 'sys')); });
        c.on('message', (t, m) => line(`<span class="t">${esc(t)}</span>  ${esc(m.toString().slice(0, 120))}`));
        c.on('error', (e) => { setConn(false, 'Error'); line(esc(e.message), 'err'); });
        c.on('close', () => { if (st.client === c) setConn(false, 'Disconnected'); });
      });
      $('[data-act=disconnect]', s).addEventListener('click', st.disconnect);
      $('[data-act=publish]', s).addEventListener('click', () => {
        if (!st.client?.connected) { line('Connect first', 'err'); return; }
        const t = $('.f-ptopic', s).value.trim(), p = $('.f-payload', s).value;
        st.client.publish(t, p, { qos: 0 }); line(`published → ${esc(t)}`, 'sys');
      });
    },
    leave(s) { s._live?.disconnect(); },
  });

  /* ------------------------------------------------------------ dashboards filter */
  Deck.widget('dashes', {
    init(s) {
      const chips = $$('.filters .chip', s), cards = $$('.dash', s);
      const apply = () => {
        const on = chips.filter((c) => c.getAttribute('aria-pressed') === 'true').map((c) => c.dataset.tag);
        cards.forEach((d) => { const tags = d.dataset.tags.split(' '); d.classList.toggle('dim', on.length > 0 && !on.every((t) => tags.includes(t))); });
      };
      chips.forEach((c) => c.addEventListener('click', () => { c.setAttribute('aria-pressed', String(c.getAttribute('aria-pressed') !== 'true')); apply(); }));
    },
  });

  /* ------------------------------------------------------------ project approach stepper */
  const PSTEPS = [
    { t: 'Find a real problem', i: 'search', do: ['Talk to the people who have it: farmers, shop owners, hostel wardens, your own lab', 'Write it as one sentence: "X wastes Y because Z"'], out: 'A one-line problem statement', trap: 'Starting from a sensor you own instead of a problem someone has' },
    { t: 'Define inputs and outputs', i: 'list-checks', do: ['What must be measured? How often? How accurate?', 'What must happen: alert, display, switch a motor?'], out: 'A table of sensors and actuators', trap: 'Measuring everything "just in case"' },
    { t: 'Pick connectivity', i: 'radio-tower', do: ['How far, how much data, what power source?', 'Use the connectivity picker (next slide)'], out: 'Wi-Fi / BLE / LoRa / cellular decision with a reason', trap: 'Assuming college Wi-Fi will be there on demo day' },
    { t: 'Choose hardware and power', i: 'cpu', do: ['Microcontroller, sensors, power supply or battery', 'Check voltages (3.3 V vs 5 V) and current'], out: 'Block diagram + bill of materials with prices', trap: 'Forgetting the power budget until the battery dies in an hour' },
    { t: 'Prototype on a breadboard', i: 'cable', do: ['Get each sensor working alone first, then combine', 'Keep the code in Git from day one'], out: 'Working prototype + repo', trap: 'Wiring everything at once and debugging all of it together' },
    { t: 'Cloud and dashboard', i: 'cloud', do: ['MQTT topics designed up front', 'Dashboard that answers the user\'s question, not a wall of gauges'], out: 'Live dashboard, data stored', trap: 'Building only the dashboard and faking the device' },
    { t: 'Make it robust', i: 'shield-check', do: ['Reconnect logic, watchdog, sensible defaults when offline', 'Enclosure, proper connectors, maybe a PCB'], out: 'Runs a full day unattended', trap: 'Demo works only when the laptop is plugged in' },
    { t: 'Test with real users', i: 'users', do: ['Leave it running where it will really be used', 'Collect feedback and data; fix what breaks'], out: 'Test log with real data and photos', trap: 'Only testing on your desk for five minutes' },
    { t: 'Document and demo', i: 'presentation', do: ['Report: problem, design, results, cost, limits', 'Demo script + backup video in case the network fails'], out: 'Report, slides, video, open-source repo', trap: 'A demo that depends on venue Wi-Fi with no plan B' },
  ];
  Deck.widget('approach', {
    init(s) {
      const track = $('.track', s), out = $('.stepdetail', s);
      track.innerHTML = PSTEPS.map((p, i) => `<button type="button" data-i="${i}"><div class="n">${i + 1}</div><span>${p.t}</span></button>`).join('');
      const btns = $$('button', track);
      const pick = (i) => {
        btns.forEach((b, j) => { b.setAttribute('aria-pressed', String(j === i)); b.classList.toggle('done', j < i); });
        const p = PSTEPS[i];
        out.innerHTML = `<div class="sheet"><h3><i data-lucide="${p.i}"></i>${i + 1}. ${p.t}</h3><ul class="small">${p.do.map((d) => `<li>${d}</li>`).join('')}</ul></div>
          <div style="display:flex;flex-direction:column;gap:12px"><div class="note good"><b>You end up with:</b> ${p.out}</div><div class="note bad"><b>Common trap:</b> ${p.trap}</div></div>`;
        icons(); s._ai = i;
      };
      btns.forEach((b) => b.addEventListener('click', () => pick(+b.dataset.i)));
      $('[data-act=prev]', s).addEventListener('click', () => pick(Math.max(0, (s._ai || 0) - 1)));
      $('[data-act=next]', s).addEventListener('click', () => pick(Math.min(PSTEPS.length - 1, (s._ai || 0) + 1)));
      pick(0);
    },
  });

  /* ------------------------------------------------------------ connectivity picker */
  const recommend = ({ range, power, data }) => {
    if (data === 'media') {
      if (power !== 'mains') return { t: 'Rethink the power', why: 'Images, audio and video need lots of energy. Plan for mains or a big battery with solar.', hw: 'ESP32-CAM / ESP32-S3 on mains', alt: 'Send only events (motion detected) instead of continuous video' };
      if (range === 'room' || range === 'building') return { t: 'Wi-Fi', why: 'Plenty of bandwidth for images and audio, and the router already exists.', hw: 'ESP32-S3 / ESP32-CAM', alt: 'Ethernet if Wi-Fi is unreliable' };
      return { t: '4G / LTE', why: 'High data far from Wi-Fi means a cellular data plan.', hw: 'ESP32 + SIM7600 4G module', alt: 'Wi-Fi bridge or point-to-point link' };
    }
    if (range === 'room') {
      if (power === 'mains') return { t: 'Wi-Fi (or BLE)', why: 'Short range on mains power: Wi-Fi gives direct internet access; BLE if a phone is the display.', hw: 'ESP32 (has both)', alt: 'BLE to a phone app' };
      return { t: 'Bluetooth Low Energy', why: 'Tiny power draw at short range. A phone or gateway forwards data to the cloud.', hw: 'ESP32 (BLE) / nRF52840', alt: 'Wi-Fi with deep sleep if you need direct internet' };
    }
    if (range === 'building') {
      if (power === 'mains') return { t: 'Wi-Fi', why: 'Covers a building, high data rate, no gateway needed.', hw: 'ESP32', alt: 'Ethernet for fixed installs' };
      if (power === 'months') return { t: 'Wi-Fi + deep sleep', why: 'Wake up, send a reading, sleep again. Months on a battery if you send rarely.', hw: 'ESP32 / ESP32-C3 with deep sleep', alt: 'Zigbee / Thread mesh' };
      return { t: 'Zigbee / Thread', why: 'Low-power mesh networks built for years on a coin cell, through a gateway.', hw: 'ESP32-C6 / ESP32-H2 / nRF52840', alt: 'BLE mesh' };
    }
    if (range === 'campus') {
      if (data === 'readings' && power === 'mains') return { t: 'LoRa or Wi-Fi mesh', why: 'Kilometres of range: LoRa for small readings, or several Wi-Fi access points.', hw: 'ESP32 + SX1276 (RA-02) LoRa module', alt: '4G if each node has power and a SIM' };
      return { t: 'LoRa / LoRaWAN', why: 'Kilometres of range with tiny power use. Perfect for farms and campuses. Small messages only.', hw: 'ESP32 + SX1276 / SX1262 LoRa module', alt: 'NB-IoT if there\'s good cellular coverage' };
    }
    // anywhere
    if (power === 'mains') return { t: '4G / LTE', why: 'Works wherever there\'s mobile coverage. Needs a SIM and a data plan.', hw: 'ESP32 + SIM7600 / A7670 module', alt: 'Avoid 2G (SIM800L): networks are shutting it down' };
    return { t: 'NB-IoT / LTE-M', why: 'Cellular made for low-power IoT: years on a battery, small messages, wide coverage.', hw: 'SIM7080G / BG95 modules', alt: 'LoRaWAN through a public network' };
  };
  Deck.widget('picker', {
    init(s) {
      const state = { range: 'room', power: 'mains', data: 'readings' };
      const out = $('.result', s);
      const upd = () => {
        $$('.seg', s).forEach((g) => $$('.chip', g).forEach((c) => c.setAttribute('aria-pressed', String(state[g.dataset.q] === c.dataset.v))));
        const r = recommend(state);
        out.innerHTML = `<span class="tiny">Recommendation</span><h3>${r.t}</h3><p class="small">${r.why}</p><p class="small"><b>Hardware:</b> ${r.hw}</p><p class="alt"><b>Also consider:</b> ${r.alt}</p>`;
      };
      $$('.seg', s).forEach((g) => $$('.chip', g).forEach((c) => c.addEventListener('click', () => { state[g.dataset.q] = c.dataset.v; upd(); })));
      upd();
    },
  });

  /* ------------------------------------------------------------ closing-the-loop demo */
  Deck.widget('closeloop', {
    init(s) {
      const sw = $('[data-act=toggle]', s), led = $('.cl-led', s), sws = $('.cl-switch', s), msg = $('.cl-msg', s), off = $('[data-act=offline]', s);
      const st = s._cl = { led: false, online: true, busy: false };
      const say = (t) => { msg.textContent = t; };
      sw.addEventListener('click', async () => {
        if (st.busy) return; st.busy = true;
        const want = !st.led;
        say(`You clicked: dashboard publishes led/set = ${want ? 'ON' : 'OFF'}`); sws.classList.add('pending');
        await sleep(700);
        if (!st.online) { say('ESP32 is offline: nobody reports led/state, so the switch stays where it was. It doesn\'t lie.'); sws.classList.remove('pending'); st.busy = false; return; }
        say('ESP32 receives it and switches the LED'); st.led = want; led.classList.toggle('on', want);
        await sleep(700);
        say(`ESP32 publishes led/state = ${want ? 'ON' : 'OFF'} (retained): the switch moves`); sws.classList.remove('pending'); sws.classList.toggle('on', want);
        st.busy = false;
      });
      off.addEventListener('click', () => { st.online = !st.online; off.setAttribute('aria-pressed', String(!st.online)); $('.cl-dev', s).classList.toggle('dead', !st.online); say(st.online ? 'ESP32 back online' : 'ESP32 unplugged'); });
    },
  });

  /* ------------------------------------------------------------ QR codes
     <div class="qr" data-qr="site:docs/lab-guide.html" data-size="150" data-label="Lab guide"></div>
     data-qr: "site[:path]" | "feedback" | "wifi" | a full URL */
  const CFG = window.DECK_CONFIG || {};
  const qrText = (spec) => {
    if (spec === 'feedback') return CFG.feedback || '';
    if (spec === 'wifi') {
      const w = CFG.wifi || {}; if (!w.ssid || !w.pass) return '';
      const esc = (v) => v.replace(/([\;,:"])/g, '\\$1');
      return `WIFI:T:WPA;S:${esc(w.ssid)};P:${esc(w.pass)};;`;
    }
    if (spec.startsWith('site')) return (CFG.site || '').replace(/\/?$/, '/') + spec.replace(/^site:?/, '');
    return spec;
  };
  const qrSvg = (text) => {
    const q = window.qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(), m = 4; let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
    return `<svg viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges" role="img" aria-label="QR code: ${text.replace(/"/g, '&quot;')}"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#14213d"/></svg>`;
  };
  document.querySelectorAll('[data-qr]').forEach((el) => {
    const text = qrText(el.dataset.qr), size = +(el.dataset.size || 150), label = el.dataset.label || '';
    if (!text || !window.qrcode) {
      if (el.dataset.qr === 'wifi') { el.remove(); return; }   // no Wi-Fi configured: hide
      el.innerHTML = `<div class="qr-missing" style="width:${size}px;height:${size}px">Set <code>${el.dataset.qr}</code> in DECK_CONFIG</div><span>${label}</span>`;
      return;
    }
    const shown = el.dataset.show || text.replace(/^https?:\/\//, '').replace(/^WIFI:.*?S:(.*?);.*$/, 'Wi-Fi: $1');
    el.innerHTML = `<div class="qr-box" style="width:${size}px;height:${size}px">${qrSvg(text)}</div><span>${label}</span>${el.hasAttribute('data-nourl') ? '' : `<small>${shown}</small>`}`;
  });

  Deck.start();
})();
