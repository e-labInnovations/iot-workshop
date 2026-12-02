/* Animated "how it's connected" scenes for every lab and extra (played by assets/js/netsim-docs.js).
   Each story: nodes (x/y in % of the scene), links (pairs of node ids), intro, steps [{ say, do: [actions] }].
   Actions (see slides/netsim.js): S(from, to, label, body) sends a packet; PAR(...) at the same time;
   { open: [a, b] } solid line, { pipe: [a, b] } thick "always open" line, { tunnel: [a, b] } TLS lock,
   { close: [a, b] }, { led: 'esp', on: true }, { check: 'id', ok: true | 'warn' | false, text: 'badge' },
   S(..., { blocked: true }) bounces back. Node icons are Lucide names (https://lucide.dev/icons). */
(function () {
  var H = NETSIM.helpers, S = H.S, PAR = H.PAR, HAND = H.HAND;
  var esp = function (sub, x, y) { return { id: 'esp', label: 'ESP32', icon: 'cpu', x: x || 14, y: y || 42, sub: sub || '', led: true }; };

  window.DOC_STORIES = {
    lab01: function () {
      return {
        nodes: [{ id: 'pc', label: 'Laptop', icon: 'laptop', x: 20, y: 42, sub: 'Arduino IDE' }, esp('GPIO 2 = LED', 78, 42)],
        links: [['pc', 'esp']],
        intro: 'No network yet: just your laptop and the ESP32 on a USB cable.',
        steps: [
          { say: 'The USB cable carries power and data. The laptop sees the board as a serial port (COM3, /dev/ttyUSB0).',
            do: [{ open: ['pc', 'esp'] }, { check: 'esp', ok: true, text: 'powered' }] },
          { say: 'Upload: the IDE compiles your sketch and sends it down the cable into the ESP32\'s flash memory.',
            do: [S('pc', 'esp', 'upload', 'lab01_blink.ino (compiled)')] },
          { say: 'The ESP32 restarts, runs setup() once, then loop() forever. GPIO 2 goes HIGH: the LED lights up.',
            do: [{ led: 'esp', on: true }, S('esp', 'pc', 'LED ON', 'LED ON')] },
          { say: 'Half a second later GPIO 2 goes LOW, and it reports back on the same cable.',
            do: [{ led: 'esp', on: false }, S('esp', 'pc', 'LED OFF', 'LED OFF')] },
          { say: 'And again, forever: the Serial Monitor shows LED ON / LED OFF every half second.',
            do: [{ led: 'esp', on: true }, S('esp', 'pc', 'LED ON', 'LED ON'), { led: 'esp', on: false }] },
        ],
      };
    },
    lab02: function () {
      return {
        nodes: [esp('scanning', 50, 60),
          { id: 'r1', label: 'IoT-Workshop', icon: 'router', x: 14, y: 16, sub: '-45 dBm' },
          { id: 'r2', label: 'College-WiFi', icon: 'router', x: 50, y: 12, sub: '-67 dBm' },
          { id: 'r3', label: 'Redmi-Note', icon: 'wifi', x: 86, y: 16, sub: '-82 dBm' }],
        links: [['r1', 'esp'], ['r2', 'esp'], ['r3', 'esp']],
        intro: 'Every Wi-Fi network keeps shouting its name. The ESP32 just listens.',
        steps: [
          { say: 'WiFi.scanNetworks(): the ESP32 turns its radio to "listen" and hops through the channels.',
            do: [{ check: 'esp', ok: 'warn', text: 'listening…' }] },
          { say: 'Routers send a small "beacon" about 10 times a second: "I am IoT-Workshop, join me".',
            do: [PAR(S('r1', 'esp', 'beacon', 'IoT-Workshop'), S('r2', 'esp', 'beacon', 'College-WiFi'), S('r3', 'esp', 'beacon', 'Redmi-Note'))] },
          { say: 'It also measures how strong each one arrived: the RSSI. -30 is excellent, -90 is barely there.',
            do: [{ check: 'r1', ok: true, text: 'strong' }, { check: 'r2', ok: 'warn', text: 'ok' }, { check: 'r3', ok: false, text: 'weak' }] },
          { say: 'After 2 to 3 seconds it prints the list to the Serial Monitor. Nothing was joined: it only listened.',
            do: [{ check: 'esp', ok: true, text: '3 networks found' }] },
        ],
      };
    },
    lab04: function () {
      return {
        nodes: [esp('hotspot 192.168.4.1', 50, 42),
          { id: 'p1', label: 'Phone 1', icon: 'smartphone', x: 14, y: 42, sub: 'page open' },
          { id: 'p2', label: 'Phone 2', icon: 'smartphone', x: 86, y: 42, sub: 'page open' }],
        links: [['p1', 'esp'], ['esp', 'p2']],
        intro: 'Same hotspot as Lab 3, but now the page keeps a line open to the ESP32.',
        steps: [
          { say: 'Both phones load the page (port 80). The page then opens a WebSocket to port 81 and keeps it open.',
            do: [PAR(S('p1', 'esp', 'Upgrade', 'GET / (port 81) Upgrade: websocket'), S('p2', 'esp', 'Upgrade', 'GET / (port 81) Upgrade: websocket')),
              { pipe: ['p1', 'esp'] }, { pipe: ['esp', 'p2'] }] },
          { say: 'Phone 1 taps ON. It sends just "ON" down the open line: no new request, no page reload.',
            do: [S('p1', 'esp', 'ON', 'ON'), { led: 'esp', on: true }] },
          { say: 'The ESP32 switches the LED and broadcasts "ON" to EVERY open page, including Phone 2.',
            do: [PAR(S('esp', 'p1', 'ON', 'ON'), S('esp', 'p2', 'ON', 'ON')), { check: 'p2', ok: true, text: 'shows ON' }] },
          { say: 'Now Phone 2 taps OFF. Same thing the other way round, instantly on both screens.',
            do: [S('p2', 'esp', 'OFF', 'OFF'), { led: 'esp', on: false }, PAR(S('esp', 'p1', 'OFF', 'OFF'), S('esp', 'p2', 'OFF', 'OFF')), { check: 'p1', ok: true, text: 'shows OFF' }] },
        ],
      };
    },
    lab05: function () {
      return {
        nodes: [{ id: 'dht', label: 'DHT11', icon: 'thermometer', x: 12, y: 42, sub: 'GPIO 4' }, esp('hotspot', 44, 42),
          { id: 'p1', label: 'Phone 1', icon: 'smartphone', x: 84, y: 14, sub: 'graph' },
          { id: 'p2', label: 'Phone 2', icon: 'smartphone', x: 84, y: 60, sub: 'opens later' }],
        links: [['dht', 'esp'], ['esp', 'p1'], ['esp', 'p2']],
        intro: 'Your first sensor. The ESP32 reads it and pushes every reading to the phones over the WebSocket.',
        steps: [
          { say: 'Phone 1 opens http://192.168.4.1. The page opens a WebSocket to port 81 and keeps it open.',
            do: [{ open: ['dht', 'esp'] }, S('p1', 'esp', 'Upgrade', 'GET / (port 81) Upgrade: websocket'), { pipe: ['esp', 'p1'] }] },
          { say: 'Every 2 seconds the ESP32 asks the DHT11 for temperature and humidity.',
            do: [S('esp', 'dht', 'read?', 'read'), S('dht', 'esp', '28.4 °C', '28.4 °C, 61 %')] },
          { say: 'It turns the reading into JSON and pushes it to every open page. The phone adds a point to its graph.',
            do: [S('esp', 'p1', '{"t":28.4}', '{"t":28.4,"h":61.0}'), { check: 'p1', ok: true, text: 'graph +1' }] },
          { say: 'A minute later Phone 2 opens the page. The ESP32 first sends it the readings it missed.',
            do: [S('p2', 'esp', 'Upgrade', 'GET / (port 81) Upgrade: websocket'), { pipe: ['esp', 'p2'] },
              S('esp', 'p2', 'history ×30', '30 old readings'), { check: 'p2', ok: true, text: 'graph filled' }] },
          { say: 'From now on every new reading goes to both phones at once. No internet needed at all.',
            do: [S('dht', 'esp', '28.6 °C', '28.6 °C, 63 %'), PAR(S('esp', 'p1', '{"t":28.6}', '{"t":28.6,"h":63.0}'), S('esp', 'p2', '{"t":28.6}', '{"t":28.6,"h":63.0}'))] },
        ],
      };
    },
    lab06: function () {
      return {
        nodes: [esp('station', 16, 42), { id: 'rt', label: 'Router', icon: 'router', x: 54, y: 42, sub: 'IoT-Workshop' },
          { id: 'net', label: 'Internet', icon: 'globe', x: 88, y: 42, sub: '' }],
        links: [['esp', 'rt'], ['rt', 'net']],
        intro: 'Now the ESP32 joins an existing Wi-Fi, like your phone does at home. This is called station mode.',
        steps: [
          { say: 'WiFi.begin(): the ESP32 asks the router to join, with the Wi-Fi password.',
            do: [S('esp', 'rt', 'join', 'join IoT-Workshop (password)'), { check: 'esp', ok: 'warn', text: 'Connecting....' }] },
          { say: 'The router checks the password and lets it in.',
            do: [S('rt', 'esp', 'welcome', 'password ok'), { open: ['esp', 'rt'] }] },
          { say: 'The router gives the ESP32 an address on its network (DHCP), for example 192.168.1.23.',
            do: [S('rt', 'esp', 'IP', 'your address: 192.168.1.23'), { check: 'esp', ok: true, text: '192.168.1.23' }] },
          { say: 'Through the router the ESP32 can now reach the internet. Every lab from here starts like this.',
            do: [{ open: ['rt', 'net'] }, { check: 'rt', ok: true, text: 'signal -52 dBm' }] },
        ],
      };
    },
    lab07: function () {
      return {
        nodes: [{ id: 'lap', label: 'Laptop', icon: 'laptop', x: 12, y: 42, sub: 'on IoT-Workshop' },
          { id: 'rt', label: 'Router', icon: 'router', x: 38, y: 42, sub: 'IoT-Workshop' }, esp('AP + station', 64, 42),
          { id: 'ph', label: 'Phone', icon: 'smartphone', x: 90, y: 42, sub: 'on ESP32-g01' }],
        links: [['lap', 'rt'], ['rt', 'esp'], ['esp', 'ph']],
        intro: 'Both at once: the ESP32 joins the router AND keeps its own hotspot. One web server, two doors.',
        steps: [
          { say: 'WIFI_AP_STA: it joins the workshop Wi-Fi (address 192.168.1.23) and starts ESP32-g01 (192.168.4.1).',
            do: [{ open: ['lap', 'rt'] }, { open: ['rt', 'esp'] }, { open: ['esp', 'ph'] }, { check: 'esp', ok: true, text: '2 addresses' }] },
          { say: 'The laptop is on the workshop Wi-Fi. It opens http://192.168.1.23/on: the request goes through the router.',
            do: [S('lap', 'rt', 'GET /on', 'GET /on → 192.168.1.23'), S('rt', 'esp', 'GET /on', 'GET /on'), { led: 'esp', on: true }] },
          { say: 'The page comes back the same way.',
            do: [S('esp', 'rt', '200 page', '200 OK'), S('rt', 'lap', '200 page', '200 OK')] },
          { say: 'The phone is on the ESP32\'s own hotspot. It opens http://192.168.4.1/off directly, no router involved.',
            do: [S('ph', 'esp', 'GET /off', 'GET /off → 192.168.4.1'), { led: 'esp', on: false }, S('esp', 'ph', '200 page', '200 OK')] },
        ],
      };
    },
    lab08: function () {
      return {
        nodes: [esp('POST every 5 s', 12, 42), { id: 'rt', label: 'Router', icon: 'router', x: 36, y: 42, sub: '' },
          { id: 'srv', label: 'Node-RED', icon: 'server', x: 64, y: 42, sub: 'your-app.onrender.com' },
          { id: 'dash', label: 'Dashboard', icon: 'gauge', x: 90, y: 42, sub: '/dashboard' }],
        links: [['esp', 'rt'], ['rt', 'srv'], ['srv', 'dash']],
        intro: 'The ESP32 sends its readings to your own Node-RED on the internet, over HTTPS.',
        steps: [
          { say: 'Render only serves HTTPS, so first a TLS tunnel is set up through the router to Node-RED (setInsecure: encrypted, server not checked).',
            do: [{ open: ['esp', 'rt'] }, { open: ['rt', 'srv'] }, S('esp', 'rt', 'hello', 'ClientHello', { speed: 0.5 }), S('rt', 'srv', 'hello', 'ClientHello', { speed: 0.5 }),
              S('srv', 'rt', 'certificate', 'Certificate: *.onrender.com', { speed: 0.5 }), S('rt', 'esp', 'certificate', 'Certificate: *.onrender.com', { speed: 0.5 }),
              { tunnel: ['esp', 'rt'] }, { tunnel: ['rt', 'srv'] }] },
          { say: 'Inside the tunnel: POST /api/sensors with the reading as JSON.',
            do: [S('esp', 'rt', 'POST', 'POST /api/sensors {"temperature":28.4,"humidity":61}'), S('rt', 'srv', 'POST', 'POST /api/sensors {"temperature":28.4,"humidity":61}')] },
          { say: 'Node-RED checks it, remembers it and moves the gauges on the dashboard.',
            do: [{ open: ['srv', 'dash'] }, S('srv', 'dash', '28.4 °C', 'temperature 28.4'), { check: 'dash', ok: true, text: 'gauges move' }] },
          { say: 'It replies 200 OK (and the LED state). The Serial Monitor shows "-> HTTP 200".',
            do: [S('srv', 'rt', '200 OK', '200 OK {"ok":true,"led":"OFF"}'), S('rt', 'esp', '200 OK', '200 OK {"ok":true,"led":"OFF"}'), { check: 'esp', ok: true, text: 'HTTP 200' }] },
          { say: 'The connection closes. Five seconds later the whole thing starts again, handshake included.',
            do: [{ close: ['esp', 'rt'] }, { close: ['rt', 'srv'] }] },
        ],
      };
    },
    lab09: function () {
      return {
        nodes: [esp('asks every 5 s', 14, 42), { id: 'srv', label: 'Node-RED', icon: 'server', x: 54, y: 42, sub: 'GET /api/led' },
          { id: 'dash', label: 'Dashboard', icon: 'smartphone', x: 88, y: 42, sub: 'LED switch' }],
        links: [['esp', 'srv'], ['srv', 'dash']],
        intro: 'Node-RED can\'t call the ESP32 (it sits behind the router). So the ESP32 keeps asking.',
        steps: [
          { say: 'Every 5 s the ESP32 asks GET /api/led. Node-RED answers with the wanted state: OFF.',
            do: [S('esp', 'srv', 'GET /api/led', 'GET /api/led'), S('srv', 'esp', 'OFF', 'OFF')] },
          { say: 'You flip the dashboard switch to ON. Node-RED just stores it: it has no way to tell the ESP32.',
            do: [{ open: ['srv', 'dash'] }, S('dash', 'srv', 'ON', 'switch: ON'), { check: 'srv', ok: 'warn', text: 'led_cmd = ON' },
              S('srv', 'esp', 'ON', '', { blocked: true })] },
          { say: 'The ESP32 waits... count the seconds. Up to 5 seconds later it asks again.',
            do: [{ check: 'esp', ok: 'warn', text: 'waiting…' }] },
          { say: 'This time the answer is ON, and the LED lights. That delay is the price of polling.',
            do: [S('esp', 'srv', 'GET /api/led', 'GET /api/led'), S('srv', 'esp', 'ON', 'ON'), { led: 'esp', on: true }, { check: 'esp', ok: true, text: 'LED ON (late)' }] },
          { say: 'And it keeps asking every 5 s, even when nothing changes: 720 requests an hour.',
            do: [S('esp', 'srv', 'GET /api/led', 'GET /api/led'), S('srv', 'esp', 'ON', 'ON')] },
        ],
      };
    },
    lab10: function () {
      return {
        nodes: [esp('wss://…/ws/esp32', 14, 42), { id: 'srv', label: 'Node-RED', icon: 'server', x: 54, y: 42, sub: '/ws/esp32' },
          { id: 'dash', label: 'Dashboard', icon: 'smartphone', x: 88, y: 42, sub: 'gauges + switch' }],
        links: [['esp', 'srv'], ['srv', 'dash']],
        intro: 'One WebSocket to Node-RED that stays open: readings go up, LED commands come down.',
        steps: [
          { say: 'The ESP32 opens wss://your-app.onrender.com/ws/esp32: TLS first, then the WebSocket upgrade. The line stays open.',
            do: [S('esp', 'srv', 'Upgrade', 'GET /ws/esp32 Upgrade: websocket', { speed: 0.6 }), { tunnel: ['esp', 'srv'] }, { pipe: ['esp', 'srv'] }, { open: ['srv', 'dash'] }] },
          { say: 'Every 5 s a reading goes up the open line. No new connection, no handshake.',
            do: [S('esp', 'srv', 'reading', '{"temperature":28.4,"humidity":61}'), S('srv', 'dash', '28.4 °C', 'gauges')] },
          { say: 'You flip the switch to ON. Node-RED sends "ON" DOWN the same line, straight away.',
            do: [S('dash', 'srv', 'ON', 'switch: ON'), S('srv', 'esp', 'ON', 'ON'), { led: 'esp', on: true }] },
          { say: 'The ESP32 echoes "ON" back so the switch shows the real state. Instant, no polling.',
            do: [S('esp', 'srv', 'ON', 'ON'), S('srv', 'dash', 'LED ON', 'switch = ON'), { check: 'esp', ok: true, text: 'instant' }] },
        ],
      };
    },
    lab11: function () {
      return {
        nodes: [esp('publishes', 12, 42), { id: 'brk', label: 'Broker', icon: 'radio-tower', x: 44, y: 42, sub: 'broker.emqx.io:1883' },
          { id: 'srv', label: 'Node-RED', icon: 'server', x: 72, y: 42, sub: 'subscribed' },
          { id: 'dash', label: 'Dashboard', icon: 'gauge', x: 92, y: 42, sub: '' }],
        links: [['esp', 'brk'], ['brk', 'srv'], ['srv', 'dash']],
        intro: 'MQTT: the ESP32 and Node-RED never talk directly. Both connect to a broker in the middle.',
        steps: [
          { say: 'Node-RED connects to the public broker and SUBSCRIBES to ws/g01/sensors: "send me anything on this topic".',
            do: [S('srv', 'brk', 'SUBSCRIBE', 'SUBSCRIBE ws/g01/sensors'), { pipe: ['brk', 'srv'] }] },
          { say: 'The ESP32 connects too (port 1883, no password, no encryption) and keeps the line open.',
            do: [S('esp', 'brk', 'CONNECT', 'CONNECT client id esp32-48213'), { pipe: ['esp', 'brk'] }] },
          { say: 'Every 5 s it PUBLISHES a reading to the topic. It doesn\'t know or care who is listening.',
            do: [S('esp', 'brk', 'PUBLISH', 'PUBLISH ws/g01/sensors {"temperature":28.4,"humidity":61}')] },
          { say: 'The broker forwards it to every subscriber. Node-RED splits it and moves the gauges.',
            do: [S('brk', 'srv', 'sensors', 'ws/g01/sensors {"temperature":28.4,"humidity":61}'), { open: ['srv', 'dash'] }, S('srv', 'dash', '28.4 °C', 'gauges')] },
          { say: 'It\'s a public broker: anyone can subscribe to ws/# and read your data. Look at the snooper panel.',
            do: [{ flash: true, loot: ['temperature'] }] },
        ],
      };
    },
    lab12: function () {
      return {
        nodes: [esp('pub + sub', 12, 42), { id: 'brk', label: 'Broker', icon: 'radio-tower', x: 48, y: 42, sub: 'broker.emqx.io:1883' },
          { id: 'srv', label: 'Node-RED', icon: 'server', x: 86, y: 42, sub: 'switch + gauges' }],
        links: [['esp', 'brk'], ['brk', 'srv']],
        intro: 'Now messages go both ways through the broker: readings up, LED commands down, real state back.',
        steps: [
          { say: 'Both sides connect and subscribe: the ESP32 to ws/g01/led/set, Node-RED to sensors and led/state.',
            do: [S('esp', 'brk', 'SUBSCRIBE', 'SUBSCRIBE ws/g01/led/set'), S('srv', 'brk', 'SUBSCRIBE', 'SUBSCRIBE ws/g01/sensors, ws/g01/led/state'),
              { pipe: ['esp', 'brk'] }, { pipe: ['brk', 'srv'] }] },
          { say: 'Readings go up, as in Lab 11.',
            do: [S('esp', 'brk', 'sensors', 'PUBLISH ws/g01/sensors {"temperature":28.4}'), S('brk', 'srv', 'sensors', 'ws/g01/sensors {"temperature":28.4}')] },
          { say: 'You flip the switch: Node-RED publishes ON to ws/g01/led/set. The broker hands it to the ESP32.',
            do: [S('srv', 'brk', 'led/set ON', 'PUBLISH ws/g01/led/set ON'), S('brk', 'esp', 'led/set ON', 'ws/g01/led/set ON'), { led: 'esp', on: true }] },
          { say: 'The ESP32 reports what it really did on ws/g01/led/state, retained, so the switch moves to match.',
            do: [S('esp', 'brk', 'led/state ON', 'PUBLISH ws/g01/led/state ON (retained)'), S('brk', 'srv', 'led/state ON', 'ws/g01/led/state ON'), { check: 'srv', ok: true, text: 'switch = ON' }] },
          { say: 'Retained: the broker keeps the last state. A dashboard that opens later gets "ON" at once.',
            do: [{ check: 'brk', ok: true, text: 'keeps: led/state ON' }] },
        ],
      };
    },
    lab13: function () {
      return {
        nodes: [esp('setCACert + login', 14, 42), { id: 'brk', label: 'Your EMQX', icon: 'radio-tower', x: 50, y: 42, sub: '…emqxsl.com:8883' },
          { id: 'srv', label: 'Node-RED', icon: 'server', x: 86, y: 42, sub: 'TLS + login too' }],
        links: [['esp', 'brk'], ['brk', 'srv']],
        intro: 'Lab 12, made secure: your own broker, an encrypted tunnel, a certificate check and a password.',
        steps: [
          { say: 'TLS handshake on port 8883. The broker shows its certificate; the ESP32 checks it against ca_cert.h.',
            do: HAND({ to: 'brk', host: '…emqxsl.com', ca: 'DigiCert G2', file: 'ca_cert.h' }, 0.6) },
          { say: 'Inside the tunnel it logs in with the username and password you created in EMQX.',
            do: [S('esp', 'brk', 'CONNECT', 'CONNECT user esp32 password ********'), S('brk', 'esp', 'CONNACK', 'CONNACK accepted'), { check: 'brk', ok: true, text: 'login ok' }] },
          { say: 'Node-RED does the same: its own tunnel and its own login.',
            do: [{ tunnel: ['brk', 'srv'] }, S('srv', 'brk', 'CONNECT', 'CONNECT user nodered password ********')] },
          { say: 'Now readings and LED commands travel exactly as in Lab 12, but locked.',
            do: [S('esp', 'brk', 'sensors', 'PUBLISH ws/g01/sensors {"temperature":28.4}'), S('brk', 'srv', 'sensors', 'ws/g01/sensors {"temperature":28.4}'),
              S('srv', 'brk', 'led/set ON', 'PUBLISH ws/g01/led/set ON'), S('brk', 'esp', 'led/set ON', 'ws/g01/led/set ON'), { led: 'esp', on: true }] },
          { say: 'Look at the snooper: only scrambled bytes. No topics, no readings, no password.',
            do: [{ flash: true, loot: [] }] },
        ],
      };
    },
    lab14: function () {
      return {
        nodes: [{ id: 'you', label: 'You', icon: 'message-square', x: 10, y: 42, sub: 'chat card' },
          { id: 'srv', label: 'Node-RED', icon: 'server', x: 36, y: 42, sub: 'AI tab' },
          { id: 'ai', label: 'Groq AI', icon: 'sparkles', x: 62, y: 18, sub: 'gpt-oss-20b' },
          { id: 'brk', label: 'Broker', icon: 'radio-tower', x: 62, y: 68, sub: 'led/set' }, esp('Lab 12 or 13', 90, 68)],
        links: [['you', 'srv'], ['srv', 'ai'], ['srv', 'brk'], ['brk', 'esp']],
        intro: 'Ask your device in plain English. A big AI in the cloud decides; the ESP32 does the switching.',
        steps: [
          { say: 'You type "It\'s getting dark, help me" into the chat card on the dashboard.',
            do: [{ open: ['you', 'srv'] }, S('you', 'srv', 'question', 'It\'s getting dark, help me')] },
          { say: 'Node-RED adds the latest readings and one tool the AI may use, set_led, and sends it all to Groq.',
            do: [{ open: ['srv', 'ai'] }, S('srv', 'ai', 'question + readings', 'question, light 12 %, LED OFF, tool set_led')] },
          { say: 'The AI decides to use the tool: set_led("ON").',
            do: [S('ai', 'srv', 'set_led ON', 'tool call: set_led {"state":"ON"}'), { check: 'ai', ok: true, text: 'decided' }] },
          { say: 'Node-RED turns that into an MQTT message on led/set, exactly like the dashboard switch does.',
            do: [{ pipe: ['srv', 'brk'] }, { pipe: ['brk', 'esp'] }, S('srv', 'brk', 'led/set ON', 'PUBLISH ws/g01/led/set ON'), S('brk', 'esp', 'led/set ON', 'ws/g01/led/set ON'), { led: 'esp', on: true }] },
          { say: 'Node-RED tells the AI it worked, and the AI writes the answer you see in the chat.',
            do: [S('srv', 'ai', 'done', 'set_led: ok'), S('ai', 'srv', 'answer', 'I turned the light on for you.'), S('srv', 'you', 'answer', 'I turned the light on for you.')] },
        ],
      };
    },
    lab15: function () {
      return {
        nodes: [{ id: 'ldr', label: 'LDR', icon: 'sun', x: 10, y: 42, sub: 'GPIO 34' }, esp('', 36, 42),
          { id: 'pc', label: 'Trainer page', icon: 'laptop', x: 64, y: 42, sub: 'Chrome, USB' },
          { id: 'net', label: 'Cloud', icon: 'cloud', x: 92, y: 18, sub: 'not needed' }],
        links: [['ldr', 'esp'], ['esp', 'pc'], ['pc', 'net']],
        intro: 'TinyML: train a tiny model in the browser, then the ESP32 runs it by itself, offline.',
        steps: [
          { say: 'Part 1: the collect sketch reads the light sensor 20 times a second and prints each number over USB.',
            do: [{ open: ['ldr', 'esp'] }, { open: ['esp', 'pc'] }, S('ldr', 'esp', 'light', 'analogRead 2310'), S('esp', 'pc', '2310', '2310')] },
          { say: 'You record examples of each gesture (idle, covered, waving). The page trains a small neural network in seconds.',
            do: [S('esp', 'pc', 'readings', 'many readings…'), { check: 'pc', ok: true, text: 'trained 95 %' }] },
          { say: 'Download sketch: the page writes your trained weights into C code. You upload it to the ESP32.',
            do: [S('pc', 'esp', 'model.ino', 'lab15_tinyml_model.ino (76 numbers)'), { check: 'esp', ok: true, text: 'model inside' }] },
          { say: 'Now the ESP32 decides by itself: every 250 ms it reads the light, computes features, runs the network.',
            do: [S('ldr', 'esp', 'wave', 'light jumps up and down'), { check: 'esp', ok: true, text: 'waving 97 %' }, { led: 'esp', on: true }] },
          { say: 'Unplug the router if you like: no Wi-Fi, no cloud. That\'s AI on the chip.',
            do: [S('esp', 'net', '?', '', { blocked: true }), { check: 'net', ok: false, text: 'not used' }] },
        ],
      };
    },
    lab03: function () {
      return {
        nodes: [esp('hotspot 192.168.4.1', 22, 42), { id: 'ph', label: 'Phone', icon: 'smartphone', x: 78, y: 42, sub: 'joined ESP32-g01' }],
        links: [['esp', 'ph']],
        intro: 'The ESP32 makes its own Wi-Fi. Your phone joins it, and the ESP32 is also the web server.',
        steps: [
          { say: 'The ESP32 starts a hotspot called ESP32-g01. No router, no internet: just the board.',
            do: [{ check: 'esp', ok: true, text: 'Wi-Fi: ESP32-g01' }] },
          { say: 'Your phone joins that Wi-Fi and gets an address from the ESP32.',
            do: [S('ph', 'esp', 'join', 'join ESP32-g01 (password 12345678)'), S('esp', 'ph', 'IP', 'your address: 192.168.4.2'), { open: ['esp', 'ph'] }] },
          { say: 'The browser asks for the home page: GET /. The ESP32 answers with the HTML that has the two buttons.',
            do: [S('ph', 'esp', 'GET /', 'GET / HTTP/1.1'), S('esp', 'ph', '200 page', '200 OK <html>…ON…OFF…</html>')] },
          { say: 'You tap ON. The browser opens /on, and the handler switches the LED on before replying.',
            do: [S('ph', 'esp', 'GET /on', 'GET /on HTTP/1.1'), { led: 'esp', on: true }, S('esp', 'ph', '200 page', '200 OK (same page)')] },
          { say: 'Tap OFF: GET /off, LED off. Every tap is a new request, and the page reloads each time.',
            do: [S('ph', 'esp', 'GET /off', 'GET /off HTTP/1.1'), { led: 'esp', on: false }, S('esp', 'ph', '200 page', '200 OK (same page)')] },
        ],
      };
    },
  };
})();
