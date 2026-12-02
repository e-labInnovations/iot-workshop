/* netsim: animated protocol stories (HTTP, TLS, HTTPS, WebSocket, WSS, MQTT, MQTT over TLS, recap).
   A slide opts in with  data-widget="netsim" data-proto="http"  and an empty  <div class="ns"></div>.
   Each step of a story is tied to a hidden deck .step, so → / Space / the clicker play it,
   and ← rewinds. Next ▶ / Auto / Reset buttons do the same with the mouse. */
(() => {
  const $ = (sel, el) => el.querySelector(sel);
  const $$ = (sel, el) => [...el.querySelectorAll(sel)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const CANCEL = Symbol('cancel');
  const TRAVEL = 1100;

  // Deterministic "ciphertext": same input, same noise, keeps the length roughly.
  const NOISE = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789+/';
  function scramble(str) {
    let h = 2166136261;
    for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    let out = '';
    for (let i = 0; i < Math.min(str.length, 34); i++) {
      h = Math.imul(h ^ (h >>> 15), 2246822519) ^ i;
      out += NOISE[(h >>> 0) % NOISE.length];
    }
    return out + (str.length > 34 ? '…' : '');
  }

  /* ================================================================ stories */
  const ESP = (sub) => ({ id: 'esp', label: 'ESP32', icon: 'cpu', x: 12, y: 42, sub, led: true });
  const NR = (port) => ({ id: 'srv', label: 'Node-RED', icon: 'server', x: 88, y: 42, sub: `nodered.elabins.com :${port}` });
  const MQTT_NODES = (sub) => [
    { id: 'esp', label: 'ESP32', icon: 'cpu', x: 10, y: 40, sub: 'publishes sensors', led: true },
    { id: 'brk', label: 'Broker', icon: 'radio-tower', x: 50, y: 40, sub },
    { id: 'dash', label: 'Dashboard', icon: 'smartphone', x: 90, y: 20, sub: '' },
    { id: 'lap', label: 'Laptop', icon: 'laptop', x: 90, y: 67, sub: '' },
  ];
  const MQTT_LINKS = [['esp', 'brk'], ['brk', 'dash'], ['brk', 'lap']];
  const S = (from, to, label, body, extra) => ({ send: [from, to], label, body, ...extra });
  const PAR = (...a) => ({ par: a });
  const HAND = (meta, fast = 0.45) => [   // a fast-forwarded TLS handshake between esp and srv/brk
    S('esp', meta.to, 'hello', 'ClientHello: I speak TLS', { speed: fast }),
    S(meta.to, 'esp', 'certificate', `Certificate: ${meta.host}, signed by ${meta.ca}`, { speed: fast }),
    { check: 'esp', ok: true, text: `${meta.ca} is in ${meta.file} ✓` },
    PAR(S('esp', meta.to, 'key', 'key share: 4f9a1c…', { speed: fast }), S(meta.to, 'esp', 'key', 'key share: b27e90…', { speed: fast })),
    { tunnel: ['esp', meta.to] },
  ];

  const STORIES = {
    http: () => ({
      nodes: [ESP('client'), NR(80)], links: [['esp', 'srv']],
      intro: 'The ESP32 has a reading for the server. Press Next ▶ (or →) to watch it travel.',
      steps: [
        { say: 'First the ESP32 calls the server, like dialing a phone number: nodered.elabins.com, door (port) 80.',
          do: [S('esp', 'srv', 'connect', 'connect to nodered.elabins.com:80'), S('srv', 'esp', 'connected', 'ok, connected'), { open: ['esp', 'srv'] }] },
        { say: 'It sends a request. POST means "here is some data for you". It is just text.',
          do: [S('esp', 'srv', 'POST', 'POST /api/sensors {"temperature":25.5}')] },
        { say: 'The server answers with a status code. 200 means OK.',
          do: [S('srv', 'esp', '200 OK', '200 OK {"ok":true}')] },
        { say: 'Done: the call hangs up. Five seconds later the next reading starts all over again.',
          do: [{ close: ['esp', 'srv'] }] },
        { say: 'The dashboard wants the LED ON now. Can the server tell the ESP32? No: the call is over, and a server can\'t dial the ESP32.',
          do: [S('srv', 'esp', 'LED ON', '', { blocked: true })] },
        { say: 'So the ESP32 has to keep asking "any news?" every few seconds. That\'s polling (Lab 9).',
          do: [{ open: ['esp', 'srv'] }, S('esp', 'srv', 'GET /api/led', 'GET /api/led'), S('srv', 'esp', 'ON', '200 OK ON'), { led: 'esp', on: true }, { close: ['esp', 'srv'] }] },
        { say: 'Now look at the snooper: everything travelled as readable text. Anyone on the same Wi-Fi saw it.',
          do: [{ flash: true, loot: ['temperature', 'ON'] }] },
      ],
    }),

    tls: (o) => {
      const fake = o.fake, insecure = o.insecure;
      const srv = fake
        ? { id: 'srv', label: 'Fake server', icon: 'skull', x: 88, y: 42, sub: 'pretends to be my-broker', evil: true }
        : { id: 'srv', label: 'Server', icon: 'server', x: 88, y: 42, sub: 'my-broker.emqxsl.com' };
      const signer = fake ? 'Evil Corp' : 'DigiCert';
      const steps = [
        { say: 'ESP32: "Hello! I want to talk privately."',
          do: [S('esp', 'srv', 'hello', 'ClientHello: I speak TLS')] },
        { say: fake
            ? 'Server: "Hello, here is my ID card." But this card is fake: someone the ESP32 has never heard of signed it.'
            : 'Server: "Hello, here is my ID card" (a certificate): "I am my-broker.emqxsl.com, signed by DigiCert."',
          do: [S('srv', 'esp', 'certificate', `Certificate: my-broker.emqxsl.com, signed by ${signer}`)] },
      ];
      if (!insecure && fake) {
        steps.push({ say: 'The ESP32 checks the signer against the list it trusts (ca_cert.h). Evil Corp is not on it. Hang up! The attack fails.',
          do: [{ check: 'esp', ok: false, text: 'Evil Corp is not in ca_cert.h ✗' }, { close: ['esp', 'srv'] }] });
        return { nodes: [ESP('setCACert(ca_cert.h)'), srv], links: [['esp', 'srv']], intro: o.intro, steps };
      }
      steps.push(insecure
        ? { say: 'setInsecure() means "don\'t check the ID card". The ESP32 just carries on, whoever it is talking to.',
            do: [{ check: 'esp', ok: 'warn', text: 'ID card not checked ⚠' }] }
        : { say: 'The ESP32 checks the signer against the list it trusts (ca_cert.h). DigiCert is on it: this really is the server.',
            do: [{ check: 'esp', ok: true, text: 'DigiCert is in ca_cert.h ✓' }] });
      steps.push(
        { say: 'Both sides now mix a secret key. The snooper sees the mixing but can\'t work out the key: that\'s the clever maths.',
          do: [PAR(S('esp', 'srv', 'key', 'key share: 4f9a1c… (public half)'), S('srv', 'esp', 'key', 'key share: b27e90… (public half)'))] },
        { say: 'The tunnel is ready. From now on everything inside it is scrambled for anyone else.',
          do: [{ tunnel: ['esp', 'srv'] }] },
        fake
          ? { say: 'The ESP32 sends its reading: encrypted, straight to the attacker! A lock is useless if you never check who has the key.',
              do: [S('esp', 'srv', 'data', '{"temperature":25.5,"pass":"secret123"}'), { check: 'srv', ok: 'warn', text: 'got your data 😈' }] }
          : { say: 'The ESP32 sends its reading. The server reads it fine; the snooper sees only noise.',
              do: [S('esp', 'srv', 'data', '{"temperature":25.5}'), S('srv', 'esp', 'ok', 'ok')] },
      );
      return { nodes: [ESP(insecure ? 'setInsecure()' : 'setCACert(ca_cert.h)'), srv], links: [['esp', 'srv']], intro: o.intro, steps };
    },

    https: () => {
      const meta = 'nodered.elabins.com:443';
      return {
        nodes: [ESP('client'), NR(443)], links: [['esp', 'srv']],
        intro: 'HTTPS is the same HTTP you just saw, sent inside a TLS tunnel.',
        steps: [
          { say: 'The ESP32 calls the server again, this time on door (port) 443: the HTTPS door.',
            do: [S('esp', 'srv', 'connect', 'connect to nodered.elabins.com:443'), S('srv', 'esp', 'connected', 'ok, connected'), { open: ['esp', 'srv'] }] },
          { say: 'TLS handshake first: hello, ID card, check, secret key (the previous slide, fast-forwarded).',
            do: HAND({ to: 'srv', host: 'nodered.elabins.com', ca: 'Let\'s Encrypt', file: 'the trusted list' }) },
          { say: 'Now the very same POST as before, sealed inside the tunnel.',
            do: [S('esp', 'srv', 'POST', 'POST /api/sensors {"temperature":25.5}', { meta })] },
          { say: 'The 200 OK reply comes back sealed too.',
            do: [S('srv', 'esp', '200 OK', '200 OK {"ok":true}', { meta })] },
          { say: 'Hang up. The snooper knows WHICH server you talked to, but not WHAT you said. Labs 8 and 9 use https:// on Render.',
            do: [{ close: ['esp', 'srv'] }, { flash: true }] },
        ],
      };
    },

    ws: () => ({
      nodes: [ESP('client'), NR(80)], links: [['esp', 'srv']],
      intro: 'WebSocket: one call that stays open, so both sides can talk at any time.',
      steps: [
        { say: 'The ESP32 calls the server, as usual.',
          do: [S('esp', 'srv', 'connect', 'connect to nodered.elabins.com:80'), S('srv', 'esp', 'connected', 'ok, connected'), { open: ['esp', 'srv'] }] },
        { say: 'It starts like normal HTTP, with one special line: "Upgrade: websocket" (please keep this call open).',
          do: [S('esp', 'srv', 'Upgrade?', 'GET /ws/esp32  Upgrade: websocket')] },
        { say: 'The server agrees: "101 Switching Protocols". The call now stays open, like a pipe.',
          do: [S('srv', 'esp', '101 OK', '101 Switching Protocols'), { pipe: ['esp', 'srv'] }] },
        { say: 'The ESP32 sends readings whenever it wants. No new call, no long request each time.',
          do: [S('esp', 'srv', '25.5 °C', '{"temperature":25.5}'), S('esp', 'srv', '25.6 °C', '{"temperature":25.6}')] },
        { say: 'The big change: the server talks first! You flip the dashboard switch and "ON" arrives instantly.',
          do: [S('srv', 'esp', 'ON', 'ON'), { led: 'esp', on: true }] },
        { say: 'Both directions, any time, even at the same moment. Lab 4 (phone ↔ ESP32) and Lab 10 (ESP32 ↔ Node-RED) work like this.',
          do: [PAR(S('esp', 'srv', '25.7 °C', '{"temperature":25.7}'), S('srv', 'esp', 'OFF', 'OFF')), { led: 'esp', on: false }] },
        { say: 'Still plain text, though: the snooper reads every message.',
          do: [{ flash: true, loot: ['temperature', 'ON', 'OFF'] }] },
      ],
    }),

    wss: () => {
      const meta = 'nodered.elabins.com:443';
      return {
        nodes: [ESP('client'), NR(443)], links: [['esp', 'srv']],
        intro: 'WSS (wss://) is WebSocket inside a TLS tunnel.',
        steps: [
          { say: 'Call the server on port 443.',
            do: [S('esp', 'srv', 'connect', 'connect to nodered.elabins.com:443'), S('srv', 'esp', 'connected', 'ok, connected'), { open: ['esp', 'srv'] }] },
          { say: 'TLS handshake first: hello, ID card, check, secret key.',
            do: HAND({ to: 'srv', host: 'nodered.elabins.com', ca: 'Let\'s Encrypt', file: 'the trusted list' }) },
          { say: 'Then the WebSocket upgrade, sealed inside the tunnel. The pipe stays open.',
            do: [S('esp', 'srv', 'Upgrade?', 'GET /ws/esp32  Upgrade: websocket', { meta }), S('srv', 'esp', '101 OK', '101 Switching Protocols', { meta }), { pipe: ['esp', 'srv'] }] },
          { say: 'Readings go up, LED commands come down instantly, all sealed.',
            do: [S('esp', 'srv', '25.5 °C', '{"temperature":25.5}', { meta }), S('srv', 'esp', 'ON', 'ON', { meta }), { led: 'esp', on: true }] },
          { say: 'Render only allows the sealed version, so Lab 10 uses wss://. The snooper sees the server name, nothing else.',
            do: [{ flash: true }] },
        ],
      };
    },

    mqtt: () => ({
      nodes: MQTT_NODES('broker.emqx.io :1883'), links: MQTT_LINKS,
      intro: 'MQTT: nobody talks directly. Everyone connects to a middle-man called the broker.',
      steps: [
        { say: 'The ESP32 connects to the broker (port 1883) with an ID and a password. The line stays open.',
          do: [S('esp', 'brk', 'CONNECT', 'CONNECT id=esp32-4821 user=esp32 pass=secret123'), S('brk', 'esp', 'CONNACK', 'CONNACK ok'), { pipe: ['esp', 'brk'] }] },
        { say: 'The dashboard and a laptop connect too. Each keeps its own line open.',
          do: [PAR(S('dash', 'brk', 'CONNECT', 'CONNECT id=dash user=nodered pass=nodered1'), S('lap', 'brk', 'CONNECT', 'CONNECT id=laptop')),
            PAR(S('brk', 'dash', 'CONNACK', 'CONNACK ok'), S('brk', 'lap', 'CONNACK', 'CONNACK ok')), { pipe: ['brk', 'dash'] }, { pipe: ['brk', 'lap'] }] },
        { say: 'Everyone tells the broker what they want to hear about. That\'s SUBSCRIBE.',
          do: [PAR(S('esp', 'brk', 'SUB led/set', 'SUBSCRIBE ws/g01/led/set'), S('dash', 'brk', 'SUB sensors', 'SUBSCRIBE ws/g01/sensors'), S('lap', 'brk', 'SUB sensors', 'SUBSCRIBE ws/g01/sensors'))] },
        { say: 'The ESP32 PUBLISHes a reading to the topic ws/g01/sensors. It doesn\'t know or care who is listening.',
          do: [S('esp', 'brk', 'PUB sensors', 'PUBLISH ws/g01/sensors {"temperature":25.5}')] },
        { say: 'The broker copies it to every subscriber, instantly.',
          do: [PAR(S('brk', 'dash', 'PUB sensors', 'PUBLISH ws/g01/sensors {"temperature":25.5}'), S('brk', 'lap', 'PUB sensors', 'PUBLISH ws/g01/sensors {"temperature":25.5}'))] },
        { say: 'Flip the dashboard switch: PUBLISH led/set ON → broker → ESP32. The line is already open, so no waiting.',
          do: [S('dash', 'brk', 'PUB led/set', 'PUBLISH ws/g01/led/set ON'), S('brk', 'esp', 'PUB led/set', 'PUBLISH ws/g01/led/set ON'), { led: 'esp', on: true }] },
        { say: 'The ESP32 reports back on led/state, so the dashboard shows the real LED (Lab 12).',
          do: [S('esp', 'brk', 'PUB led/state', 'PUBLISH ws/g01/led/state ON'), S('brk', 'dash', 'PUB led/state', 'PUBLISH ws/g01/led/state ON')] },
        { say: 'Nothing to say for a while? A tiny PING every few seconds keeps the line alive.',
          do: [S('esp', 'brk', 'PING', 'PINGREQ'), S('brk', 'esp', 'PONG', 'PINGRESP')] },
        { say: 'Port 1883 has no lock. The snooper read the topics, the data, even the password. Labs 11 and 12 use this public broker.',
          do: [{ flash: true, loot: ['pass=', 'temperature'] }] },
      ],
    }),

    mqtts: () => {
      const meta = 'xxxx.emqxsl.com:8883';
      const h = { to: 'brk', host: 'xxxx.emqxsl.com', ca: 'DigiCert', file: 'ca_cert.h' };
      return {
        nodes: MQTT_NODES('xxxx.emqxsl.com :8883'), links: MQTT_LINKS,
        intro: 'MQTT over TLS: the same MQTT, every line inside its own tunnel.',
        steps: [
          { say: 'The ESP32 calls the broker on port 8883 and does the TLS handshake. Its ID card is checked against ca_cert.h.',
            do: HAND(h) },
          { say: 'Now CONNECT with username and password, sealed inside the tunnel.',
            do: [S('esp', 'brk', 'CONNECT', 'CONNECT id=esp32-4821 user=esp32 pass=secret123', { meta }), S('brk', 'esp', 'CONNACK', 'CONNACK ok', { meta }), { pipe: ['esp', 'brk'] }] },
          { say: 'The dashboard and laptop build their own tunnels and connect the same way.',
            do: [{ tunnel: ['brk', 'dash'] }, { tunnel: ['brk', 'lap'] },
              PAR(S('dash', 'brk', 'CONNECT', 'CONNECT id=dash user=nodered pass=nodered1', { meta }), S('lap', 'brk', 'CONNECT', 'CONNECT id=laptop user=laptop pass=x', { meta })),
              { pipe: ['brk', 'dash'] }, { pipe: ['brk', 'lap'] }] },
          { say: 'Same SUBSCRIBE and PUBLISH as before. The broker still copies to every subscriber.',
            do: [S('esp', 'brk', 'PUB sensors', 'PUBLISH ws/g01/sensors {"temperature":25.5}', { meta }),
              PAR(S('brk', 'dash', 'PUB sensors', 'PUBLISH ws/g01/sensors {"temperature":25.5}', { meta }), S('brk', 'lap', 'PUB sensors', 'PUBLISH ws/g01/sensors {"temperature":25.5}', { meta }))] },
          { say: 'Dashboard switch → led/set ON → ESP32, instantly and sealed.',
            do: [S('dash', 'brk', 'PUB led/set', 'PUBLISH ws/g01/led/set ON', { meta }), S('brk', 'esp', 'PUB led/set', 'PUBLISH ws/g01/led/set ON', { meta }), { led: 'esp', on: true }] },
          { say: 'The snooper only learns that you talk to xxxx.emqxsl.com. EMQX Serverless accepts nothing else: that\'s Lab 13.',
            do: [{ flash: true }] },
        ],
      };
    },
  };

  const RECAP = [
    { key: 'http', name: 'HTTP', port: '80', open: 'no, one call per message', first: 'only the device', enc: false, lab: '3, 7 (phone → ESP32)' },
    { key: 'https', name: 'HTTPS', port: '443', open: 'no, one call per message', first: 'only the device', enc: true, lab: '8, 9' },
    { key: 'ws', name: 'WebSocket', port: '80 (81 in Lab 4)', open: 'yes', first: 'either side', enc: false, lab: '4, 5' },
    { key: 'wss', name: 'WSS', port: '443', open: 'yes', first: 'either side', enc: true, lab: '10' },
    { key: 'mqtt', name: 'MQTT', port: '1883', open: 'yes, to the broker', first: 'anyone, via the broker', enc: false, lab: '11, 12' },
    { key: 'mqtts', name: 'MQTT over TLS', port: '8883', open: 'yes, to the broker', first: 'anyone, via the broker', enc: true, lab: '13' },
  ];

  /* ================================================================ engine */
  function makeScene(root, opts) {
    root.innerHTML = `
      <div class="ns-scene"><svg class="ns-links" aria-hidden="true"></svg></div>
      ${opts.recap ? '' : `<div class="ns-bottom">
        <div class="ns-talk">
          <div class="ns-count"></div>
          <p class="ns-say" aria-live="polite"></p>
          <div class="ns-ctl">
            <button class="btn primary" type="button" data-act="next"><i data-lucide="skip-forward"></i>Next</button>
            <button class="btn" type="button" data-act="auto"><i data-lucide="play"></i>Auto</button>
            <button class="btn" type="button" data-act="reset"><i data-lucide="rotate-ccw"></i>Reset</button>
          </div>
        </div>
        <div class="ns-snoop"><div class="ns-snoop-h"><i data-lucide="eye"></i>Someone on the same Wi-Fi sees:</div><ol></ol></div>
      </div>`}`;
    return { scene: $('.ns-scene', root), svg: $('svg.ns-links', root), snoop: $('.ns-snoop ol', root), say: $('.ns-say', root), count: $('.ns-count', root) };
  }

  function Sim(root, ui) {
    const st = { gen: 0, nodes: {}, links: {}, anims: new Set(), story: null };
    const key = (a, b) => [a, b].sort().join('|');
    const center = (id) => {
      const n = st.nodes[id].def, W = ui.scene.offsetWidth, H = ui.scene.offsetHeight;
      return { x: (n.x / 100) * W, y: (n.y / 100) * H };
    };

    function build(story) {
      st.story = story;
      $$('.ns-node, .ns-pkt, .ns-lock', ui.scene).forEach((e) => e.remove());
      ui.svg.innerHTML = '';
      st.nodes = {}; st.links = {};
      const W = ui.scene.offsetWidth, H = ui.scene.offsetHeight;
      ui.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      for (const n of story.nodes) {
        const el = document.createElement('div');
        el.className = `ns-node${n.evil ? ' evil' : ''}`;
        el.style.left = `${n.x}%`; el.style.top = `${n.y}%`;
        el.innerHTML = `<div class="ns-ico"><i data-lucide="${n.icon}"></i>${n.led ? '<span class="ns-led" title="LED"></span>' : ''}</div><b>${n.label}</b><small>${n.sub || ''}</small><div class="ns-badge"></div>`;
        ui.scene.appendChild(el);
        st.nodes[n.id] = { def: n, el };
      }
      for (const [a, b] of story.links) {
        const A = center(a), B = center(b);
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.innerHTML = `<line class="ns-tun" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/><line class="ns-wire" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>`;
        ui.svg.appendChild(g);
        const lock = document.createElement('div');
        lock.className = 'ns-lock';
        lock.style.left = `${(A.x + B.x) / 2}px`; lock.style.top = `${(A.y + B.y) / 2}px`;
        lock.innerHTML = '<i data-lucide="lock"></i>';
        ui.scene.appendChild(lock);
        st.links[key(a, b)] = { g, lock, tunnel: false };
      }
      window.lucide?.createIcons({ attrs: { 'aria-hidden': 'true' } });
    }

    function clear() {
      st.gen++;
      st.anims.forEach((a) => a.cancel()); st.anims.clear();
      $$('.ns-pkt', ui.scene).forEach((e) => e.remove());
      Object.values(st.links).forEach((l) => { l.g.setAttribute('class', ''); l.lock.classList.remove('on'); l.tunnel = false; });
      Object.values(st.nodes).forEach((n) => { n.el.classList.remove('lit'); const b = $('.ns-badge', n.el); b.className = 'ns-badge'; b.textContent = ''; });
      if (ui.snoop) ui.snoop.innerHTML = '';
      root.classList.remove('flash');
      if (ui.snoop) ui.snoop.parentElement.scrollTop = 0;
    }

    function snoopLine(from, to, body, enc, meta) {
      if (!ui.snoop || !body) return;
      const li = document.createElement('li');
      const who = `<span class="who">${st.nodes[from].def.label} → ${st.nodes[to].def.label}</span>`;
      li.innerHTML = enc
        ? `${who}${meta ? `<span class="meta">${meta}</span>` : ''}<span class="enc">${scramble(body)}</span>`
        : `${who}<span class="plain"></span>`;
      if (!enc) $('.plain', li).textContent = body;
      ui.snoop.appendChild(li);
      ui.snoop.parentElement.scrollTop = ui.snoop.parentElement.scrollHeight;
    }

    async function send(a, g, instant, speed) {
      const [from, to] = a.send, A = center(from), B = center(to);
      const link = st.links[key(from, to)];
      const enc = !!link?.tunnel;
      if (instant) { if (!a.blocked) snoopLine(from, to, a.body, enc, a.meta); return; }
      const el = document.createElement('div');
      el.className = `ns-pkt${enc ? ' enc' : ''}${a.blocked ? ' blocked' : ''}`;
      el.innerHTML = `${enc ? '<i data-lucide="lock"></i>' : ''}<span></span>`;
      $('span', el).textContent = a.label;
      ui.scene.appendChild(el);
      if (enc) window.lucide?.createIcons({ attrs: { 'aria-hidden': 'true' } });
      const end = a.blocked ? { x: A.x + (B.x - A.x) * 0.42, y: A.y + (B.y - A.y) * 0.42 } : B;
      const anim = el.animate([{ left: `${A.x}px`, top: `${A.y}px` }, { left: `${end.x}px`, top: `${end.y}px` }],
        { duration: TRAVEL * (a.speed || 1) * speed, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'forwards' });
      st.anims.add(anim);
      try { await anim.finished; } catch { throw CANCEL; } finally { st.anims.delete(anim); }
      if (g !== st.gen) { el.remove(); throw CANCEL; }
      if (a.blocked) {
        el.classList.add('bounce');
        await sleep(900 * speed);
        el.remove();
        if (g !== st.gen) throw CANCEL;
        return;
      }
      el.remove();
      snoopLine(from, to, a.body, enc, a.meta);
      st.nodes[to].el.classList.add('got');
      setTimeout(() => st.nodes[to]?.el.classList.remove('got'), 300);
    }

    async function act(a, g, instant, speed) {
      if (a.par) { await Promise.all(a.par.map((x) => act(x, g, instant, speed))); return; }
      if (a.send) return send(a, g, instant, speed);
      const lk = (p) => st.links[key(p[0], p[1])];
      if (a.open) lk(a.open).g.classList.add('open');
      if (a.pipe) lk(a.pipe).g.classList.add('open', 'pipe');
      if (a.close) { const l = lk(a.close); l.g.classList.remove('open', 'pipe', 'tunnel'); l.tunnel = false; l.lock.classList.remove('on'); }
      if (a.tunnel) { const l = lk(a.tunnel); l.tunnel = true; l.g.classList.add('open', 'tunnel'); l.lock.classList.add('on'); }
      if (a.led) st.nodes[a.led].el.classList.toggle('lit', !!a.on);
      if (a.check) {
        const b = $('.ns-badge', st.nodes[a.check].el);
        b.textContent = a.text;
        b.className = `ns-badge on ${a.ok === true ? 'ok' : a.ok === 'warn' ? 'warn' : 'bad'}`;
      }
      if (a.flash) {
        root.classList.add('flash');
        if (ui.snoop) {
          if (a.loot) $$('li', ui.snoop).forEach((li) => li.classList.toggle('loot', a.loot.some((w) => li.textContent.includes(w))));
          const first = $('li.loot', ui.snoop);
          ui.snoop.parentElement.scrollTop = first ? first.offsetTop - 40 : 0;
        }
      }
      if (!instant) await sleep(a.flash ? 0 : 350 * speed);
      if (g !== st.gen) throw CANCEL;
    }

    async function runStep(i, instant, speed = 1) {
      const step = st.story.steps[i], g = st.gen;
      if (ui.say) ui.say.textContent = step.say;
      if (ui.count) ui.count.textContent = `Step ${i + 1} of ${st.story.steps.length}`;
      for (const a of step.do) await act(a, g, instant, speed);
    }

    return { st, build, clear, runStep };
  }

  /* ================================================================ widget */
  if (window.Deck) Deck.widget('netsim', {
    init(s) {
      const proto = s.dataset.proto;
      const root = $('.ns', s);
      if (proto === 'recap') return initRecap(s, root);

      const opts = { fake: false, insecure: false, intro: 'TLS builds a private, locked tunnel before any data is sent. Set the two switches, then press Next ▶.' };
      const ui = makeScene(root, {});
      const sim = Sim(root, ui);
      const W = { s, sim, ui, played: 0, busy: false, auto: false };
      s._ns = W;

      if (proto === 'tls') {
        const tg = document.createElement('div');
        tg.className = 'ns-toggles';
        tg.innerHTML = `<span>Server:</span><button class="btn" type="button" data-fake="0">Real</button><button class="btn" type="button" data-fake="1">Fake (attacker)</button>
          <span class="gap">ESP32 code:</span><button class="btn" type="button" data-ins="0">setCACert(ca_cert.h)</button><button class="btn" type="button" data-ins="1">setInsecure()</button>`;
        root.prepend(tg);
        const sync = () => {
          $$('[data-fake]', tg).forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.fake === '1') === opts.fake)));
          $$('[data-ins]', tg).forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.ins === '1') === opts.insecure)));
        };
        tg.addEventListener('click', (e) => {
          const b = e.target.closest('button'); if (!b) return;
          if (b.dataset.fake) opts.fake = b.dataset.fake === '1';
          if (b.dataset.ins) opts.insecure = b.dataset.ins === '1';
          sync(); load();
        });
        sync();
      }

      const holder = document.createElement('div');
      holder.className = 'ns-steps';
      s.appendChild(holder);
      const target = () => $$('.ns-step.on', holder).length;
      const N = () => sim.st.story.steps.length;

      function ui2() {
        const done = W.played >= N();
        $('[data-act=next]', root).disabled = done;
        $('[data-act=auto]', root).innerHTML = W.auto ? '<i data-lucide="pause"></i>Pause' : '<i data-lucide="play"></i>Auto';
        $('[data-act=auto]', root).disabled = done && !W.auto;
        window.lucide?.createIcons({ attrs: { 'aria-hidden': 'true' } });
        if (W.played === 0) { ui.say.textContent = sim.st.story.intro; ui.count.textContent = `${N()} steps`; }
      }

      async function syncSteps() {
        if (W.busy) return;
        W.busy = true;
        try {
          for (;;) {
            const t = target();
            if (t === W.played) break;
            if (t < W.played) {
              sim.clear();
              for (let k = 0; k < t; k++) await sim.runStep(k, true);
              W.played = t;
              continue;
            }
            try { await sim.runStep(W.played, false); W.played++; } catch (e) {
              if (e !== CANCEL) { console.error(e); break; }
              const p = W.played; sim.clear();
              for (let k = 0; k < p; k++) await sim.runStep(k, true);
            }
          }
        } finally { W.busy = false; ui2(); }
        if (W.auto) {
          if (W.played < N()) setTimeout(() => { if (W.auto && s.classList.contains('active')) reveal(); }, 1300);
          else { W.auto = false; ui2(); }
        }
      }
      W.syncSteps = syncSteps;

      const reveal = () => { const h = $$('.ns-step', holder).find((e) => !e.classList.contains('on')); if (h) h.classList.add('on'); };
      const obs = new MutationObserver(() => {
        if (W.busy && target() <= W.played) sim.st.gen++;   // rewinding while a step animates: cancel it
        syncSteps();
      });
      W.obs = obs;

      function load() {
        obs.disconnect();
        W.auto = false;
        sim.st.gen++;
        const story = STORIES[proto](opts);
        holder.innerHTML = story.steps.map(() => '<span class="step ns-step" aria-hidden="true"></span>').join('');
        sim.build(story);
        sim.clear();
        W.played = 0;
        ui2();
        obs.observe(holder, { subtree: true, attributes: true, attributeFilter: ['class'] });
      }
      W.load = load;

      root.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        if (b.dataset.act === 'next') reveal();
        if (b.dataset.act === 'reset') { W.auto = false; $$('.ns-step', holder).forEach((x) => x.classList.remove('on')); ui2(); }
        if (b.dataset.act === 'auto') { W.auto = !W.auto; ui2(); if (W.auto && !W.busy) reveal(); }
        b.blur();   // keep → / Space for the deck
      });
      load();
    },
    enter(s) {
      const W = s._ns;
      if (W) { W.auto = false; W.syncSteps(); }
      else if (s._recap) s._recap.play();
    },
    leave(s) {
      const W = s._ns;
      if (W) { W.auto = false; W.sim.st.gen++; }
      if (s._recap) s._recap.stop();
    },
  });

  function initRecap(s, root) {
    root.innerHTML = `<div class="ns-tabs" role="tablist">${RECAP.map((r) => `<button class="btn" type="button" role="tab" data-k="${r.key}">${r.name}</button>`).join('')}</div>`;
    const wrap = document.createElement('div');
    wrap.className = 'ns-recap';
    root.appendChild(wrap);
    const ui = makeScene(wrap, { recap: true });
    const cap = document.createElement('p');
    cap.className = 'ns-say small';
    wrap.appendChild(cap);
    ui.say = cap;
    const sim = Sim(wrap, ui);
    const table = document.createElement('table');
    table.className = 'ns-table';
    table.innerHTML = `<thead><tr><th></th><th>Port</th><th>Line stays open?</th><th>Who can talk first</th><th>Locked (TLS)?</th><th>Lab</th></tr></thead><tbody>${
      RECAP.map((r) => `<tr data-k="${r.key}"><th>${r.name}</th><td>${r.port}</td><td>${r.open}</td><td>${r.first}</td><td>${r.enc ? '<b class="yes">yes</b>' : '<b class="no">no</b>'}</td><td>${r.lab}</td></tr>`).join('')
    }</tbody><tfoot><tr><td colspan="6">TLS is not a separate protocol: it's the lock you wrap around HTTP, WebSocket or MQTT.</td></tr></tfoot>`;
    root.appendChild(table);
    let cur = 'http', running = 0;
    async function play() {
      const my = ++running;
      $$('.ns-tabs button', root).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === cur)));
      $$('tbody tr', table).forEach((tr) => tr.classList.toggle('on', tr.dataset.k === cur));
      const story = STORIES[cur]({ fake: false, insecure: false });
      sim.build(story); sim.clear();
      try {
        for (let i = 0; i < story.steps.length && my === running; i++) {
          if (story.steps[i].do.some((a) => a.flash || a.blocked)) continue;
          await sim.runStep(i, false, 0.5);
          await sleep(250);
        }
      } catch (e) { if (e !== CANCEL) console.error(e); }
    }
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-k]'); if (!b) return;
      cur = b.dataset.k; b.blur(); play();
    });
    s._recap = { play, stop: () => { running++; sim.st.gen++; } };
  }

  // Exported so the docs site can play the same stories outside the deck (assets/js/netsim-docs.js)
  window.NETSIM = { STORIES, RECAP, scramble, Sim, makeScene, CANCEL, helpers: { S, PAR, HAND, ESP, NR, MQTT_NODES, MQTT_LINKS } };
})();
