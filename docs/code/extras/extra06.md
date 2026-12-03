# Extra 6 code: LED scheduler
{% raw %}

[← All sketches](../) · [All extras](./) · [Source: `firmware/extras/x06_scheduler`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x06_scheduler/x06_scheduler.ino) · [Next: Extra 7 →](extra07.md)

**What it does:** on the dashboard you pick two times, "LED on at 18:30" and "LED off at 22:00". Node-RED checks the clock every 30 seconds and sends `ON` or `OFF` to the ESP32 when the time comes. With a relay on GPIO 2 instead of the LED, that's a real timer for a lamp, a fan or a water pump.

**The point:** the ESP32 has no clock and no timetable. It just obeys `ON` / `OFF`. The **schedule lives in Node-RED**, so you can change it from your phone at any time. This is also a lesson in **time zones**: servers like Render run on UTC, not Indian time.

## How it's connected

<div class="ns-doc" data-story="extra06" data-snoop="0"></div>

## Parts

| Part | Wiring |
|---|---|
| LED | the on-board LED on GPIO 2 (nothing to wire) |
| Relay (optional) | IN → GPIO 2, see the relay note in [hardware](../../hardware.md) |

## The topics

| Topic | Direction | Payload | Who sends it |
|---|---|---|---|
| `ws/g01/led/set` | Node-RED → ESP32 | `ON` or `OFF` | the scheduler, only when the time crosses "on at" or "off at" |
| `ws/g01/led/state` | ESP32 → Node-RED | `ON` or `OFF` | the ESP32, after it switched |

