# Extra 5 code: Too-hot alert
{% raw %}

[← All sketches](../) · [All extras](./) · [Source: `firmware/extras/x05_too_hot`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x05_too_hot/x05_too_hot.ino) · [Next: Extra 6 →](extra06.md)

**What it does:** the ESP32 sends temperature and humidity every 5 seconds, exactly like Lab 12. On the dashboard you type a limit ("alert above 32 °C"). When the temperature goes **over** the limit, Node-RED pops up *Too hot: 33.1 °C* on the dashboard and tells the ESP32 to sound the alarm: the LED blinks fast. When it drops back, you get *Back to normal* and the blinking stops.

**The point:** an alert should fire **once per crossing**, not every 5 seconds. That small piece of memory ("was it already hot?") is what makes an alert useful instead of annoying.

## How it's connected

<div class="ns-doc" data-story="extra05" data-snoop="0"></div>

## Parts

| Part | Wiring |
|---|---|
| DHT11 | DATA → GPIO 4, VCC → 3V3, GND → GND (wired since [Lab 5](../lab05.md)) |
| LED | the on-board LED on GPIO 2 |

To test without waiting for a hot day: hold the DHT11 between your fingers, or breathe on it, and set the limit 1 °C above the current reading.

## The topics

| Topic | Direction | Payload | Who sends it |
|---|---|---|---|
| `ws/g01/sensors` | ESP32 → Node-RED | `{"temperature":28.40,"humidity":61.00}` | the ESP32, every 5 s (same as Lab 12) |
| `ws/g01/alarm` | Node-RED → ESP32 | `ON` or `OFF` | the flow, only when the temperature crosses the limit |

