# Extra 2 code: Online / offline badge (MQTT last will)
{% raw %}

[← All sketches](../) · [All extras](./) · [Source: `firmware/extras/x02_online_status`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x02_online_status/x02_online_status.ino) · [Next: Extra 3 →](extra03.md)

**What it does:** your dashboard shows **🟢 online** while the ESP32 is connected, and **🔴 offline** when it isn't, with the time it changed. The clever part: when you pull the USB cable, the ESP32 can't say goodbye, so the **broker** announces "offline" on its behalf.

**New ideas:** the MQTT **last will** (a message you leave with the broker in case you disappear), retained status messages, the broker's keep-alive timer.

## How it's connected

<div class="ns-doc" data-story="extra02" data-snoop="0"></div>

## Parts

Nothing extra. The on-board blue LED (GPIO 2) lights up while the ESP32 is connected to the broker.

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](../libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | ESP32 core (built in) | Join the workshop Wi-Fi. |
| `<PubSubClient.h>` | Install: *PubSubClient* by Nick O'Leary | Talk to the MQTT broker, including the last will. |

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |
| PubSubClient | Nick O'Leary | Library Manager: search `PubSubClient`, pick the one *by Nick O'Leary* | 2.8 | [knolleary/pubsubclient](https://github.com/knolleary/pubsubclient) |

<!-- libs:end -->

## How the last will works

When the ESP32 connects, it hands the broker a sealed note: *"If I ever vanish, publish `offline` on `ws/g01/status` for me."*

| What happens | Who publishes | What the dashboard shows |
|---|---|---|
| ESP32 connects | ESP32: `online` (retained) | 🟢 online |
| Wi-Fi drops, board resets or the TCP connection breaks | **Broker**: `offline` (the will), almost at once | 🔴 offline |
| You pull the power | **Broker**: `offline`, after the keep-alive runs out (about 20 s) | 🔴 offline |
| ESP32 comes back | ESP32: `online` again | 🟢 online |

The broker knows the ESP32 is still there because `mqtt.loop()` sends a tiny *ping* when nothing else was sent. PubSubClient's keep-alive is 15 s; the broker gives up after one and a half times that.

Both messages are **retained**, so a dashboard opened later immediately shows the current state.

## What's new compared with Lab 12

| Lab 12 | Extra 2 |
|---|---|
| `mqtt.connect(clientId)` | `mqtt.connect(clientId, TOPIC_STATUS, 1, true, "offline")`: connect **with a last will** |
| Publishes readings | Publishes `online` once, right after connecting |
| Subscribes to `led/set` | Subscribes to nothing |
| LED controlled from the dashboard | LED shows "connected to the broker" |

## The whole sketch

```cpp
// Extra 2: An online / offline badge, kept up to date by the broker itself
//
// Broker: broker.emqx.io, port 1883 (public, no password, NOT encrypted)
//   publishes   ws/<group>/status   "online" when connected (retained)
//   last will   ws/<group>/status   "offline": the BROKER publishes this if the ESP32 disappears
//
// Needs:     nothing extra (the on-board LED shows "connected")
// Node-RED:  import nodered-flow.json from this folder (tab "Extra 2: Online badge")
// Library:   "PubSubClient" by Nick O'Leary

#include <WiFi.h>
#include <PubSubClient.h>

#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
#define TOPIC_STATUS  "ws/g01/status"     // change g01 to your group
#define LED_PIN       2

WiFiClient net;
PubSubClient mqtt(net);

void connectMqtt() {
  while (!mqtt.connected()) {
    digitalWrite(LED_PIN, LOW);
    Serial.print("MQTT connecting... ");
    String clientId = "esp32-" + String(random(100000));
    // the last 4 values are the "last will": topic, QoS 1, retained, message
    if (mqtt.connect(clientId.c_str(), TOPIC_STATUS, 1, true, "offline")) {
      Serial.println("connected");
      mqtt.publish(TOPIC_STATUS, "online", true);   // retained: new dashboards see it at once
      digitalWrite(LED_PIN, HIGH);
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
}

void loop() {
  connectMqtt();
  mqtt.loop();      // also sends the "I'm still here" pings the broker waits for
}
```

## Line by line

### Comments, libraries and settings

```cpp
#include <WiFi.h>
#include <PubSubClient.h>

#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
#define TOPIC_STATUS  "ws/g01/status"     // change g01 to your group
#define LED_PIN       2
```

Wi-Fi and MQTT as in [Lab 12](../lab12.md#comments-and-libraries); the status topic (change `g01`), and the on-board LED.

```cpp
WiFiClient net;
PubSubClient mqtt(net);
```

The connection and the MQTT client, as in [Lab 12](../lab12.md#objects).

### `connectMqtt()`: connecting with a last will

```cpp
  while (!mqtt.connected()) {
    digitalWrite(LED_PIN, LOW);
```

While we're not connected, the LED is off. You can see the connection state on the board itself.

```cpp
    Serial.print("MQTT connecting... ");
    String clientId = "esp32-" + String(random(100000));
```

A random client id, as in [Lab 11](../lab11.md).

```cpp
    // the last 4 values are the "last will": topic, QoS 1, retained, message
    if (mqtt.connect(clientId.c_str(), TOPIC_STATUS, 1, true, "offline")) {
```

The important line. This version of `connect()` takes five values:

| Value | Meaning |
|---|---|
| `clientId.c_str()` | Our name on the broker |
| `TOPIC_STATUS` | Where the will is published |
| `1` | QoS 1: the broker makes sure subscribers get it |
| `true` | **Retained**: the broker keeps `offline` for dashboards that open later |
| `"offline"` | The will message itself |

The broker stores this note and does nothing with it, unless the connection ends **without** a proper goodbye. (If the ESP32 called `mqtt.disconnect()`, the will is thrown away: a polite exit isn't a disappearance.)

```cpp
      Serial.println("connected");
      mqtt.publish(TOPIC_STATUS, "online", true);   // retained: new dashboards see it at once
      digitalWrite(LED_PIN, HIGH);
```

Now we're in: overwrite the old retained `offline` with a retained `online`, and light the LED.

```cpp
    } else {
      Serial.print("failed, state ");
      Serial.println(mqtt.state());
      delay(2000);
    }
```

Failed: print the reason code and wait 2 s, as in [Lab 12](../lab12.md).

### `setup()`

```cpp
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
```

Serial Monitor, and the LED pin as an output ([Lab 1](../lab01.md)).

```cpp
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");

  mqtt.setServer("broker.emqx.io", 1883);
```

Join the Wi-Fi ([Lab 6](../lab06.md)) and set the public broker.

### `loop()`

```cpp
  connectMqtt();
  mqtt.loop();      // also sends the "I'm still here" pings the broker waits for
```

That's all. `mqtt.loop()` matters here more than ever: when nothing else is sent, it sends the keep-alive *ping*. If the pings stop (power gone, Wi-Fi gone), the broker waits about 1.5 × 15 s and then publishes the will. If `connectMqtt()` notices the connection is gone (for example after the router restarts), it reconnects and publishes `online` again.

## The Node-RED side

<div class="flow-draw"></div>

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `debug`, `comment`, `function`, `mqtt in` | Nothing to install | 4.1 |
| @flowfuse/node-red-dashboard | `ui-text` | ☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard` | 1.38.0 |

<!-- palette:end -->

These nodes are on their own tab, **Extra 2: Online badge**. Import `nodered-flow.json` from the sketch's folder (see the end of this section).

### The journey of the badge

1. The ESP32 connects and publishes `online` (retained) on `ws/g01/status`.
2. The **status** node receives it, and **badge + time** turns it into `🟢 online` and the current time.
3. The *Extra 2: Online?* group shows **Device: 🟢 online** and **Since: 9:14:15 PM**.
4. You pull the USB cable. About 20 s later the **broker** publishes the will, `offline`, on the same topic.
5. The same nodes turn it into `🔴 offline` and the new time.

Because both messages are retained, opening the dashboard at any moment shows the current state straight away.

### Node by node

| Node | Type | What it does | Settings |
|---|---|---|---|
| Extra 2) online / offline badge (MQTT last will) | comment | A note for people | |
| status | mqtt in | Receives `online` / `offline` | Topic `ws/g01/status`, QoS 1, output: UTF-8 string |
| badge + time | function | Payload → emoji badge, plus the time | 2 outputs: badge, since |
| status | debug | Shows each message in the Debug sidebar | `msg.payload` |
| Device | ui-text | The badge | Group *Extra 2: Online?* |
| Since | ui-text | When it last changed | Group *Extra 2: Online?* |

### `badge + time`

```javascript
// "online" or "offline" -> a badge, and remember when it changed
const online = msg.payload === "online";
const badge = online ? "🟢 online" : "🔴 offline";
const since = new Date().toLocaleTimeString();

return [
    { payload: badge },     // 1: "Device" text
    { payload: since }      // 2: "Since" text
];
```

- `msg.payload === "online"` is `true` or `false`. Anything that isn't exactly `online` counts as offline.
- `online ? a : b` is a short *if*: `a` when `online` is true, otherwise `b`. Emojis are just text, so they show up on the dashboard.
- `since` is the current time as text. Note: it is the time **Node-RED received** the message. After a Node-RED restart, the retained message arrives again and "Since" resets to the restart time.
- Two outputs, so the function returns an array of two messages.

### Node-RED flow for this extra

Saved next to the sketch: [`firmware/extras/x02_online_status/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x02_online_status/nodered-flow.json). ☰ → **Import** → select the file or paste it → **Import** → **Deploy**. It opens on its own tab and adds an *Extra 2: Online?* group to your dashboard page. Its nodes have their own ids, so it works **alongside** the starter flow. It shares the topic `ws/g01/status` with the starter flow's **Device** text, so both show the same state. Change `g01` to your group in the **status** node.

```json
[
  {
    "id": "x02_tab",
    "type": "tab",
    "label": "Extra 2: Online badge",
    "disabled": false,
    "info": "Shows whether the ESP32 is online. The ESP32 publishes \"online\" (retained) on ws/g01/status, and leaves a last will of \"offline\" that the broker publishes if it disappears. Change g01 to your group.",
    "env": []
  },
  {
    "id": "x02_c1",
    "type": "comment",
    "z": "x02_tab",
    "name": "Extra 2) online / offline badge (MQTT last will)",
    "info": "\"online\" comes from the ESP32. \"offline\" comes from the BROKER, which publishes the ESP32's last will about 20 s after it stops answering.",
    "x": 240,
    "y": 40,
    "wires": []
  },
  {
    "id": "x02_in",
    "type": "mqtt in",
    "z": "x02_tab",
    "name": "status",
    "topic": "ws/g01/status",
    "qos": "1",
    "datatype": "utf8",
    "broker": "ws_broker",
    "nl": false,
    "rap": true,
    "rh": 0,
    "inputs": 0,
    "x": 120,
    "y": 100,
    "wires": [
      [
        "x02_fn",
        "x02_dbg"
      ]
    ]
  },
  {
    "id": "x02_fn",
    "type": "function",
    "z": "x02_tab",
    "name": "badge + time",
    "func": "// \"online\" or \"offline\" -> a badge, and remember when it changed\nconst online = msg.payload === \"online\";\nconst badge = online ? \"🟢 online\" : \"🔴 offline\";\nconst since = new Date().toLocaleTimeString();\n\nreturn [\n    { payload: badge },     // 1: \"Device\" text\n    { payload: since }      // 2: \"Since\" text\n];",
    "outputs": 2,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [
      "badge",
      "since"
    ],
    "x": 320,
    "y": 100,
    "wires": [
      [
        "x02_t_badge"
      ],
      [
        "x02_t_since"
      ]
    ]
  },
  {
    "id": "x02_dbg",
    "type": "debug",
    "z": "x02_tab",
    "name": "status",
    "active": true,
    "tosidebar": true,
    "console": false,
    "tostatus": false,
    "complete": "payload",
    "targetType": "msg",
    "statusVal": "",
    "statusType": "auto",
    "x": 300,
    "y": 160,
    "wires": []
  },
  {
    "id": "x02_t_badge",
    "type": "ui-text",
    "z": "x02_tab",
    "group": "x02_grp",
    "order": 1,
    "width": 0,
    "height": 0,
    "name": "Device",
    "label": "Device",
    "format": "{{msg.payload}}",
    "layout": "row-spread",
    "style": false,
    "font": "",
    "fontSize": 16,
    "color": "#334155",
    "wrapText": false,
    "className": "",
    "x": 530,
    "y": 80,
    "wires": []
  },
  {
    "id": "x02_t_since",
    "type": "ui-text",
    "z": "x02_tab",
    "group": "x02_grp",
    "order": 2,
    "width": 0,
    "height": 0,
    "name": "Since",
    "label": "Since",
    "format": "{{msg.payload}}",
    "layout": "row-spread",
    "style": false,
    "font": "",
    "fontSize": 16,
    "color": "#334155",
    "wrapText": false,
    "className": "",
    "x": 520,
    "y": 120,
    "wires": []
  },
  {
    "id": "x02_grp",
    "type": "ui-group",
    "name": "Extra 2: Online?",
    "page": "ws_ui_page",
    "width": "3",
    "height": "1",
    "order": 12,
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
```

Then nothing: the status lives on the dashboard. Press **EN** (reset) and watch it go offline and back online within a few seconds.

## Try this

- Pull the USB cable and count the seconds until the badge turns red. Then press **EN** instead: much faster, because the old connection breaks at once.
- Make it faster: `mqtt.setKeepAlive(5);` before `connectMqtt()` in `setup()`. The badge turns red after about 8 s. The cost: more pings.
- Add the status to Lab 12's sketch: change its `mqtt.connect(...)` line the same way, so your main project shows online/offline too.
- In Node-RED, send yourself a Telegram message or flash the dashboard when the device goes offline for more than a minute.

## If it doesn't work

| What you see | Why |
|---|---|
| Badge stays empty | Nothing retained yet: reset the ESP32 once. Or the topic group id differs between sketch and flow. |
| Badge never turns red | You waited less than ~20 s, or another device (the Simulator tab, another board of your group) publishes `online` on the same topic. |
| Red and green flicker | Two boards use the same topic: each one's will says the other is offline. Give each a different group id. |
| LED stays off | The ESP32 isn't reaching the broker. Check `failed, state ...` on the Serial Monitor. |
{% endraw %}