These are Lab 12's LED topics. The starter flow's **LED** switch still works too: you can override the schedule by hand until the next on/off time.

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](../libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | ESP32 core (built in) | Join the workshop Wi-Fi, and provides `WiFiClient`. |
| `<PubSubClient.h>` | Install: *PubSubClient* by Nick O'Leary | Talks MQTT. |

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |
| PubSubClient | Nick O'Leary | Library Manager: search `PubSubClient`, pick the one *by Nick O'Leary* | 2.8 | [knolleary/pubsubclient](https://github.com/knolleary/pubsubclient) |

<!-- libs:end -->

## What's new compared with Lab 12

This sketch is **Lab 12 with the sensor part removed**: no DHT11, no `sensors` topic, no timer in `loop()`. What's left is the smallest useful MQTT device: subscribe to a command, obey it, report back. All the new work happens in Node-RED.

## The whole sketch

```cpp
// Extra 6: LED scheduler
//
// The ESP32 just obeys ON / OFF. The clock and the timetable live in Node-RED:
// set "on at" and "off at" on the dashboard and the LED follows the time of day.
//   subscribes  ws/<group>/led/set     ON / OFF from Node-RED
//   publishes   ws/<group>/led/state   the LED's real state
//
// Needs: nothing extra. LED: on-board (GPIO 2), or a relay on GPIO 2 for a real lamp.
// Node-RED: import nodered-flow.json from this folder (tab "Extra 6: LED scheduler").
// Library: "PubSubClient" by Nick O'Leary

#include <WiFi.h>
#include <PubSubClient.h>

#define WIFI_SSID    "IoT-Workshop"
#define WIFI_PASS    "change-me"
#define TOPIC_SET    "ws/g01/led/set"      // change g01 to your group
#define TOPIC_STATE  "ws/g01/led/state"
#define LED_PIN      2

WiFiClient net;
PubSubClient mqtt(net);

// Called when Node-RED sends ON or OFF
void onMessage(char* topic, byte* payload, unsigned int length) {
  String msg = "";
  for (int i = 0; i < length; i++) msg += (char)payload[i];
  Serial.println("Schedule says " + msg);

  if (msg == "ON") digitalWrite(LED_PIN, HIGH);
  if (msg == "OFF") digitalWrite(LED_PIN, LOW);
  mqtt.publish(TOPIC_STATE, msg.c_str(), true);
}

void connectMqtt() {
  while (!mqtt.connected()) {
    Serial.print("MQTT connecting... ");
    String clientId = "esp32-" + String(random(100000));
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("connected");
      mqtt.subscribe(TOPIC_SET);
    } else {
      Serial.print("failed, state ");
      Serial.println(mqtt.state());
      delay(2000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");

  mqtt.setServer("broker.emqx.io", 1883);
  mqtt.setCallback(onMessage);
}

void loop() {
  connectMqtt();
  mqtt.loop();
}
```

## Line by line

### Settings and objects

```cpp
#define TOPIC_SET    "ws/g01/led/set"      // change g01 to your group
#define TOPIC_STATE  "ws/g01/led/state"
#define LED_PIN      2

WiFiClient net;
PubSubClient mqtt(net);
```

The command topic, the state topic, the LED pin, and the MQTT client on a plain TCP connection. All from [Lab 12](../lab12.md#objects).

### `onMessage()`, `connectMqtt()`, `setup()`

Unchanged from Lab 12 ([callback](../lab12.md#the-callback-onmessage), [connecting](../lab12.md#connecting-to-the-broker-connectmqtt)): build the text, switch the LED, publish the real state with the retain flag; connect with a random client ID and subscribe to `led/set`; join Wi-Fi in `setup()`. The only change is the Serial message: `Schedule says ON`.

### `loop()`

```cpp
void loop() {
  connectMqtt();
  mqtt.loop();
}
```

That's all. Stay connected, and let PubSubClient deliver messages to `onMessage()`. Without a sensor, there is nothing else to do.

## The Node-RED side

<div class="flow-draw"></div>

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `inject`, `comment`, `function`, `mqtt in`, `mqtt out` | Nothing to install | 4.1 |
| @flowfuse/node-red-dashboard | `ui-text`, `ui-text-input` | ☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard` | 1.38.0 |

<!-- palette:end -->

### The journey of one evening

1. At deploy, two inject nodes set the default times: on at **18:30**, off at **22:00**. They also fill in the two time boxes on the dashboard.
2. **every 30 s** sends a "tick" to the function **check the clock**, twice a minute.
3. At 18:29 the function works out "outside the on-period: OFF". The last decision was already OFF, so nothing is sent; only the **Schedule** text updates: *18:29 now: LED OFF, next on at 18:30*.
4. At 18:30 the answer becomes ON: a change. Output 1 sends `ON` → **led/set** → the ESP32 switches the LED on and reports `led/state`.
5. At 22:00 it becomes OFF again, and the LED goes off.
6. Change a time box on the dashboard: the function gets the new time straight away and re-checks immediately.

### Node by node

| Node | Palette type | What it does | Settings |
|---|---|---|---|
| **default on 18:30**, **default off 22:00** | `inject` | Starting times at deploy | Once after 1 s; payload `"18:30"` / `"22:00"` (text), topic `on` / `off` |
| **LED on at**, **LED off at** | `ui-text-input` | Time pickers on the dashboard | Mode **time** (gives `"HH:MM"`), topic `on` / `off`; send on Enter or leaving the box |
| **every 30 s** | `inject` | The clock tick | Repeat every 30 s, also once at deploy; topic `tick` |
| **check the clock** | `function` | Compares the time with the schedule (code below) | 2 outputs: `ON/OFF to led/set`, `status` |
| **led/set** | `mqtt out` | Sends the command | Topic `ws/g01/led/set`, QoS 1, retain false |
| **Schedule** | `ui-text` | "18:29 now: LED OFF, next on at 18:30" | Group *Extra 6: LED scheduler* |
| **led/state** → **LED (from the ESP32)** | `mqtt in` → `ui-text` | What the LED really is | Topic `ws/g01/led/state` |

The tab has a setting, **TZ_OFFSET_MIN = 330**: double-click the tab, *Environment variables*. It's your time zone in minutes from UTC. India is UTC+5:30 = 5 × 60 + 30 = **330**.

Why check every 30 seconds instead of every second? The schedule only has minutes, so 30 s is precise enough (the LED switches within half a minute of the time), and the function runs 2 880 times a day instead of 86 400.

### The function node: check the clock

```javascript
// Render's clock runs on UTC. TZ_OFFSET_MIN (tab setting) is our offset in minutes:
// India is UTC+5:30 = 330.
const OFFSET = Number(env.get("TZ_OFFSET_MIN") || 330);

// The time boxes send topic "on" / "off" with "HH:MM"; the ticker sends topic "tick".
if (msg.topic === "on" || msg.topic === "off") flow.set(msg.topic, msg.payload);

const on = flow.get("on"), off = flow.get("off");
if (!on || !off) return [null, { payload: "Set both times" }];

const now = new Date(Date.now() + OFFSET * 60000);        // UTC shifted to local time
const minutes = now.getUTCHours() * 60 + now.getUTCMinutes();
const toMin = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const a = toMin(on), b = toMin(off);

// Inside the on-period? Also works across midnight (on 18:30, off 06:00).
const lit = a < b ? (minutes >= a && minutes < b) : (minutes >= a || minutes < b);
const want = lit ? "ON" : "OFF";
const clock = now.toISOString().slice(11, 16);            // "HH:MM" of local time
const status = { payload: `${clock} now: LED ${want}, next ${lit ? "off at " + off : "on at " + on}` };

if (want === flow.get("last")) return [null, status];      // no change: just update the text
flow.set("last", want);
return [{ payload: want }, status];
```

| Lines | What they do |
|---|---|
| `Number(env.get("TZ_OFFSET_MIN") \|\| 330)` | Read the tab's time-zone setting. `\|\|` means "if it's empty, use 330". |
| `if (msg.topic === "on" \|\| msg.topic === "off") flow.set(msg.topic, msg.payload);` | A time box or a start-up inject sent a new time: store it in flow context under `on` or `off`. A tick (topic `tick`) skips this line. Either way, the code below re-checks the clock. |
| `if (!on \|\| !off) return [null, { payload: "Set both times" }];` | If a time is missing (someone cleared a box), don't guess: ask for both. |
| `new Date(Date.now() + OFFSET * 60000)` | `Date.now()` is the current moment in milliseconds. Adding 330 minutes × 60 000 ms shifts it to Indian time. |
| `now.getUTCHours() * 60 + now.getUTCMinutes()` | The time of day as **minutes since midnight**, e.g. 18:30 → 1110. We use the *UTC* getters on the shifted time, so the answer is the same whether Node-RED runs on Render (UTC) or on your laptop (IST). |
| `const toMin = (hhmm) => ...` | A tiny helper: turns `"18:30"` into 1110 by taking characters 0–1 (hours) and 3–4 (minutes). |
| `a < b ? (minutes >= a && minutes < b) : (minutes >= a \|\| minutes < b)` | Are we inside the on-period? Normally (on 18:30, off 22:00) it's "after on **and** before off". If the period crosses midnight (on 22:00, off 06:00), it's "after on **or** before off". |
| `now.toISOString().slice(11, 16)` | The shifted time as `"HH:MM"` for the status text. |
| `if (want === flow.get("last")) return [null, status];` | Only send `ON`/`OFF` when the decision **changes**. Otherwise the ESP32 would get a command every 30 s, and you could never switch the LED by hand in between. |
| `flow.set("last", want); return [{ payload: want }, status];` | Remember it, send the command (output 1) and the text (output 2). |

**Change `g01` to your group** in **led/set** and **led/state**.

### Node-RED flow for this extra

Saved next to the sketch: [`firmware/extras/x06_scheduler/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x06_scheduler/nodered-flow.json). It opens on its own tab, **Extra 6: LED scheduler**, and adds the card *Extra 6: LED scheduler* to your dashboard page. It reuses the starter flow's broker and dashboard settings, so it can sit next to the starter flow (keep the existing nodes when Node-RED asks). It uses the same `ws/g01/led/set` and `led/state` topics as the starter flow's **LED** switch. ☰ → **Import** → select the file or paste it → **Import** → **Deploy**.

```json
[
  {
    "id": "x06_tab",
    "type": "tab",
    "label": "Extra 6: LED scheduler",
    "disabled": false,
    "info": "Set 'on at' and 'off at' on the dashboard. Every 30 s the flow checks the clock and publishes ON/OFF to ws/g01/led/set when it changes. TZ_OFFSET_MIN on this tab is your time zone in minutes from UTC (India: 330). Change g01 to your group.",
    "env": [
      {
        "name": "TZ_OFFSET_MIN",
        "value": "330",
        "type": "num"
      }
    ]
  },
  {
    "id": "x06_c1",
    "type": "comment",
    "z": "x06_tab",
    "name": "Extra 6) The timetable lives in Node-RED; the ESP32 just obeys",
    "info": "",
    "x": 280,
    "y": 40,
    "wires": []
  },
  {
    "id": "x06_def_on",
    "type": "inject",
    "z": "x06_tab",
    "name": "default on 18:30",
    "props": [
      {
        "p": "payload"
      },
      {
        "p": "topic",
        "vt": "str"
      }
    ],
    "repeat": "",
    "crontab": "",
    "once": true,
    "onceDelay": "1",
    "topic": "on",
    "payload": "18:30",
    "payloadType": "str",
    "x": 150,
    "y": 100,
    "wires": [
      [
        "x06_on",
        "x06_fn"
      ]
    ]
  },
  {
    "id": "x06_def_off",
    "type": "inject",
    "z": "x06_tab",
    "name": "default off 22:00",
    "props": [
      {
        "p": "payload"
      },
      {
        "p": "topic",
        "vt": "str"
      }
    ],
    "repeat": "",
    "crontab": "",
    "once": true,
    "onceDelay": "1",
    "topic": "off",
    "payload": "22:00",
    "payloadType": "str",
    "x": 150,
    "y": 140,
    "wires": [
      [
        "x06_off",
        "x06_fn"
      ]
    ]
  },
  {
    "id": "x06_on",
    "type": "ui-text-input",
    "z": "x06_tab",
    "group": "x06_grp",
    "name": "LED on at",
    "label": "LED on at",
    "order": 1,
    "width": 0,
    "height": 0,
    "topic": "on",
    "topicType": "str",
    "mode": "time",
    "tooltip": "",
    "delay": 300,
    "passthru": false,
    "sendOnDelay": false,
    "sendOnBlur": true,
    "sendOnEnter": true,
    "className": "",
    "clearable": false,
    "sendOnClear": false,
    "icon": "",
    "iconPosition": "left",
    "iconInnerPosition": "inside",
    "x": 370,
    "y": 100,
    "wires": [
      [
        "x06_fn"
      ]
    ]
  },
  {
    "id": "x06_off",
    "type": "ui-text-input",
    "z": "x06_tab",
    "group": "x06_grp",
    "name": "LED off at",
    "label": "LED off at",
    "order": 2,
    "width": 0,
    "height": 0,
    "topic": "off",
    "topicType": "str",
    "mode": "time",
    "tooltip": "",
    "delay": 300,
    "passthru": false,
    "sendOnDelay": false,
    "sendOnBlur": true,
    "sendOnEnter": true,
    "className": "",
    "clearable": false,
    "sendOnClear": false,
    "icon": "",
    "iconPosition": "left",
    "iconInnerPosition": "inside",
    "x": 370,
    "y": 140,
    "wires": [
      [
        "x06_fn"
      ]
    ]
  },
  {
    "id": "x06_tick",
    "type": "inject",
    "z": "x06_tab",
    "name": "every 30 s",
    "props": [
      {
        "p": "payload"
      },
      {
        "p": "topic",
        "vt": "str"
      }
    ],
    "repeat": "30",
    "crontab": "",
    "once": true,
    "onceDelay": "1",
    "topic": "tick",
    "payload": "",
    "payloadType": "date",
    "x": 140,
    "y": 200,
    "wires": [
      [
        "x06_fn"
      ]
    ]
  },
  {
    "id": "x06_fn",
    "type": "function",
    "z": "x06_tab",
    "name": "check the clock",
    "func": "// Render's clock runs on UTC. TZ_OFFSET_MIN (tab setting) is our offset in minutes:\n// India is UTC+5:30 = 330.\nconst OFFSET = Number(env.get(\"TZ_OFFSET_MIN\") || 330);\n\n// The time boxes send topic \"on\" / \"off\" with \"HH:MM\"; the ticker sends topic \"tick\".\nif (msg.topic === \"on\" || msg.topic === \"off\") flow.set(msg.topic, msg.payload);\n\nconst on = flow.get(\"on\"), off = flow.get(\"off\");\nif (!on || !off) return [null, { payload: \"Set both times\" }];\n\nconst now = new Date(Date.now() + OFFSET * 60000);        // UTC shifted to local time\nconst minutes = now.getUTCHours() * 60 + now.getUTCMinutes();\nconst toMin = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));\nconst a = toMin(on), b = toMin(off);\n\n// Inside the on-period? Also works across midnight (on 18:30, off 06:00).\nconst lit = a < b ? (minutes >= a && minutes < b) : (minutes >= a || minutes < b);\nconst want = lit ? \"ON\" : \"OFF\";\nconst clock = now.toISOString().slice(11, 16);            // \"HH:MM\" of local time\nconst status = { payload: `${clock} now: LED ${want}, next ${lit ? \"off at \" + off : \"on at \" + on}` };\n\nif (want === flow.get(\"last\")) return [null, status];      // no change: just update the text\nflow.set(\"last\", want);\nreturn [{ payload: want }, status];\n",
    "outputs": 2,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [
      "ON/OFF to led/set",
      "status"
    ],
    "x": 600,
    "y": 160,
    "wires": [
      [
        "x06_out"
      ],
      [
        "x06_txt"
      ]
    ]
  },
  {
    "id": "x06_out",
    "type": "mqtt out",
    "z": "x06_tab",
    "name": "led/set",
    "topic": "ws/g01/led/set",
    "qos": "1",
    "retain": "false",
    "respTopic": "",
    "contentType": "",
    "userProps": "",
    "correl": "",
    "expiry": "",
    "broker": "ws_broker",
    "x": 820,
    "y": 140,
    "wires": []
  },
  {
    "id": "x06_txt",
    "type": "ui-text",
    "z": "x06_tab",
    "group": "x06_grp",
    "order": 3,
    "width": 0,
    "height": 0,
    "name": "Schedule",
    "label": "Schedule",
    "format": "{{msg.payload}}",
    "layout": "row-spread",
    "style": false,
    "font": "",
    "fontSize": 16,
    "color": "#334155",
    "wrapText": true,
    "className": "",
    "x": 820,
    "y": 180,
    "wires": []
  },
  {
    "id": "x06_state",
    "type": "mqtt in",
    "z": "x06_tab",
    "name": "led/state",
    "topic": "ws/g01/led/state",
    "qos": "1",
    "datatype": "utf8",
    "broker": "ws_broker",
    "nl": false,
    "rap": true,
    "rh": 0,
    "inputs": 0,
    "x": 140,
    "y": 260,
    "wires": [
      [
        "x06_txt2"
      ]
    ]
  },
  {
    "id": "x06_txt2",
    "type": "ui-text",
    "z": "x06_tab",
    "group": "x06_grp",
    "order": 4,
    "width": 0,
    "height": 0,
    "name": "LED (from the ESP32)",
    "label": "LED (from the ESP32)",
    "format": "{{msg.payload}}",
    "layout": "row-spread",
    "style": false,
    "font": "",
    "fontSize": 16,
    "color": "#334155",
    "wrapText": true,
    "className": "",
    "x": 380,
    "y": 260,
    "wires": []
  },
  {
    "id": "x06_grp",
    "type": "ui-group",
    "name": "Extra 6: LED scheduler",
    "page": "ws_ui_page",
    "width": "4",
    "height": "1",
    "order": 16,
    "showTitle": true,
    "className": "",
    "visible": "true",
    "disabled": "false",
    "groupType": "default"
  },
  {
    "id": "ws_broker",
    "type": "mqtt-broker",
    "name": "MQTT broker",
    "broker": "broker.emqx.io",
    "port": "1883",
    "tls": "",
    "clientid": "",
    "autoConnect": true,
    "usetls": false,
    "protocolVersion": "4",
    "keepalive": "60",
    "cleansession": true,
    "autoUnsubscribe": true,
    "birthTopic": "",
    "birthQos": "0",
    "birthRetain": "false",
    "birthPayload": "",
    "birthMsg": {},
    "closeTopic": "",
    "closeQos": "0",
    "closeRetain": "false",
    "closePayload": "",
    "closeMsg": {},
    "willTopic": "",
    "willQos": "0",
    "willRetain": "false",
    "willPayload": "",
    "willMsg": {},
    "userProps": "",
    "sessionExpiry": ""
  },
  {
    "id": "ws_ui_base",
    "type": "ui-base",
    "name": "IoT Workshop",
    "path": "/dashboard",
    "appIcon": "",
    "includeClientData": true,
    "acceptsClientConfig": [
      "ui-notification",
      "ui-control"
    ],
    "showPathInSidebar": false,
    "headerContent": "page",
    "navigationStyle": "default",
    "titleBarStyle": "default",
    "allowInstall": true
  },
  {
    "id": "ws_ui_theme",
    "type": "ui-theme",
    "name": "Workshop",
    "colors": {
      "surface": "#0f766e",
      "primary": "#0f766e",
      "bgPage": "#f1f5f9",
      "groupBg": "#ffffff",
      "groupOutline": "#e2e8f0"
    },
    "sizes": {
      "density": "default",
      "pagePadding": "12px",
      "groupGap": "12px",
      "groupBorderRadius": "8px",
      "widgetGap": "12px"
    }
  },
  {
    "id": "ws_ui_page",
    "type": "ui-page",
    "name": "My IoT Device",
    "ui": "ws_ui_base",
    "path": "/home",
    "icon": "chip",
    "layout": "grid",
    "theme": "ws_ui_theme",
    "breakpoints": [
      {
        "name": "Default",
        "px": "0",
        "cols": "3"
      },
      {
        "name": "Tablet",
        "px": "576",
        "cols": "6"
      },
      {
        "name": "Small Desktop",
        "px": "768",
        "cols": "9"
      },
      {
        "name": "Desktop",
        "px": "1024",
        "cols": "12"
      }
    ],
    "order": 1,
    "className": "",
    "visible": "true",
    "disabled": "false"
  }
]
```

## On the Serial Monitor (115200 baud)

```
....... Wi-Fi connected
MQTT connecting... connected
Schedule says ON
Schedule says OFF
```

Quiet most of the time: the ESP32 only hears from the scheduler twice a day (or when you change a time).

## Try this

- Set "on at" to the next minute: within 30 s the LED turns on. Set "off at" a minute later.
- Try a period across midnight (on 23:00, off 06:00) and check the **Schedule** text.
- Run it on your laptop's Node-RED and on Render: both show Indian time. Now set `TZ_OFFSET_MIN` to `0` and see what changes.
- Add a **weekday** box: only switch on Monday to Friday (`now.getUTCDay()` gives 0 = Sunday ... 6 = Saturday).

## If it doesn't work

| What you see | Why |
|---|---|
| The **Schedule** text is 5½ hours off | `TZ_OFFSET_MIN` is missing or `0`. Set it to `330` on the tab and Deploy. |
| *Set both times* | One time box is empty: pick a time in both. |
| The text is right but the LED never switches | `led/set` topic or group differs between the flow and the sketch. |
| The LED switches back by itself | The starter flow's switch or another extra (like [Extra 4](extra04.md)) also sends to `led/set`. Disable the other tab while testing. |
| Nothing changes until up to 30 s later | Normal: the clock is checked every 30 s. |
{% endraw %}
