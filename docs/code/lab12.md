# Lab 12 code: Control it from anywhere (MQTT publish + subscribe)
{% raw %}

[← All sketches](./) · [Lab 12 steps](../lab-guide.md#lab-12-control-it-from-anywhere-25-min) · [Source: `firmware/lab12_mqtt_pubsub`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab12_mqtt_pubsub/lab12_mqtt_pubsub.ino) · [Next: Lab 13 →](lab13.md)

**What it does:** sends temperature and humidity to the MQTT broker every 5 seconds (like Lab 11), and **also listens** for `ON` / `OFF` commands from the dashboard. When a command arrives it switches the LED and reports the LED's real state back, so the dashboard switch moves.

**New ideas:** subscribing to a topic, a callback that runs when a message arrives, retained messages, doing two things at once with `millis()` instead of `delay()`.

## How it's connected

<div class="ns-doc" data-story="lab12"></div>

Lab 14 (the AI chat) uses **this sketch unchanged**: the AI tab in Node-RED simply publishes `ON` or `OFF` to the same `led/set` topic that the dashboard switch uses.

## The three topics

| Topic | Direction | Payload | Who sends it |
|---|---|---|---|
| `ws/g01/sensors` | ESP32 → broker → Node-RED | `{"temperature":28.40,"humidity":61.00}` | the ESP32, every 5 s |
| `ws/g01/led/set` | Node-RED → broker → ESP32 | `ON` or `OFF` | the dashboard switch (or the AI in Lab 14) |
| `ws/g01/led/state` | ESP32 → broker → Node-RED | `ON` or `OFF` | the ESP32, after it really switched the LED |

Why two LED topics? `led/set` is a **request** ("please turn on"). `led/state` is the **truth** ("I am on"). If the ESP32 is offline, the switch is flipped but nothing confirms it, and you can see that.

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | ESP32 core (built in) | Join the workshop Wi-Fi. Also provides `WiFiClient`, a plain TCP connection. |
| `<PubSubClient.h>` | Install: *PubSubClient* by Nick O'Leary | Speaks the MQTT protocol: connect, publish, subscribe, receive. It sends its bytes through the `WiFiClient` you give it. |
| `<DHT.h>` | Install: *DHT sensor library* by Adafruit | Reads the DHT11 temperature/humidity sensor. |

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |
| PubSubClient | Nick O'Leary | Library Manager: search `PubSubClient`, pick the one *by Nick O'Leary* | 2.8 | [knolleary/pubsubclient](https://github.com/knolleary/pubsubclient) |
| DHT sensor library | Adafruit | Library Manager: search `DHT sensor library` | 1.4.7 | [adafruit/DHT-sensor-library](https://github.com/adafruit/DHT-sensor-library) |
| Adafruit Unified Sensor | Adafruit | Installed with the DHT library: click **Install all** | 1.1.15 | [adafruit/Adafruit_Sensor](https://github.com/adafruit/Adafruit_Sensor) |

<!-- libs:end -->

## The whole sketch

```cpp
// Lab 12: Publish sensors AND subscribe to LED commands over MQTT
//
// Broker: broker.emqx.io, port 1883 (public, no password, NOT encrypted)
//   publishes   ws/<group>/sensors     every 5 s
//   subscribes  ws/<group>/led/set     ON / OFF from the dashboard
//   publishes   ws/<group>/led/state   the LED's real state, so the switch moves
//
// Libraries: "PubSubClient" by Nick O'Leary, "DHT sensor library" by Adafruit

#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

#define WIFI_SSID    "IoT-Workshop"
#define WIFI_PASS    "change-me"
#define TOPIC_DATA   "ws/g01/sensors"      // change g01 to your group
#define TOPIC_SET    "ws/g01/led/set"
#define TOPIC_STATE  "ws/g01/led/state"
#define LED_PIN      2

DHT dht(4, DHT11);
WiFiClient net;
PubSubClient mqtt(net);
unsigned long lastSend = 0;

// Called when a message arrives on a subscribed topic
void onMessage(char* topic, byte* payload, unsigned int length) {
  String msg = "";
  for (int i = 0; i < length; i++) msg += (char)payload[i];
  Serial.println("Received " + msg);

  if (msg == "ON") digitalWrite(LED_PIN, HIGH);
  if (msg == "OFF") digitalWrite(LED_PIN, LOW);
  mqtt.publish(TOPIC_STATE, msg.c_str(), true);   // retained: last state is kept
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
  dht.begin();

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
  mqtt.loop();      // must run often: this is where messages arrive

  if (millis() - lastSend > 5000) {
    lastSend = millis();
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    if (!isnan(t) && !isnan(h)) {
      String json = "{\"temperature\":" + String(t) + ",\"humidity\":" + String(h) + "}";
      mqtt.publish(TOPIC_DATA, json.c_str());
      Serial.println("Published " + json);
    }
  }
}
```

## Line by line

### Comments and libraries

```cpp
// Lab 12: Publish sensors AND subscribe to LED commands over MQTT
// ...
// Libraries: "PubSubClient" by Nick O'Leary, "DHT sensor library" by Adafruit
```

The header comment is a short summary of the topics and which libraries to install. The compiler ignores it.

```cpp
#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>
```

Bring in the three libraries from the table above.

### Settings

```cpp
#define WIFI_SSID    "IoT-Workshop"
#define WIFI_PASS    "change-me"
```

The Wi-Fi name and password. Put in the real ones.

```cpp
#define TOPIC_DATA   "ws/g01/sensors"      // change g01 to your group
#define TOPIC_SET    "ws/g01/led/set"
#define TOPIC_STATE  "ws/g01/led/state"
```

The three topic names. `broker.emqx.io` is shared by everyone on the internet, so each group uses its own `g01`, `g02`... part. Change **all three** to your group number, and use the same names in Node-RED.

```cpp
#define LED_PIN      2
```

The on-board LED, as in Lab 1.

### Objects

```cpp
DHT dht(4, DHT11);
```

A sensor object: DATA pin on GPIO 4, sensor type DHT11.

```cpp
WiFiClient net;
```

A plain TCP connection over Wi-Fi. MQTT on port 1883 is **not encrypted**, so a plain `WiFiClient` is enough (Lab 13 swaps this for an encrypted one).

```cpp
PubSubClient mqtt(net);
```

The MQTT client. We hand it `net`, and it sends all its MQTT bytes through that connection. PubSubClient doesn't know or care how the bytes travel; that's why Lab 13 can add encryption by changing only `net`.

```cpp
unsigned long lastSend = 0;
```

Remembers **when** we last sent a reading, in milliseconds since power-on. `unsigned long` because `millis()` returns that type: a big, never-negative number.

### The callback: `onMessage()`

```cpp
// Called when a message arrives on a subscribed topic
void onMessage(char* topic, byte* payload, unsigned int length) {
```

This is a **callback**: we never call it ourselves. We give it to PubSubClient (with `setCallback`, below), and the library calls it every time a message arrives on a topic we subscribed to. PubSubClient requires exactly this shape:

- `char* topic`: which topic the message came on (here always `ws/g01/led/set`).
- `byte* payload`: where the message bytes are in memory.
- `unsigned int length`: how many bytes the message has.

```cpp
  String msg = "";
  for (int i = 0; i < length; i++) msg += (char)payload[i];
```

MQTT messages are raw bytes, not text. The payload is **not guaranteed to end with a 0 byte** (the marker C text needs to know where it ends), so we can't just treat `payload` as a string: we might read extra junk after the message. Instead we start with an empty `String` and add the bytes one by one, exactly `length` of them. `(char)` says "treat this byte as a character".

```cpp
  Serial.println("Received " + msg);
```

Shows the command on the Serial Monitor, e.g. `Received ON`.

```cpp
  if (msg == "ON") digitalWrite(LED_PIN, HIGH);
  if (msg == "OFF") digitalWrite(LED_PIN, LOW);
```

Switch the LED. Anything other than exactly `ON` or `OFF` (for example `on` in lowercase) is ignored.

```cpp
  mqtt.publish(TOPIC_STATE, msg.c_str(), true);   // retained: last state is kept
}
```

Report back on `led/state` so the dashboard switch shows the real state. Three arguments:

- the topic,
- the payload as C text (`.c_str()` converts the `String`),
- `true` = **retained**. The broker keeps this last message on that topic. Anyone who subscribes later (a dashboard opened five minutes from now, Node-RED after a restart) gets `ON` or `OFF` immediately instead of waiting for the next change.

### Connecting to the broker: `connectMqtt()`

```cpp
void connectMqtt() {
  while (!mqtt.connected()) {
```

Keep trying until we are connected. If we are already connected, the loop body is skipped and the function returns at once, so it is cheap to call every loop.

```cpp
    Serial.print("MQTT connecting... ");
    String clientId = "esp32-" + String(random(100000));
```

Every MQTT client needs a **client ID**, and the broker kicks out an older client when a new one uses the same ID. On a public broker with hundreds of boards, a random ID like `esp32-48213` avoids fights.

```cpp
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("connected");
```

Connect with that ID. `connect` returns `true` on success.

```cpp
      mqtt.subscribe(TOPIC_SET);
```

Tell the broker "send me every message on `ws/g01/led/set`". It's done **here, right after connecting**, on purpose: if Wi-Fi drops and we reconnect, the broker has forgotten our subscriptions, so we must subscribe again. Putting it inside the connect step means it happens after every reconnect automatically.

```cpp
    } else {
      Serial.print("failed, state ");
      Serial.println(mqtt.state());
      delay(2000);
    }
  }
}
```

If connecting failed, print the reason code and wait 2 s before trying again. Common codes: `-2` = couldn't reach the broker (Wi-Fi or address problem), `-4` = no answer in time.

### `setup()`

```cpp
void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  dht.begin();
```

Start the Serial Monitor, make GPIO 2 an output, start the sensor.

```cpp
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");
```

Join the Wi-Fi and print a dot every half second until connected (same as Lab 6).

```cpp
  mqtt.setServer("broker.emqx.io", 1883);
```

Which broker to use: EMQX's free public broker, port **1883** = plain, unencrypted MQTT. This only stores the address; the actual connection happens in `connectMqtt()`.

```cpp
  mqtt.setCallback(onMessage);
}
```

Register our callback: "when a message arrives, call `onMessage`".

### `loop()`

```cpp
void loop() {
  connectMqtt();
```

Make sure we're connected (reconnects if the connection dropped).

```cpp
  mqtt.loop();      // must run often: this is where messages arrive
```

The most important line for receiving. `mqtt.loop()` checks for incoming bytes and, if a full message arrived, calls `onMessage`. It also sends small "I'm still here" pings so the broker doesn't drop us. If `loop()` were stuck in a long `delay(5000)` like Lab 11, a dashboard click could wait up to 5 seconds. That is why this lab has **no `delay`** in `loop()`: `mqtt.loop()` runs thousands of times a second and commands arrive instantly.

```cpp
  if (millis() - lastSend > 5000) {
    lastSend = millis();
```

But we still want to send readings only every 5 s. `millis()` is the time since power-on. "Now minus the last send time is more than 5000 ms" means 5 seconds have passed: remember the new time and send. Otherwise skip this block and go straight back to `mqtt.loop()`. This is the standard way to do something every N ms without blocking.

```cpp
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    if (!isnan(t) && !isnan(h)) {
```

Read the sensor. If a read fails the library returns `NaN` ("not a number"); `isnan` checks for that. We only send when both values are real numbers.

```cpp
      String json = "{\"temperature\":" + String(t) + ",\"humidity\":" + String(h) + "}";
```

Build a JSON text such as `{"temperature":28.40,"humidity":61.00}`. `\"` is a quote character inside a C++ string.

```cpp
      mqtt.publish(TOPIC_DATA, json.c_str());
      Serial.println("Published " + json);
    }
  }
}
```

Publish it to `ws/g01/sensors` (not retained: an old reading isn't useful later) and print it.

## The Node-RED side

Readings come in as in [Lab 11](lab11.md); now a switch sends commands down and shows the LED's real state. Import it from [`firmware/lab12_mqtt_pubsub/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab12_mqtt_pubsub/nodered-flow.json).

<div class="flow-draw"></div>

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `debug`, `comment`, `change`, `mqtt in`, `mqtt out` | Nothing to install | 4.1 |
| @flowfuse/node-red-dashboard | `ui-gauge`, `ui-switch` | ☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard` | 1.38.0 |

<!-- palette:end -->

### The message's journey

1. You tap the **LED** switch: it sends `ON` to **led/set**, which publishes it on `ws/g01/led/set`.
2. The broker passes it to the ESP32 (it subscribed to that topic). The ESP32 switches the LED on.
3. The ESP32 publishes the real state `ON` on `ws/g01/led/state`, retained.
4. **led/state** receives it and moves the switch to ON. Now the dashboard shows what the LED really did.
5. Meanwhile readings keep arriving on `ws/g01/sensors` and update the two gauges, exactly as in Lab 11.

### Node by node

| Node | Type | What it does | Settings |
|---|---|---|---|
| **sensors** | `mqtt in` | Subscribes to the ESP32's readings | Topic `ws/g01/sensors`, QoS 1, Output: **a parsed JSON object**, broker `MQTT broker` |
| **what arrived** | `debug` | Shows each message in the Debug sidebar (the bug icon) | `msg.payload` |
| **temperature** | `change` | Keeps only the temperature | Set `msg.payload` to `msg.payload.temperature` |
| **humidity** | `change` | Keeps only the humidity | Set `msg.payload` to `msg.payload.humidity` |
| **Temperature** | `ui-gauge` | Half gauge on the dashboard | 0 to 50 °C, colours change at 20, 32, 40 |
| **Humidity** | `ui-gauge` | Half gauge on the dashboard | 0 to 100 % |
| **LED** | `ui-switch` | The switch on the dashboard | On value `ON`, off value `OFF` (text), **Decouple: on**, passthrough off |
| **led/set** | `mqtt out` | Publishes your switch flip to the ESP32 | Topic `ws/g01/led/set`, QoS 1, retain off |
| **led/state** | `mqtt in` | Hears the ESP32's real LED state | Topic `ws/g01/led/state`, QoS 1, Output: a UTF-8 string |

**Why two change nodes?** A gauge shows one number, but the message holds two: `{"temperature":28.4,"humidity":61}`. Each **change** node copies one part over the whole payload ("set `msg.payload` to `msg.payload.temperature`"), so the gauge after it receives just `28.4`. The wire from **sensors** goes to both change nodes, so each gets its own copy of the message.

**Why does the switch wait?** With **Decouple** on, tapping the switch only *sends* `ON` to **led/set**; the switch itself moves when the answer comes back on **led/state**. So if the ESP32 is off, the switch won't pretend the LED is on. **Passthrough** is off, so a message arriving from **led/state** moves the switch without being sent out again (no loop).

**Retained:** the ESP32 publishes `led/state` as *retained*, so after a Deploy or a page reload the broker hands Node-RED the last state straight away and the switch is correct immediately.

**Change `g01` to your group** in every **mqtt** node: double-click it, edit **Topic** (for example `ws/g05/sensors`), **Done**, then **Deploy**. It must match the topic in your sketch exactly.

### Node-RED flow for just this lab

Saved next to the sketch: [`firmware/lab12_mqtt_pubsub/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab12_mqtt_pubsub/nodered-flow.json). It opens on its own tab, **Lab 12: MQTT publish + subscribe**, with the broker and dashboard settings it needs. Import it (☰ → **Import** → select the file or paste it → **Import** → **Deploy**) **instead of** the starter flow, not as well: both use the same topics. Needs `@flowfuse/node-red-dashboard`.

```json
[
  {
    "id": "lab12_tab",
    "type": "tab",
    "label": "Lab 12: MQTT publish + subscribe",
    "disabled": false,
    "info": "Readings arrive on ws/g01/sensors. The switch publishes ON/OFF to ws/g01/led/set; the ESP32 reports the real state on ws/g01/led/state (retained), which moves the switch. Change g01 to your group.",
    "env": []
  },
  {
    "id": "lab12_c1",
    "type": "comment",
    "z": "lab12_tab",
    "name": "Lab 12) readings in, LED commands out, real LED state back",
    "info": "The switch only moves when the ESP32 confirms on led/state (Decouple is on), so it always shows the real LED.",
    "x": 260,
    "y": 40,
    "wires": []
  },
  {
    "id": "lab12_in",
    "type": "mqtt in",
    "z": "lab12_tab",
    "name": "sensors",
    "topic": "ws/g01/sensors",
    "qos": "1",
    "datatype": "json",
    "broker": "ws_broker",
    "nl": false,
    "rap": true,
    "rh": 0,
    "inputs": 0,
    "x": 130,
    "y": 120,
    "wires": [
      [
        "lab12_dbg",
        "lab12_pick_t",
        "lab12_pick_h"
      ]
    ]
  },
  {
    "id": "lab12_dbg",
    "type": "debug",
    "z": "lab12_tab",
    "name": "what arrived",
    "active": true,
    "tosidebar": true,
    "console": false,
    "tostatus": false,
    "complete": "payload",
    "targetType": "msg",
    "statusVal": "",
    "statusType": "auto",
    "x": 360,
    "y": 60,
    "wires": []
  },
  {
    "id": "lab12_pick_t",
    "type": "change",
    "z": "lab12_tab",
    "name": "temperature",
    "rules": [
      {
        "t": "set",
        "p": "payload",
        "pt": "msg",
        "to": "payload.temperature",
        "tot": "msg"
      }
    ],
    "action": "",
    "property": "",
    "from": "",
    "to": "",
    "reg": false,
    "x": 360,
    "y": 120,
    "wires": [
      [
        "lab12_g_t"
      ]
    ]
  },
  {
    "id": "lab12_pick_h",
    "type": "change",
    "z": "lab12_tab",
    "name": "humidity",
    "rules": [
      {
        "t": "set",
        "p": "payload",
        "pt": "msg",
        "to": "payload.humidity",
        "tot": "msg"
      }
    ],
    "action": "",
    "property": "",
    "from": "",
    "to": "",
    "reg": false,
    "x": 360,
    "y": 180,
    "wires": [
      [
        "lab12_g_h"
      ]
    ]
  },
  {
    "id": "lab12_g_t",
    "type": "ui-gauge",
    "z": "lab12_tab",
    "name": "Temperature",
    "group": "lab12_grp",
    "order": 1,
    "width": 3,
    "height": 3,
    "gtype": "gauge-half",
    "gstyle": "needle",
    "title": "Temperature",
    "units": "°C",
    "icon": "",
    "prefix": "",
    "suffix": "",
    "segments": [
      {
        "from": "0",
        "color": "#3b82f6"
      },
      {
        "from": "20",
        "color": "#22c55e"
      },
      {
        "from": "32",
        "color": "#f59e0b"
      },
      {
        "from": "40",
        "color": "#ef4444"
      }
    ],
    "min": 0,
    "max": 50,
    "sizeThickness": 16,
    "sizeGap": 4,
    "sizeKeyThickness": 8,
    "styleRounded": true,
    "styleGlow": false,
    "className": "",
    "x": 580,
    "y": 120,
    "wires": []
  },
  {
    "id": "lab12_g_h",
    "type": "ui-gauge",
    "z": "lab12_tab",
    "name": "Humidity",
    "group": "lab12_grp",
    "order": 2,
    "width": 3,
    "height": 3,
    "gtype": "gauge-half",
    "gstyle": "needle",
    "title": "Humidity",
    "units": "%",
    "icon": "",
    "prefix": "",
    "suffix": "",
    "segments": [
      {
        "from": "0",
        "color": "#f59e0b"
      },
      {
        "from": "30",
        "color": "#22c55e"
      },
      {
        "from": "70",
        "color": "#3b82f6"
      }
    ],
    "min": 0,
    "max": 100,
    "sizeThickness": 16,
    "sizeGap": 4,
    "sizeKeyThickness": 8,
    "styleRounded": true,
    "styleGlow": false,
    "className": "",
    "x": 580,
    "y": 180,
    "wires": []
  },
  {
    "id": "lab12_sw",
    "type": "ui-switch",
    "z": "lab12_tab",
    "name": "LED",
    "label": "LED",
    "group": "lab12_grp",
    "order": 3,
    "width": 0,
    "height": 0,
    "passthru": false,
    "decouple": true,
    "topic": "topic",
    "topicType": "msg",
    "style": "",
    "className": "",
    "layout": "row-spread",
    "clickableArea": "switch",
    "onvalue": "ON",
    "onvalueType": "str",
    "onicon": "",
    "oncolor": "",
    "offvalue": "OFF",
    "offvalueType": "str",
    "officon": "",
    "offcolor": "",
    "x": 360,
    "y": 260,
    "wires": [
      [
        "lab12_set"
      ]
    ]
  },
  {
    "id": "lab12_state",
    "type": "mqtt in",
    "z": "lab12_tab",
    "name": "led/state",
    "topic": "ws/g01/led/state",
    "qos": "1",
    "datatype": "utf8",
    "broker": "ws_broker",
    "nl": false,
    "rap": true,
    "rh": 0,
    "inputs": 0,
    "x": 130,
    "y": 260,
    "wires": [
      [
        "lab12_sw"
      ]
    ]
  },
  {
    "id": "lab12_set",
    "type": "mqtt out",
    "z": "lab12_tab",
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
    "x": 580,
    "y": 260,
    "wires": []
  },
  {
    "id": "lab12_grp",
    "type": "ui-group",
    "name": "Lab 12: MQTT control",
    "page": "ws_ui_page",
    "width": "6",
    "height": "1",
    "order": 4,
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
Published {"temperature":28.40,"humidity":61.00}
Received ON
Published {"temperature":28.50,"humidity":61.00}
Received OFF
```

## Try this

- Open a second MQTT client (MQTTX, or the live MQTT slide) and publish `ON` to `ws/g01/led/set` yourself. The LED and the dashboard switch both react.
- Subscribe to `ws/g01/led/state` in that client *after* switching the LED: you get the last state immediately. That's the retained flag.
- Add a third command, `BLINK`, that blinks the LED 3 times in `onMessage`.

## If it doesn't work

| What you see | Why |
|---|---|
| `failed, state -2` over and over | No internet, or the broker address is mistyped. |
| Readings arrive but the LED never reacts | The topic in Node-RED doesn't match `TOPIC_SET` exactly (check the group number and `led/set`). |
| LED reacts but the dashboard switch doesn't move | Node-RED isn't subscribed to `led/state`, or the group number differs. |
| `Received on` but nothing happens | Commands are case-sensitive: send `ON` / `OFF`. |
| Connects, then disconnects every few seconds | Another board uses the same client ID, or `mqtt.loop()` isn't running often (a long `delay` crept into `loop()`). |
{% endraw %}
