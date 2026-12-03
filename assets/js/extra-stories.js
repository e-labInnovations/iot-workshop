/* Animated scenes for the extras (see lab-stories.js for the format). */
(function () {
  var H = NETSIM.helpers, S = H.S, PAR = H.PAR;
  // the usual cast: ESP32 ↔ broker ↔ Node-RED ↔ dashboard
  var ESP = function (sub) { return { id: 'esp', label: 'ESP32', icon: 'cpu', x: 11, y: 42, sub: sub || '', led: true }; };
  var BRK = { id: 'brk', label: 'Broker', icon: 'radio-tower', x: 37, y: 42, sub: 'broker.emqx.io' };
  var NR = function (sub) { return { id: 'nr', label: 'Node-RED', icon: 'workflow', x: 63, y: 42, sub: sub || 'your flow' }; };
  var DASH = function (sub) { return { id: 'dash', label: 'Dashboard', icon: 'smartphone', x: 89, y: 42, sub: sub || '/dashboard' }; };
  var CAST = function (espSub, nrSub, dashSub) { return [ESP(espSub), BRK, NR(nrSub), DASH(dashSub)]; };
  var LINKS = [['esp', 'brk'], ['brk', 'nr'], ['nr', 'dash']];
  var CONNECT = { say: 'The ESP32 joins the Wi-Fi and connects to the broker. Node-RED is connected to the same broker.',
    do: [S('esp', 'brk', 'CONNECT', 'CONNECT esp32-12345'), { pipe: ['esp', 'brk'] }, { pipe: ['brk', 'nr'] }, { open: ['nr', 'dash'] }] };

  window.DOC_STORIES = Object.assign(window.DOC_STORIES || {}, {
    extra01: function () {
      return {
        nodes: CAST('button on GPIO 19', 'counts presses', 'pop-up'), links: LINKS,
        intro: 'Press the button on the board, and a pop-up appears on the dashboard.',
        steps: [
          CONNECT,
          { say: 'Node-RED subscribes to ws/g01/button, so the broker will pass on anything sent there.',
            do: [S('nr', 'brk', 'SUBSCRIBE', 'SUBSCRIBE ws/g01/button')] },
          { say: 'You press the button. The ESP32 publishes one short message: "pressed".',
            do: [{ check: 'esp', ok: true, text: 'button pressed' }, S('esp', 'brk', 'pressed', 'PUBLISH ws/g01/button pressed')] },
          { say: 'The broker forwards it to Node-RED, which adds 1 to the count and remembers the time.',
            do: [S('brk', 'nr', 'pressed', 'ws/g01/button pressed'), { check: 'nr', ok: true, text: 'presses: 1' }] },
          { say: 'Node-RED tells the dashboard: a pop-up "Button pressed! (1)" and the updated count.',
            do: [S('nr', 'dash', 'pop-up', 'Button pressed! (1)'), { check: 'dash', ok: true, text: 'Button pressed! (1)' }] },
        ],
      };
    },

    extra02: function () {
      return {
        nodes: CAST('last will: offline', 'badge + time', 'Device: ?'), links: LINKS,
        intro: 'The dashboard knows whether the ESP32 is online, even when the ESP32 can\'t tell it.',
        steps: [
          { say: 'When the ESP32 connects, it leaves a "last will" with the broker: if I vanish, tell everyone "offline".',
            do: [S('esp', 'brk', 'CONNECT + will', 'CONNECT, will: ws/g01/status = offline (retained)'), { pipe: ['esp', 'brk'] }, { pipe: ['brk', 'nr'] }, { open: ['nr', 'dash'] }] },
          { say: 'Then it publishes "online", retained, so anyone who subscribes later sees it at once.',
            do: [S('esp', 'brk', 'online', 'PUBLISH ws/g01/status online (retained)'), S('brk', 'nr', 'online', 'ws/g01/status online'), S('nr', 'dash', '🟢 online', 'Device: online')] },
          { say: 'Now pull the USB cable. The ESP32 can\'t send anything: it has no power.',
            do: [{ close: ['esp', 'brk'] }, { check: 'esp', ok: false, text: 'unplugged' }] },
          { say: 'The broker stops hearing from it. After the keep-alive time (about 20 s) it gives up on the ESP32.',
            do: [{ check: 'brk', ok: 'warn', text: 'no ping for 20 s' }] },
          { say: 'So the broker itself publishes the last will, "offline", and the dashboard turns red.',
            do: [S('brk', 'nr', 'offline', 'ws/g01/status offline (sent by the broker)'), S('nr', 'dash', '🔴 offline', 'Device: offline'), { check: 'dash', ok: false, text: '🔴 offline' }] },
        ],
      };
    },

    extra03: function () {
      return {
        nodes: CAST('PWM on GPIO 2', 'slider', 'Brightness %'), links: LINKS,
        intro: 'Drag a slider on the dashboard, and the LED gets brighter or dimmer.',
        steps: [
          { say: 'The ESP32 connects and subscribes to ws/g01/led/level.',
            do: [S('esp', 'brk', 'SUBSCRIBE', 'SUBSCRIBE ws/g01/led/level'), { pipe: ['esp', 'brk'] }, { pipe: ['brk', 'nr'] }, { open: ['nr', 'dash'] }] },
          { say: 'You drag the slider to 70. The dashboard tells Node-RED.',
            do: [S('dash', 'nr', '70', 'slider: 70')] },
          { say: 'Node-RED publishes 70 to ws/g01/led/level, retained, so a restarted ESP32 gets it back.',
            do: [S('nr', 'brk', '70', 'PUBLISH ws/g01/led/level 70 (retained)'), S('brk', 'esp', '70', 'ws/g01/led/level 70')] },
          { say: 'The ESP32 turns 70 % into a PWM value (70 × 255 / 100 = 178) and the LED glows at 70 %.',
            do: [{ led: 'esp', on: true }, { check: 'esp', ok: true, text: 'analogWrite 178' }] },
          { say: 'It reports back on ws/g01/led/level/state, and the dashboard shows "LED is at 70".',
            do: [S('esp', 'brk', '70', 'PUBLISH ws/g01/led/level/state 70'), S('brk', 'nr', '70', 'ws/g01/led/level/state 70'), S('nr', 'dash', 'LED is at 70', 'LED is at 70')] },
        ],
      };
    },

    extra04: function () {
      return {
        nodes: CAST('LDR on GPIO 34', 'rule: dark → ON', 'dark below 30 %'), links: LINKS,
        intro: 'The light sensor reports to Node-RED, and Node-RED decides when the LED turns on.',
        steps: [
          CONNECT,
          { say: 'Every 2 s the ESP32 publishes how bright the room is: 55 %. Bright enough.',
            do: [S('esp', 'brk', '55', 'PUBLISH ws/g01/light 55'), S('brk', 'nr', '55', 'ws/g01/light 55'), { check: 'nr', ok: true, text: '55 % ≥ 30 %: OFF' }] },
          { say: 'You cover the sensor. The next reading is 12 %, below the slider\'s 30 %.',
            do: [S('esp', 'brk', '12', 'PUBLISH ws/g01/light 12'), S('brk', 'nr', '12', 'ws/g01/light 12'), { check: 'nr', ok: 'warn', text: '12 % < 30 %: dark!' }] },
          { say: 'The rule lives in Node-RED: it publishes ON to ws/g01/led/set, and the LED turns on.',
            do: [S('nr', 'brk', 'ON', 'PUBLISH ws/g01/led/set ON'), S('brk', 'esp', 'ON', 'ws/g01/led/set ON'), { led: 'esp', on: true }] },
          { say: 'The ESP32 reports led/state ON, and the dashboard shows it. Move the slider and the rule changes: no new code on the chip.',
            do: [S('esp', 'brk', 'state ON', 'PUBLISH ws/g01/led/state ON'), S('brk', 'nr', 'state ON', 'ws/g01/led/state ON'), S('nr', 'dash', 'LED ON', 'LED (from the ESP32): ON')] },
        ],
      };
    },

    extra05: function () {
      return {
        nodes: CAST('DHT11 + LED', 'too hot?', 'alert above 32 °C'), links: LINKS,
        intro: 'Node-RED watches the temperature and raises the alarm once when it gets too hot.',
        steps: [
          CONNECT,
          { say: 'Every 5 s the ESP32 publishes its readings. 29.5 °C is under the 32 °C limit: nothing happens.',
            do: [S('esp', 'brk', '29.5 °C', 'PUBLISH ws/g01/sensors {"temperature":29.5,"humidity":61}'), S('brk', 'nr', '29.5 °C', 'ws/g01/sensors 29.5 °C'), { check: 'nr', ok: true, text: '29.5 < 32' }] },
          { say: 'You hold the sensor and it warms up: 33.1 °C. That crosses the limit.',
            do: [S('esp', 'brk', '33.1 °C', 'PUBLISH ws/g01/sensors {"temperature":33.1,"humidity":58}'), S('brk', 'nr', '33.1 °C', 'ws/g01/sensors 33.1 °C'), { check: 'nr', ok: false, text: 'too hot!' }] },
          { say: 'Node-RED sends ON to ws/g01/alarm and shows a pop-up, only once per crossing, not every 5 s.',
            do: [PAR(S('nr', 'brk', 'alarm ON', 'PUBLISH ws/g01/alarm ON'), S('nr', 'dash', 'Too hot!', 'Too hot: 33.1 °C'))] },
          { say: 'The ESP32 gets the alarm and blinks its LED fast until the temperature drops back under the limit.',
            do: [S('brk', 'esp', 'alarm ON', 'ws/g01/alarm ON'), { led: 'esp', on: true }, { check: 'esp', ok: 'warn', text: 'blinking fast' }] },
        ],
      };
    },

    extra06: function () {
      return {
        nodes: CAST('obeys led/set', 'clock every 30 s', 'on 18:30, off 22:00'), links: LINKS,
        intro: 'Node-RED is the clock: it switches the LED at the times you set on the dashboard.',
        steps: [
          CONNECT,
          { say: 'You set the times on the dashboard: LED on at 18:30, off at 22:00. Node-RED remembers them.',
            do: [S('dash', 'nr', '18:30 / 22:00', 'on at 18:30, off at 22:00')] },
          { say: 'Every 30 s Node-RED looks at the clock (in India time). 18:29: still before the on time.',
            do: [{ check: 'nr', ok: true, text: 'tick: 18:29' }] },
          { say: '18:30: time to switch on. Node-RED publishes ON to ws/g01/led/set.',
            do: [{ check: 'nr', ok: 'warn', text: 'tick: 18:30 → ON' }, S('nr', 'brk', 'ON', 'PUBLISH ws/g01/led/set ON'), S('brk', 'esp', 'ON', 'ws/g01/led/set ON'), { led: 'esp', on: true }] },
          { say: 'The ESP32 confirms on led/state, and the dashboard shows the next action: off at 22:00.',
            do: [S('esp', 'brk', 'state ON', 'PUBLISH ws/g01/led/state ON'), S('brk', 'nr', 'state ON', 'ws/g01/led/state ON'), S('nr', 'dash', 'next: off 22:00', 'LED ON, next off at 22:00')] },
        ],
      };
    },

    extra07: function () {
      return {
        nodes: [
          { id: 'esp', label: 'ESP32', icon: 'cpu', x: 11, y: 26, sub: 'DHT11: inside' },
          { id: 'brk', label: 'Broker', icon: 'radio-tower', x: 37, y: 26, sub: 'broker.emqx.io' },
          { id: 'nr', label: 'Node-RED', icon: 'workflow', x: 63, y: 26, sub: 'compare' },
          { id: 'wx', label: 'Open-Meteo', icon: 'cloud-sun', x: 63, y: 72, sub: 'free weather API' },
          { id: 'dash', label: 'Dashboard', icon: 'smartphone', x: 89, y: 26, sub: 'inside vs outside' },
        ],
        links: [['esp', 'brk'], ['brk', 'nr'], ['nr', 'dash'], ['nr', 'wx']],
        intro: 'Your room\'s temperature from the DHT11, next to the real weather outside.',
        steps: [
          CONNECT,
          { say: 'Every 5 s the ESP32 publishes the inside reading: 31.5 °C.',
            do: [S('esp', 'brk', '31.5 °C', 'PUBLISH ws/g01/sensors {"temperature":31.5,"humidity":60}'), S('brk', 'nr', '31.5 °C', 'ws/g01/sensors 31.5 °C')] },
          { say: 'Every 10 minutes Node-RED asks Open-Meteo for the weather at Vengara: an ordinary HTTP GET.',
            do: [{ open: ['nr', 'wx'] }, S('nr', 'wx', 'GET', 'GET api.open-meteo.com/v1/forecast?latitude=11.05&longitude=75.98')] },
          { say: 'It answers with JSON: 24.7 °C and 92 % outside.',
            do: [S('wx', 'nr', '24.7 °C', '{"current":{"temperature_2m":24.7,"relative_humidity_2m":92}}'), { close: ['nr', 'wx'] }] },
          { say: 'Node-RED puts both on the dashboard and works out the difference.',
            do: [S('nr', 'dash', 'in 31.5 / out 24.7', 'Inside is 6.8 °C warmer'), { check: 'dash', ok: true, text: 'Inside is 6.8 °C warmer' }] },
        ],
      };
    },

    extra08: function () {
      return {
        nodes: CAST('blinks Morse', 'check message', 'Message to blink'), links: LINKS,
        intro: 'Type a word on the dashboard, and the LED blinks it in Morse code.',
        steps: [
          { say: 'The ESP32 connects and subscribes to ws/g01/morse.',
            do: [S('esp', 'brk', 'SUBSCRIBE', 'SUBSCRIBE ws/g01/morse'), { pipe: ['esp', 'brk'] }, { pipe: ['brk', 'nr'] }, { open: ['nr', 'dash'] }] },
          { say: 'You type SOS and press Enter. Node-RED checks it (letters and digits only) and shows the dots and dashes.',
            do: [S('dash', 'nr', 'SOS', 'Message to blink: SOS'), S('nr', 'dash', '... --- ...', 'Morse code: ... --- ...')] },
          { say: 'Node-RED publishes the text to ws/g01/morse. The broker passes it to the ESP32.',
            do: [S('nr', 'brk', 'SOS', 'PUBLISH ws/g01/morse SOS'), S('brk', 'esp', 'SOS', 'ws/g01/morse SOS')] },
          { say: 'The ESP32 looks up each letter and blinks it: short (200 ms) for a dot, long (600 ms) for a dash.',
            do: [{ led: 'esp', on: true }, { check: 'esp', ok: true, text: '· · ·  — — —  · · ·' }, { led: 'esp', on: false }, { led: 'esp', on: true }, { led: 'esp', on: false }] },
          { say: 'When it\'s done it publishes ws/g01/morse/done, and the dashboard says Done.',
            do: [S('esp', 'brk', 'done', 'PUBLISH ws/g01/morse/done SOS'), S('brk', 'nr', 'done', 'ws/g01/morse/done SOS'), S('nr', 'dash', 'Done: SOS', 'Status: Done: SOS')] },
        ],
      };
    },

    extra09: function () {
      return {
        nodes: [
          { id: 'esp', label: 'Your ESP32', icon: 'cpu', x: 12, y: 26, sub: 'group g01', led: true },
          { id: 'brk', label: 'Broker', icon: 'radio-tower', x: 50, y: 26, sub: 'broker.emqx.io' },
          { id: 'esp2', label: "Friend's ESP32", icon: 'cpu', x: 88, y: 26, sub: 'group g02', led: true },
          { id: 'dash', label: 'Your dashboard', icon: 'smartphone', x: 50, y: 74, sub: 'Node-RED' },
        ],
        links: [['esp', 'brk'], ['brk', 'esp2'], ['brk', 'dash']],
        intro: 'Two groups, one broker: your button switches your friend\'s LED.',
        steps: [
          { say: 'Both ESP32s connect to the same public broker. Each subscribes to its own poke topic.',
            do: [PAR(S('esp', 'brk', 'SUB g01/poke', 'SUBSCRIBE ws/g01/poke'), S('esp2', 'brk', 'SUB g02/poke', 'SUBSCRIBE ws/g02/poke')), { pipe: ['esp', 'brk'] }, { pipe: ['brk', 'esp2'] }, { pipe: ['brk', 'dash'] }] },
          { say: 'You press your button. Your ESP32 publishes "toggle" to your FRIEND\'s topic: ws/g02/poke.',
            do: [{ check: 'esp', ok: true, text: 'button pressed' }, S('esp', 'brk', 'toggle', 'PUBLISH ws/g02/poke toggle')] },
          { say: 'The topic is the address. The broker delivers it only to whoever subscribed to ws/g02/poke: your friend.',
            do: [S('brk', 'esp2', 'toggle', 'ws/g02/poke toggle'), { led: 'esp2', on: true }] },
          { say: 'Your friend\'s LED switches on, and their board reports it on ws/g02/poke/seen.',
            do: [S('esp2', 'brk', 'seen ON', 'PUBLISH ws/g02/poke/seen ON')] },
          { say: 'The dashboard can poke too: the "Poke my friend" button sends the same toggle, and your own pokes show up as pop-ups.',
            do: [S('dash', 'brk', 'toggle', 'PUBLISH ws/g02/poke toggle'), S('brk', 'esp2', 'toggle', 'ws/g02/poke toggle'), { led: 'esp2', on: false }] },
        ],
      };
    },
      extra10: function () {
      return {
        nodes: [
          { id: 'esp', label: 'ESP32', icon: 'cpu', x: 10, y: 40, sub: 'button + DHT11', led: true },
          { id: 'brk', label: 'Broker', icon: 'radio-tower', x: 35, y: 40, sub: 'broker.emqx.io' },
          { id: 'nr', label: 'Node-RED', icon: 'server', x: 62, y: 40, sub: 'Extra 10 tab' },
          { id: 'tg', label: 'Telegram', icon: 'send', x: 90, y: 40, sub: 'your phone' },
        ],
        links: [['esp', 'brk'], ['brk', 'nr'], ['nr', 'tg']],
        intro: 'Your phone buzzes when someone presses the button, or when the room gets too hot.',
        steps: [
          { say: 'Node-RED subscribes to the button and sensors topics, and logs in to Telegram with your bot token.',
            do: [S('nr', 'brk', 'SUBSCRIBE', 'SUBSCRIBE ws/g01/button, ws/g01/sensors'), { pipe: ['esp', 'brk'] }, { pipe: ['brk', 'nr'] }, { open: ['nr', 'tg'] }] },
          { say: 'Someone presses the button. The ESP32 publishes "pressed".',
            do: [{ check: 'esp', ok: true, text: 'button pressed' }, S('esp', 'brk', 'pressed', 'PUBLISH ws/g01/button pressed'), S('brk', 'nr', 'pressed', 'ws/g01/button pressed')] },
          { say: 'Node-RED turns it into a Telegram message for your chat id. The bot sends it to your phone.',
            do: [S('nr', 'tg', '🔔 pressed', 'sendMessage: Someone pressed the button at 10:42')] },
          { say: 'Readings arrive every 5 s. While they stay under the limit (32 °C), Node-RED stays quiet.',
            do: [S('esp', 'brk', '29.8 °C', 'PUBLISH ws/g01/sensors {"temperature":29.8}'), S('brk', 'nr', '29.8 °C', 'ws/g01/sensors')] },
          { say: 'The first reading over the limit sends one alert. The next hot readings don\'t repeat it.',
            do: [S('esp', 'brk', '33.1 °C', 'PUBLISH ws/g01/sensors {"temperature":33.1}'), S('brk', 'nr', '33.1 °C', 'ws/g01/sensors'), S('nr', 'tg', '🔥 33.1 °C', 'sendMessage: Too hot: 33.1 °C (limit 32 °C)')] },
        ],
      };
    },

    extra11: function () {
      return {
        nodes: [
          { id: 'tg', label: 'Telegram', icon: 'send', x: 10, y: 40, sub: 'you: /on' },
          { id: 'nr', label: 'Node-RED', icon: 'server', x: 37, y: 40, sub: 'Extra 11 tab' },
          { id: 'brk', label: 'Broker', icon: 'radio-tower', x: 63, y: 40, sub: 'broker.emqx.io' },
          { id: 'esp', label: 'ESP32', icon: 'cpu', x: 90, y: 40, sub: 'LED on GPIO 2', led: true },
        ],
        links: [['tg', 'nr'], ['nr', 'brk'], ['brk', 'esp']],
        intro: 'Send /on to your bot and the LED on your desk lights up. The bot tells you it really did.',
        steps: [
          { say: 'The ESP32 subscribes to led/set. Node-RED asks Telegram for new messages every 0.3 s.',
            do: [S('esp', 'brk', 'SUBSCRIBE', 'SUBSCRIBE ws/g01/led/set'), { pipe: ['esp', 'brk'] }, { pipe: ['brk', 'nr'] }, { open: ['tg', 'nr'] }] },
          { say: 'You type /on in the chat. The /on command node in Node-RED catches it.',
            do: [S('tg', 'nr', '/on', 'message from chat 12345: /on')] },
          { say: 'Node-RED remembers who asked, and publishes ON to ws/g01/led/set.',
            do: [S('nr', 'brk', 'ON', 'PUBLISH ws/g01/led/set ON'), S('brk', 'esp', 'ON', 'ws/g01/led/set ON'), { led: 'esp', on: true }] },
          { say: 'The ESP32 switches the LED and reports the real state on led/state.',
            do: [S('esp', 'brk', 'state ON', 'PUBLISH ws/g01/led/state ON (retained)'), S('brk', 'nr', 'state ON', 'ws/g01/led/state ON')] },
          { say: 'Node-RED answers the person who asked: "The LED is ON". No answer means the ESP32 is offline.',
            do: [S('nr', 'tg', '💡 ON', 'sendMessage to 12345: The LED is ON')] },
        ],
      };
    },

    extra12: function () {
      return {
        nodes: [
          { id: 'esp', label: 'ESP32', icon: 'cpu', x: 10, y: 40, sub: 'DHT11 every 5 s', led: true },
          { id: 'brk', label: 'Broker', icon: 'radio-tower', x: 35, y: 40, sub: 'broker.emqx.io' },
          { id: 'nr', label: 'Node-RED', icon: 'server', x: 62, y: 40, sub: 'keeps the latest' },
          { id: 'tg', label: 'Telegram', icon: 'send', x: 90, y: 40, sub: 'you: /temp' },
        ],
        links: [['esp', 'brk'], ['brk', 'nr'], ['nr', 'tg']],
        intro: 'Ask your room how it feels, from anywhere: /temp.',
        steps: [
          { say: 'The ESP32 publishes a reading every 5 seconds.',
            do: [{ pipe: ['esp', 'brk'] }, { pipe: ['brk', 'nr'] }, { open: ['nr', 'tg'] }, S('esp', 'brk', '28.4 °C', 'PUBLISH ws/g01/sensors {"temperature":28.4,"humidity":61}')] },
          { say: 'Node-RED keeps only the latest one, with the time it arrived. Nothing is sent to Telegram yet.',
            do: [S('brk', 'nr', '28.4 °C', 'ws/g01/sensors'), { check: 'nr', ok: true, text: 'last: 28.4 °C, 61 %' }] },
          { say: 'You send /temp to your bot. The command node catches it.',
            do: [S('tg', 'nr', '/temp', 'message from chat 12345: /temp')] },
          { say: 'Node-RED answers straight away from its memory, with how old the reading is.',
            do: [S('nr', 'tg', '🌡 28.4 °C', 'sendMessage: 28.4 °C, 61 % (measured 3 s ago)')] },
          { say: 'If the ESP32 stops, the answer still comes, but it says the reading is old: that\'s your clue the board is offline.',
            do: [{ check: 'nr', ok: 'warn', text: 'last reading 4 min ago' }, S('tg', 'nr', '/temp', 'message: /temp'), S('nr', 'tg', '⚠️ old', 'sendMessage: 28.4 °C (measured 4 min ago) That\'s old')] },
        ],
      };
    },
  });
})();