`sensors` is the same topic as Labs 11 and 12, so the starter flow's gauges keep working while this extra runs.

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](../libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | ESP32 core (built in) | Join the workshop Wi-Fi, and provides `WiFiClient`. |
| `<PubSubClient.h>` | Install: *PubSubClient* by Nick O'Leary | Talks MQTT. |
| `<DHT.h>` | Install: *DHT sensor library* by Adafruit | Reads the DHT11. |

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |
| PubSubClient | Nick O'Leary | Library Manager: search `PubSubClient`, pick the one *by Nick O'Leary* | 2.8 | [knolleary/pubsubclient](https://github.com/knolleary/pubsubclient) |
| DHT sensor library | Adafruit | Library Manager: search `DHT sensor library` | 1.4.7 | [adafruit/DHT-sensor-library](https://github.com/adafruit/DHT-sensor-library) |
| Adafruit Unified Sensor | Adafruit | Installed with the DHT library: click **Install all** | 1.1.15 | [adafruit/Adafruit_Sensor](https://github.com/adafruit/Adafruit_Sensor) |

<!-- libs:end -->

## What's new compared with Lab 12

| Lab 12 | Extra 5 |
|---|---|
| Subscribes to `led/set`: `ON` = LED on | Subscribes to `alarm`: `ON` = LED **blinks fast** |
| Reports `led/state` back | No state report: the alarm is a signal, not a switch |
| — | `alarmOn` and `lastBlink`: a second non-blocking timer that blinks the LED |

Reading and publishing the sensors is unchanged.

## The whole sketch

```cpp
// Extra 5: Too-hot alert
//
// The ESP32 sends readings; Node-RED compares them with the limit you set on the dashboard
// and switches an alarm on the ESP32: the LED blinks fast while it's too hot.
//   publishes   ws/<group>/sensors   {"temperature":..,"humidity":..} every 5 s
//   subscribes  ws/<group>/alarm     ON / OFF from Node-RED
//
// Needs: DHT11 DATA -> GPIO 4, VCC -> 3V3, GND -> GND. LED: on-board (GPIO 2).
// Node-RED: import nodered-flow.json from this folder (tab "Extra 5: Too-hot alert").
// Libraries: "PubSubClient" by Nick O'Leary, "DHT sensor library" by Adafruit

#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

#define WIFI_SSID    "IoT-Workshop"
#define WIFI_PASS    "change-me"
#define TOPIC_DATA   "ws/g01/sensors"      // change g01 to your group
#define TOPIC_ALARM  "ws/g01/alarm"
#define LED_PIN      2

DHT dht(4, DHT11);
WiFiClient net;
PubSubClient mqtt(net);
unsigned long lastSend = 0;
unsigned long lastBlink = 0;
bool alarmOn = false;

// Called when Node-RED switches the alarm
void onMessage(char* topic, byte* payload, unsigned int length) {
  String msg = "";
  for (int i = 0; i < length; i++) msg += (char)payload[i];
  Serial.println("Alarm " + msg);

  alarmOn = (msg == "ON");
  if (!alarmOn) digitalWrite(LED_PIN, LOW);
}

void connectMqtt() {
  while (!mqtt.connected()) {
    Serial.print("MQTT connecting... ");
    String clientId = "esp32-" + String(random(100000));
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("connected");
      mqtt.subscribe(TOPIC_ALARM);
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
  mqtt.loop();

  // blink fast while the alarm is on, without stopping the rest of the loop
  if (alarmOn && millis() - lastBlink > 150) {
    lastBlink = millis();
    digitalWrite(LED_PIN, !digitalRead(LED_PIN));
  }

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

### Settings and objects

```cpp
#define TOPIC_DATA   "ws/g01/sensors"      // change g01 to your group
#define TOPIC_ALARM  "ws/g01/alarm"
#define LED_PIN      2
```

Where the readings go, where the alarm comes from, and the LED pin. Change `g01` in both topics.

```cpp
DHT dht(4, DHT11);
WiFiClient net;
PubSubClient mqtt(net);
unsigned long lastSend = 0;
```

The sensor on GPIO 4, the network connection, the MQTT client and the 5-second timer: all as in [Lab 12](../lab12.md#objects).

```cpp
unsigned long lastBlink = 0;
bool alarmOn = false;
```

Two new variables. `alarmOn` remembers whether Node-RED has switched the alarm on (`bool` = true or false). `lastBlink` is the time of the last LED flip, for the blink timer.

### `onMessage()`: the alarm switches

```cpp
void onMessage(char* topic, byte* payload, unsigned int length) {
  String msg = "";
  for (int i = 0; i < length; i++) msg += (char)payload[i];
  Serial.println("Alarm " + msg);
```

Build the text from the bytes, as in [Lab 12](../lab12.md#the-callback-onmessage).

```cpp
  alarmOn = (msg == "ON");
```

`msg == "ON"` is a true/false question; its answer goes straight into `alarmOn`. Anything other than `ON` (normally `OFF`) makes it false.

```cpp
  if (!alarmOn) digitalWrite(LED_PIN, LOW);
}
```

When the alarm stops, make sure the LED is **off**. Without this line it could stay on if it happened to be in the "on" half of a blink. `!` means "not".

### `connectMqtt()` and `setup()`

Same as [Lab 12](../lab12.md#connecting-to-the-broker-connectmqtt), but `connectMqtt()` subscribes to `TOPIC_ALARM` instead of `led/set`.

### `loop()`: blink and measure at the same time

```cpp
  connectMqtt();
  mqtt.loop();
```

Stay connected and receive messages.

```cpp
  if (alarmOn && millis() - lastBlink > 150) {
    lastBlink = millis();
    digitalWrite(LED_PIN, !digitalRead(LED_PIN));
  }
```

The blink. "If the alarm is on **and** 150 ms have passed since the last flip": flip the LED. `digitalRead` on an output pin tells you what you last wrote to it, and `!` turns HIGH into LOW and back. So the LED changes every 150 ms, about 3 blinks a second.

Why not `delay(150)`? Because `loop()` must keep calling `mqtt.loop()`. With delays, the `OFF` message could wait in the queue and the readings would stop. Two timers side by side (blink every 150 ms, measure every 5000 ms) is the same trick as Lab 12's `millis()`, just twice.

```cpp
  if (millis() - lastSend > 5000) {
    ...
      mqtt.publish(TOPIC_DATA, json.c_str());
```

Read the DHT11 and publish the JSON every 5 seconds, unchanged from [Lab 12](../lab12.md#loop).

## The Node-RED side

<div class="flow-draw"></div>

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `inject`, `comment`, `function`, `mqtt in`, `mqtt out` | Nothing to install | 4.1 |
| @flowfuse/node-red-dashboard | `ui-notification`, `ui-number-input`, `ui-text` | ☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard` | 1.38.0 |

<!-- palette:end -->

### The journey of one alert

1. You set **Alert above °C** to 31 on the dashboard. The number box sends `31` with topic `limit`; the function stores it.
2. You hold the sensor. The ESP32 publishes `{"temperature":31.6,...}` to `ws/g01/sensors`.
3. **sensors** (`mqtt in`, output parsed JSON) passes an object to **too hot?**.
4. 31.6 > 31, and before it was **not** hot: a crossing. The function sends:
   - output 1: `ON` → **alarm** → `ws/g01/alarm` → the ESP32 starts blinking;
   - output 2: *Too hot: 31.6 °C* → **pop-up** on the dashboard;
   - output 3: the line *31.6 °C (alert above 31 °C)* → **Temperature** text.
5. Next reading, 31.9: still hot, no crossing. Only output 3 updates the text. No new pop-up.
6. You let go; it drops to 30.8: a crossing back. `OFF` stops the blinking and *Back to normal: 30.8 °C* pops up.

### Node by node

| Node | Palette type | What it does | Settings |
|---|---|---|---|
| **start at 32 °C** | `inject` | Sets the starting limit at deploy | Once after 1 s, payload `32` (number), topic `limit` |
| **alert above °C** | `ui-number-input` | The limit on the dashboard | 0 to 60, step 0.5, topic `limit`; sends on Enter or when you leave the box |
| **sensors** | `mqtt in` | The ESP32's readings | Topic `ws/g01/sensors`, QoS 1, output **a parsed JSON object** |
| **too hot?** | `function` | Compares, remembers, decides (code below) | 3 outputs: `ON/OFF to alarm`, `pop-up`, `status` |
| **alarm** | `mqtt out` | Sends the alarm to the ESP32 | Topic `ws/g01/alarm`, QoS 1, retain false |
| **pop-up** | `ui-notification` | The message in the top-right corner of the dashboard | Shows for 5 s, with a close button |
| **Temperature** | `ui-text` | Current reading and limit | Group *Extra 5: Too-hot alert* |

### The function node: too hot?

```javascript
// The number box sends topic "limit"; the ESP32's readings arrive as JSON objects.
if (msg.topic === "limit") {
    flow.set("limit", Number(msg.payload));       // remember the new limit
    return null;
}

const t = Number(msg.payload.temperature);        // {"temperature":28.4,...} -> 28.4
if (isNaN(t)) return null;                        // not a reading: ignore it

const limit = flow.get("limit") ?? 32;            // 32 °C until you change it
const hot = t > limit;
const status = { payload: `${t.toFixed(1)} °C (alert above ${limit} °C)` };

const wasHot = flow.get("hot") === true;
if (hot === wasHot) return [null, null, status];  // no crossing: only update the text
flow.set("hot", hot);

const alarm = { payload: hot ? "ON" : "OFF" };    // to the ESP32: blink or stop
const toast = { payload: hot ? `Too hot: ${t.toFixed(1)} °C` : `Back to normal: ${t.toFixed(1)} °C` };
return [alarm, toast, status];
```

| Lines | What they do |
|---|---|
| `if (msg.topic === "limit") { ... return null; }` | The number box (and the start-up inject) send topic `limit`. Store the new limit in **flow context** and send nothing. |
| `Number(msg.payload.temperature)` | The `mqtt in` node already turned the JSON text into an object, so `.temperature` reads one field. |
| `if (isNaN(t)) return null;` | If the message has no temperature (a typo, a different device), ignore it instead of comparing `NaN`. |
| `flow.get("limit") ?? 32` | The stored limit, or 32 if none has been set yet. |
| `const hot = t > limit;` | true or false: is it too hot **now**? |
| `const wasHot = flow.get("hot") === true;` | Was it too hot at the **previous** reading? On the very first reading nothing is stored yet; `=== true` treats that as "not hot", so you don't get a *Back to normal* pop-up at start-up. |
| `if (hot === wasHot) return [null, null, status];` | No crossing: send nothing to outputs 1 and 2, only the status text. This is the line that stops the alert from repeating every 5 s. |
| `flow.set("hot", hot);` | Remember the new state. |
| `const alarm = ...; const toast = ...;` | Build the two messages: `ON`/`OFF` for the ESP32, and the pop-up text. `t.toFixed(1)` rounds to one decimal: `31.6`. |
| `return [alarm, toast, status];` | Three outputs, three items, in order. |

**Change `g01` to your group** in **sensors** and **alarm**.

### Node-RED flow for this extra

Saved next to the sketch: [`firmware/extras/x05_too_hot/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x05_too_hot/nodered-flow.json). It opens on its own tab, **Extra 5: Too-hot alert**, and adds the card *Extra 5: Too-hot alert* to your dashboard page. It reuses the starter flow's broker and dashboard settings, so it can sit next to the starter flow (keep the existing nodes when Node-RED asks). It reads the same `ws/g01/sensors` topic as the starter flow's gauges. ☰ → **Import** → select the file or paste it → **Import** → **Deploy**.

```json
[
  {
    "id": "x05_tab",
    "type": "tab",
    "label": "Extra 5: Too-hot alert",
    "disabled": false,
    "info": "Readings from ws/g01/sensors are compared with the limit set on the dashboard. When the temperature crosses it, the flow publishes ON/OFF to ws/g01/alarm (the ESP32 blinks) and pops up a notification, once per crossing. Change g01 to your group.",
    "env": []
  },
  {
    "id": "x05_c1",
    "type": "comment",
    "z": "x05_tab",
    "name": "Extra 5) Above the limit: alarm ON + pop-up, once per crossing",
    "info": "",
    "x": 280,
    "y": 40,
    "wires": []
  },
  {
    "id": "x05_def",
    "type": "inject",
    "z": "x05_tab",
    "name": "start at 32 °C",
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
    "topic": "limit",
    "payload": "32",
    "payloadType": "num",
    "x": 140,
    "y": 100,
    "wires": [
      [
        "x05_num",
        "x05_fn"
      ]
    ]
  },
  {
    "id": "x05_num",
    "type": "ui-number-input",
    "z": "x05_tab",
    "group": "x05_grp",
    "name": "alert above °C",
    "label": "Alert above °C",
    "order": 1,
    "width": 0,
    "height": 0,
    "topic": "limit",
    "topicType": "str",
    "min": 0,
    "max": 60,
    "step": 0.5,
    "tooltip": "",
    "delay": 300,
    "passthru": false,
    "sendOnDelay": false,
    "sendOnBlur": true,
    "sendOnEnter": true,
    "className": "",
    "clearable": false,
    "icon": "",
    "iconPosition": "left",
    "iconInnerPosition": "inside",
    "spinner": "default",
    "x": 350,
    "y": 100,
    "wires": [
      [
        "x05_fn"
      ]
    ]
  },
  {
    "id": "x05_in",
    "type": "mqtt in",
    "z": "x05_tab",
    "name": "sensors",
    "topic": "ws/g01/sensors",
    "qos": "1",
    "datatype": "json",
    "broker": "ws_broker",
    "nl": false,
    "rap": true,
    "rh": 0,
    "inputs": 0,
    "x": 140,
    "y": 160,
    "wires": [
      [
        "x05_fn"
      ]
    ]
  },
  {
    "id": "x05_fn",
    "type": "function",
    "z": "x05_tab",
    "name": "too hot?",
    "func": "// The number box sends topic \"limit\"; the ESP32's readings arrive as JSON objects.\nif (msg.topic === \"limit\") {\n    flow.set(\"limit\", Number(msg.payload));       // remember the new limit\n    return null;\n}\n\nconst t = Number(msg.payload.temperature);        // {\"temperature\":28.4,...} -> 28.4\nif (isNaN(t)) return null;                        // not a reading: ignore it\n\nconst limit = flow.get(\"limit\") ?? 32;            // 32 °C until you change it\nconst hot = t > limit;\nconst status = { payload: `${t.toFixed(1)} °C (alert above ${limit} °C)` };\n\nconst wasHot = flow.get(\"hot\") === true;\nif (hot === wasHot) return [null, null, status];  // no crossing: only update the text\nflow.set(\"hot\", hot);\n\nconst alarm = { payload: hot ? \"ON\" : \"OFF\" };    // to the ESP32: blink or stop\nconst toast = { payload: hot ? `Too hot: ${t.toFixed(1)} °C` : `Back to normal: ${t.toFixed(1)} °C` };\nreturn [alarm, toast, status];\n",
    "outputs": 3,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [
      "ON/OFF to alarm",
      "pop-up",
      "status"
    ],
    "x": 570,
    "y": 140,
    "wires": [
      [
        "x05_out"
      ],
      [
        "x05_toast"
      ],
      [
        "x05_txt"
      ]
    ]
  },
  {
    "id": "x05_out",
    "type": "mqtt out",
    "z": "x05_tab",
    "name": "alarm",
    "topic": "ws/g01/alarm",
    "qos": "1",
    "retain": "false",
    "respTopic": "",
    "contentType": "",
    "userProps": "",
    "correl": "",
    "expiry": "",
    "broker": "ws_broker",
    "x": 790,
    "y": 100,
    "wires": []
  },
  {
    "id": "x05_toast",
    "type": "ui-notification",
    "z": "x05_tab",
    "ui": "ws_ui_base",
    "position": "top right",
    "colorDefault": true,
    "color": "#000000",
    "displayTime": "5",
    "showCountdown": true,
    "outputs": 0,
    "allowDismiss": true,
    "dismissText": "Close",
    "allowConfirm": false,
    "confirmText": "Confirm",
    "raw": false,
    "className": "",
    "name": "pop-up",
    "x": 790,
    "y": 140,
    "wires": []
  },
  {
    "id": "x05_txt",
    "type": "ui-text",
    "z": "x05_tab",
    "group": "x05_grp",
    "order": 2,
    "width": 0,
    "height": 0,
    "name": "Temperature",
    "label": "Temperature",
    "format": "{{msg.payload}}",
    "layout": "row-spread",
    "style": false,
    "font": "",
    "fontSize": 16,
    "color": "#334155",
    "wrapText": true,
    "className": "",
    "x": 800,
    "y": 180,
    "wires": []
  },
  {
    "id": "x05_grp",
    "type": "ui-group",
    "name": "Extra 5: Too-hot alert",
    "page": "ws_ui_page",
    "width": "4",
    "height": "1",
    "order": 15,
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
Published {"temperature":30.80,"humidity":58.00}
Published {"temperature":31.60,"humidity":63.00}
Alarm ON
Published {"temperature":31.90,"humidity":66.00}
Published {"temperature":30.80,"humidity":60.00}
Alarm OFF
```

## Try this

- Set the limit to 1 °C below the room temperature: the alarm fires at the next reading. Set it back up: *Back to normal*.
- Add a **humidity** alert too (`msg.payload.humidity`, its own number box with topic `hlimit`).
- Make the `alarm` message **retained** (double-click **alarm**, set *Retain* to true). Now if the ESP32 restarts during an alarm, it starts blinking again as soon as it reconnects. Why is that good here, but bad for `led/set` in Lab 12?
- Add a **delay**: only alert if it stays hot for 3 readings in a row (count in flow context).

## If it doesn't work

| What you see | Why |
|---|---|
| Readings publish but no pop-up ever | The limit is above the current temperature: lower it. Or the **sensors** topic doesn't match your group. |
| Pop-up appears but the LED doesn't blink | `TOPIC_ALARM` in the sketch and the **alarm** node's topic differ (group number). |
| A new pop-up every 5 s | You edited the function and removed the `if (hot === wasHot)` line. |
| No `Published` lines at all | The DHT11 isn't answering: check its wiring ([Lab 5](../lab05.md)). |
| The LED blinks once and stays on/off | A long `delay()` crept into `loop()`; the blink needs `loop()` to run constantly. |
{% endraw %}
