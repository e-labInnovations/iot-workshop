# Lab 11 code: Publish over MQTT
{% raw %}

[← All sketches](./) · [Lab 11 steps](../lab-guide.md#lab-11-publish-over-mqtt-25-min) · [Source: `firmware/lab11_mqtt_publish`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab11_mqtt_publish/lab11_mqtt_publish.ino) · [Next: Lab 12 →](lab12.md)

**What it does:** every 5 seconds, **publishes** the temperature and humidity to the public MQTT broker `broker.emqx.io` on the topic `ws/g01/sensors`. Node-RED (and anyone else) **subscribed** to that topic receives it.

**New ideas:** MQTT, broker, topic, publish, client ID, reconnecting, `c_str()`.

## How it's connected

<div class="ns-doc" data-story="lab11"></div>

## MQTT in one minute

In Labs 8 to 10 the ESP32 talked **directly** to Node-RED. MQTT puts a post office in the middle, the **broker**:

```
ESP32 ──publish "ws/g01/sensors"──▶ broker.emqx.io ──▶ everyone subscribed to "ws/g01/sensors"
```

- A **topic** is like an address on a letter: `ws/g01/sensors`. The `/` builds levels, like folders.
- **Publish** = send a message to a topic. **Subscribe** = "send me everything on this topic".
- The ESP32 doesn't know who listens, and Node-RED doesn't know who sends. They only both know the broker. Add a phone app or a second dashboard later and the ESP32 code doesn't change.
- Both sides connect **out** to the broker, so the router's NAT is no problem ([Lab 9](lab09.md#why-polling)).

`broker.emqx.io` is a free, **public** broker run by EMQ: no account, no password, and port **1883** is **not encrypted**. Anyone in the world can subscribe to `ws/#` and read your data. That is fine for a temperature reading, and it's exactly what [Lab 13](lab13.md) fixes.

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | ESP32 core (built in) | Joins the Wi-Fi. Also provides `WiFiClient`, a plain (unencrypted) TCP connection. |
| `<PubSubClient.h>` | Install: *PubSubClient* by Nick O'Leary | Speaks the **MQTT** protocol: connect to a broker, publish, subscribe, keep-alive pings. It needs a network connection to talk through, so we give it a `WiFiClient`. |
| `<DHT.h>` | Install: *DHT sensor library* by Adafruit | Reads the DHT11, as in [Lab 8](lab08.md). |

Same pattern as Lab 8: a connection object (`WiFiClient`) plus a protocol library on top (`PubSubClient`, where Lab 8 used `HTTPClient`).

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
// Lab 11: Publish sensor readings over MQTT
//
// Broker: broker.emqx.io, port 1883 (public, no password, NOT encrypted)
// Topic:  ws/<group>/sensors
//
// Libraries: "PubSubClient" by Nick O'Leary, "DHT sensor library" by Adafruit

#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

#define WIFI_SSID  "IoT-Workshop"
#define WIFI_PASS  "change-me"
#define TOPIC      "ws/g01/sensors"      // change g01 to your group

DHT dht(4, DHT11);
WiFiClient net;
PubSubClient mqtt(net);

void connectMqtt() {
  while (!mqtt.connected()) {
    Serial.print("MQTT connecting... ");
    String clientId = "esp32-" + String(random(100000));
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("connected");
    } else {
      Serial.print("failed, state ");
      Serial.println(mqtt.state());
      delay(2000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  dht.begin();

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
  mqtt.loop();

  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (!isnan(t) && !isnan(h)) {
    String json = "{\"temperature\":" + String(t) + ",\"humidity\":" + String(h) + "}";
    mqtt.publish(TOPIC, json.c_str());
    Serial.println("Published " + json);
  }

  delay(5000);
}
```

## Line by line

### Libraries and settings

```cpp
#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>
```

Wi-Fi, MQTT, sensor.

```cpp
#define WIFI_SSID  "IoT-Workshop"
#define WIFI_PASS  "change-me"
```

Workshop Wi-Fi details.

```cpp
#define TOPIC      "ws/g01/sensors"      // change g01 to your group
```

The topic we publish to. **Change `g01` to your group** (`g05` for group 5). Everyone shares one public broker, so if two groups use the same topic their readings get mixed on each other's dashboards.

### Global objects

```cpp
DHT dht(4, DHT11);
```

The DHT11 on GPIO 4.

```cpp
WiFiClient net;
```

A plain TCP connection: the "tube" MQTT will travel through. Plain, because port 1883 is unencrypted. (Lab 13 swaps this one line for `WiFiClientSecure`.)

```cpp
PubSubClient mqtt(net);
```

The MQTT client, told to use `net` for its connection.

### `connectMqtt()`: connect, and keep trying

```cpp
void connectMqtt() {
  while (!mqtt.connected()) {
```

Our own helper function. `!` means "not": **while we are not connected**, keep trying. If we are already connected, the loop body never runs and the function returns immediately. That makes it safe to call at the start of every `loop()`.

```cpp
    Serial.print("MQTT connecting... ");
```

Progress message.

```cpp
    String clientId = "esp32-" + String(random(100000));
```

Every client connected to a broker needs a **unique client ID**. If two clients use the same ID, the broker kicks the older one off, and the two boards end up kicking each other off in a loop. Hundreds of people use this public broker, so we make a random one, like `esp32-48213`. `random(100000)` gives a number from 0 to 99999 (on the ESP32 it comes from the hardware random generator).

```cpp
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("connected");
```

Tries to connect and returns `true` on success.

`.c_str()` turns the Arduino `String` into a plain C string (`const char*`), which is what PubSubClient wants. Many libraries only accept that form.

```cpp
    } else {
      Serial.print("failed, state ");
      Serial.println(mqtt.state());
      delay(2000);
    }
  }
}
```

If it failed, print the reason code from `mqtt.state()`, wait 2 s and go round the `while` again:

| State | Name in the library | Usually means |
|---|---|---|
| `-4` | `MQTT_CONNECTION_TIMEOUT` | The broker stopped answering. |
| `-3` | `MQTT_CONNECTION_LOST` | The connection broke. |
| `-2` | `MQTT_CONNECT_FAILED` | Couldn't reach the broker at all: wrong address/port, no internet, a firewall blocking 1883, or (Lab 13) TLS failure. |
| `-1` | `MQTT_DISCONNECTED` | Not connected yet. |
| `0` | `MQTT_CONNECTED` | All good. |
| `1` | `MQTT_CONNECT_BAD_PROTOCOL` | Broker doesn't speak this MQTT version. |
| `2` | `MQTT_CONNECT_BAD_CLIENT_ID` | Client ID rejected. |
| `3` | `MQTT_CONNECT_UNAVAILABLE` | Broker is busy or down. |
| `4` | `MQTT_CONNECT_BAD_CREDENTIALS` | Wrong username/password (Lab 13). |
| `5` | `MQTT_CONNECT_UNAUTHORIZED` | User not allowed (Lab 13). |

### `setup()`

```cpp
void setup() {
  Serial.begin(115200);
  dht.begin();
```

Serial Monitor and sensor.

```cpp
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");
```

Join the Wi-Fi and wait. See [Lab 6](lab06.md).

```cpp
  mqtt.setServer("broker.emqx.io", 1883);
}
```

Which broker to use: host name and port. **1883** is the standard port for unencrypted MQTT (8883 is the encrypted one). This only stores the setting; the connection happens in `connectMqtt()`.

### `loop()`

```cpp
void loop() {
  connectMqtt();
```

Make sure we're connected. Normally returns at once; after a Wi-Fi hiccup or broker restart, it reconnects.

```cpp
  mqtt.loop();
```

Gives PubSubClient its turn: send the keep-alive "ping" that tells the broker we're still here (every 15 s by default), and read anything incoming. This lab only publishes, but without regular `mqtt.loop()` calls the broker would eventually drop us. (Lab 12 needs it far more, to receive messages.)

```cpp
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (!isnan(t) && !isnan(h)) {
```

Read the sensor and only continue if both values are real numbers ([Lab 8](lab08.md) explains `isnan`).

```cpp
    String json = "{\"temperature\":" + String(t) + ",\"humidity\":" + String(h) + "}";
```

The same JSON as Labs 8 and 10. MQTT doesn't care what the message contains; we use JSON so Node-RED can read it easily.

```cpp
    mqtt.publish(TOPIC, json.c_str());
```

Sends the message to the topic. Again `.c_str()` because PubSubClient wants a plain C string. PubSubClient's default maximum packet size is 256 bytes, plenty for this short message.

```cpp
    Serial.println("Published " + json);
  }

  delay(5000);
}
```

Print it, then wait 5 s. A `delay` is acceptable here because we only send. In Lab 12 we also receive, so it switches to the `millis()` timer from [Lab 10](lab10.md).

## The Node-RED side

The sketch publishes; the **IoT Workshop** tab of the starter flow subscribes and draws the dashboard. The bright nodes are the ones this lab uses; the faded ones belong to other labs.

![Node-RED flow for Lab 11](img/nodered-lab11.png)

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `debug`, `comment`, `function`, `mqtt in` | Nothing to install | 4.1 |
| @flowfuse/node-red-dashboard | `ui-chart`, `ui-gauge`, `ui-text` | ☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard` | 1.38.0 |

<!-- palette:end -->

### The journey of one reading

1. The ESP32 publishes `{"temperature":28.40,"humidity":61.00}` to `ws/g01/sensors` on `broker.emqx.io:1883`.
2. The broker passes it to everyone subscribed to that topic. Node-RED's **sensors** node is one of them (and so is the slides' live client, and anyone else on the internet).
3. **sensors** parses the text into a JavaScript object and sends it to **raw sensor JSON** (the debug sidebar) and **split readings**.
4. **split readings** sends the temperature to output 1 and the humidity to output 2.
5. The **Temperature** and **Humidity** gauges move, and the **history** chart adds one point to each line.

Nothing in Node-RED knows the ESP32's address, and the ESP32 doesn't know Node-RED's. They only share the broker and a topic name: that's publish/subscribe.

### Node by node

| Node | Palette type | What it does | Settings |
|---|---|---|---|
| **sensors** | `mqtt in` (network) | Subscribes to the sensor topic | Topic `ws/g01/sensors`, QoS 1, output *a parsed JSON object*, broker **MQTT broker** |
| **MQTT broker** | `mqtt-broker` (config node, no box on the canvas) | The connection every MQTT node shares | Server `broker.emqx.io`, port `1883`, no TLS, MQTT 3.1.1, keepalive 60 s, clean session |
| **raw sensor JSON** | `debug` | Shows each message in the debug sidebar (the bug icon, right side) | Output `msg.payload`, to the sidebar |
| **split readings** | `function` | One reading in, up to four messages out | 4 outputs: temperature, humidity, light, rssi |
| **Temperature** | `ui-gauge` (dashboard 2) | Half gauge with a needle | 0 to 50 °C; blue from 0, green from 20, amber from 32, red from 40 |
| **Humidity** | `ui-gauge` | Half gauge | 0 to 100 %; amber from 0, green from 30, blue from 70 |
| **Light** | `ui-gauge` | Three-quarter gauge (empty in this lab: the sketch sends no light value) | 0 to 100 % |
| **history** | `ui-chart` | Line chart "Temperature & humidity", one line per `msg.topic` | X axis = time, keeps the last 1 hour |
| **Wi-Fi RSSI (dBm)** | `ui-text` | Shows the signal strength, if the device sends `rssi` | |
| **status** → **Device** | `mqtt in` → `ui-text` | Shows whatever arrives on `ws/g01/status` | QoS 1, output text. Our sketches don't publish a status, so it stays blank here |

QoS 1 on the subscription means "the broker must deliver at least once". The ESP32 publishes with PubSubClient's default QoS 0, and a message is delivered with the lower of the two, so in practice it's QoS 0 end to end.

### The function node: split readings

```javascript
const d = msg.payload;
// one output per reading; null means the sensor failed (e.g. DHT not wired)
const out = (v, topic) => (v === null || v === undefined) ? null : { payload: v, topic };
return [
    out(d.temperature, "Temperature"),
    out(d.humidity, "Humidity"),
    out(d.light, "Light"),
    out(d.rssi, "RSSI")
];
```

| Line | What it does |
|---|---|
| `const d = msg.payload;` | The **sensors** node already turned the JSON text into an object (output: *parsed JSON object*), so `d.temperature` is a number. |
| `const out = (v, topic) => ...` | A tiny helper: if the value is missing it returns `null`, otherwise a new message `{ payload: v, topic }`. The `topic` becomes the line's name in the **history** chart. |
| `return [ ... ];` | A function node with **4 outputs** returns an array of 4 messages, one per output: temperature → output 1, humidity → 2, light → 3, rssi → 4. |
| `out(d.light, "Light")`, `out(d.rssi, "RSSI")` | Our sketch only sends temperature and humidity, so these are `undefined` and the helper returns `null`. In Node-RED, `null` on an output means "send nothing", so the Light gauge and RSSI text simply stay empty. (The Simulator tab sends all four.) |

**Change `g01` to your group.** Every MQTT node in the flow has a topic like `ws/g01/sensors`. Double-click each MQTT node (the purple ones, on the **IoT Workshop** and **AI** tabs) and change `g01` to your group id, the same as in your sketch, then **Deploy**. Ctrl+F `g01` in the editor finds them all ([node-red/README.md](https://github.com/e-labInnovations/iot-workshop/blob/main/node-red/README.md#import)).

### Node-RED flow for just this lab

Saved next to the sketch: [`firmware/lab11_mqtt_publish/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab11_mqtt_publish/nodered-flow.json). It opens on its own tab, **Lab 11: MQTT publish**, with the dashboard and broker settings it needs. Import it (☰ → **Import** → select the file or paste it → **Import** → **Deploy**) **instead of** the starter flow, not as well: both use the same URLs and topics. Needs `@flowfuse/node-red-dashboard`.

```json
[
  {
    "id": "lab11_tab",
    "type": "tab",
    "label": "Lab 11: MQTT publish",
    "disabled": false,
    "info": "Subscribes to ws/g01/sensors on broker.emqx.io. Change g01 to your group.",
    "env": []
  },
  {
    "id": "lab11_ws_c1",
    "type": "comment",
    "z": "lab11_tab",
    "name": "Stage 2 + 3) MQTT sensors: ESP32 -> broker -> here",
    "info": "Subscribes to ws/g01/sensors (JSON). The function splits it into one message per reading, with msg.topic as the series name for the chart. Stage 1 (HTTP) feeds the same function, so the dashboard works in every stage.",
    "x": 230,
    "y": 40,
    "wires": []
  },
  {
    "id": "lab11_ws_in_sensors",
    "type": "mqtt in",
    "z": "lab11_tab",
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
    "y": 100,
    "wires": [
      [
        "lab11_ws_fn_split",
        "lab11_ws_dbg_sensors"
      ]
    ]
  },
  {
    "id": "lab11_ws_dbg_sensors",
    "type": "debug",
    "z": "lab11_tab",
    "name": "raw sensor JSON",
    "active": true,
    "tosidebar": true,
    "console": false,
    "tostatus": false,
    "complete": "payload",
    "targetType": "msg",
    "statusVal": "",
    "statusType": "auto",
    "x": 380,
    "y": 60,
    "wires": []
  },
  {
    "id": "lab11_ws_fn_split",
    "type": "function",
    "z": "lab11_tab",
    "name": "split readings",
    "func": "const d = msg.payload;\n// one output per reading; null means the sensor failed (e.g. DHT not wired)\nconst out = (v, topic) => (v === null || v === undefined) ? null : { payload: v, topic };\nreturn [\n    out(d.temperature, \"Temperature\"),\n    out(d.humidity, \"Humidity\"),\n    out(d.light, \"Light\"),\n    out(d.rssi, \"RSSI\")\n];",
    "outputs": 4,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [
      "temperature",
      "humidity",
      "light",
      "rssi"
    ],
    "x": 370,
    "y": 140,
    "wires": [
      [
        "lab11_ws_g_temp",
        "lab11_ws_chart"
      ],
      [
        "lab11_ws_g_hum",
        "lab11_ws_chart"
      ],
      [
        "lab11_ws_g_light"
      ],
      [
        "lab11_ws_t_rssi"
      ]
    ]
  },
  {
    "id": "lab11_ws_g_temp",
    "type": "ui-gauge",
    "z": "lab11_tab",
    "name": "Temperature",
    "group": "ws_grp_live",
    "order": 1,
    "width": 2,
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
    "x": 620,
    "y": 80,
    "wires": []
  },
  {
    "id": "lab11_ws_g_hum",
    "type": "ui-gauge",
    "z": "lab11_tab",
    "name": "Humidity",
    "group": "ws_grp_live",
    "order": 2,
    "width": 2,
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
    "x": 620,
    "y": 120,
    "wires": []
  },
  {
    "id": "lab11_ws_g_light",
    "type": "ui-gauge",
    "z": "lab11_tab",
    "name": "Light",
    "group": "ws_grp_live",
    "order": 3,
    "width": 2,
    "height": 3,
    "gtype": "gauge-34",
    "gstyle": "needle",
    "title": "Light",
    "units": "%",
    "icon": "",
    "prefix": "",
    "suffix": "",
    "segments": [
      {
        "from": "0",
        "color": "#334155"
      },
      {
        "from": "30",
        "color": "#a3a3a3"
      },
      {
        "from": "70",
        "color": "#facc15"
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
    "x": 610,
    "y": 160,
    "wires": []
  },
  {
    "id": "lab11_ws_chart",
    "type": "ui-chart",
    "z": "lab11_tab",
    "group": "ws_grp_hist",
    "name": "history",
    "label": "Temperature & humidity",
    "order": 1,
    "chartType": "line",
    "category": "topic",
    "categoryType": "msg",
    "xAxisLabel": "",
    "xAxisProperty": "",
    "xAxisPropertyType": "timestamp",
    "xAxisType": "time",
    "xAxisFormat": "",
    "xAxisFormatType": "auto",
    "xmin": "",
    "xmax": "",
    "yAxisLabel": "",
    "yAxisProperty": "payload",
    "yAxisPropertyType": "msg",
    "ymin": "",
    "ymax": "",
    "bins": 10,
    "action": "append",
    "stackSeries": false,
    "pointShape": "circle",
    "pointRadius": 3,
    "showLegend": true,
    "removeOlder": 1,
    "removeOlderUnit": "3600",
    "removeOlderPoints": "",
    "colors": [
      "#ef4444",
      "#3b82f6",
      "#22c55e",
      "#f59e0b",
      "#a855f7",
      "#14b8a6",
      "#ec4899",
      "#64748b",
      "#0ea5e9"
    ],
    "textColor": [
      "#666666"
    ],
    "textColorDefault": true,
    "gridColor": [
      "#e5e5e5"
    ],
    "gridColorDefault": true,
    "width": 9,
    "height": 5,
    "className": "",
    "interpolation": "linear",
    "x": 610,
    "y": 200,
    "wires": [
      []
    ]
  },
  {
    "id": "lab11_ws_in_status",
    "type": "mqtt in",
    "z": "lab11_tab",
    "name": "status",
    "topic": "ws/g01/status",
    "qos": "1",
    "datatype": "utf8",
    "broker": "ws_broker",
    "nl": false,
    "rap": true,
    "rh": 0,
    "inputs": 0,
    "x": 130,
    "y": 320,
    "wires": [
      [
        "lab11_ws_t_status"
      ]
    ]
  },
  {
    "id": "lab11_ws_t_status",
    "type": "ui-text",
    "z": "lab11_tab",
    "group": "ws_grp_ctrl",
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
    "x": 360,
    "y": 320,
    "wires": []
  },
  {
    "id": "lab11_ws_t_rssi",
    "type": "ui-text",
    "z": "lab11_tab",
    "group": "ws_grp_ctrl",
    "order": 3,
    "width": 0,
    "height": 0,
    "name": "Wi-Fi RSSI (dBm)",
    "label": "Wi-Fi RSSI (dBm)",
    "format": "{{msg.payload}}",
    "layout": "row-spread",
    "style": false,
    "font": "",
    "fontSize": 16,
    "color": "#334155",
    "wrapText": false,
    "className": "",
    "x": 620,
    "y": 240,
    "wires": []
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
    "id": "ws_grp_ctrl",
    "type": "ui-group",
    "name": "Control",
    "page": "ws_ui_page",
    "width": "3",
    "height": "1",
    "order": 2,
    "showTitle": true,
    "className": "",
    "visible": "true",
    "disabled": "false",
    "groupType": "default"
  },
  {
    "id": "ws_grp_hist",
    "type": "ui-group",
    "name": "History (last hour)",
    "page": "ws_ui_page",
    "width": "9",
    "height": "1",
    "order": 3,
    "showTitle": true,
    "className": "",
    "visible": "true",
    "disabled": "false",
    "groupType": "default"
  },
  {
    "id": "ws_grp_live",
    "type": "ui-group",
    "name": "Live sensors",
    "page": "ws_ui_page",
    "width": "6",
    "height": "1",
    "order": 1,
    "showTitle": true,
    "className": "",
    "visible": "true",
    "disabled": "false",
    "groupType": "default"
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
    "titleBarStyle": "default"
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
  }
]
```



## On the Serial Monitor (115200 baud)

```
....... Wi-Fi connected
MQTT connecting... connected
Published {"temperature":28.40,"humidity":61.00}
Published {"temperature":28.40,"humidity":60.00}
```

## Try this

- Open an MQTT client on your phone or the live MQTT slide, connect to `broker.emqx.io`, subscribe to `ws/g01/sensors` (your group): your readings appear.
- Subscribe to `ws/#` (`#` = everything below `ws/`): you see **every group's** data. Nothing stopped you. That's the problem Lab 13 solves.
- Add a second topic: `mqtt.publish("ws/g01/uptime", String(millis() / 1000).c_str());`

## If it doesn't work

| What you see | Why |
|---|---|
| `failed, state -2` over and over | Can't reach the broker: no internet on this Wi-Fi, or the network blocks port 1883 (some college networks do). Try a phone hotspot. |
| Connected, but Node-RED shows nothing | Topic mismatch: check `g01` is your group, the same in the sketch and in Node-RED. Topics are case-sensitive. |
| Another group's numbers on your dashboard | Both groups use the same topic. |
| Connects, drops, connects again | Another board is using the same client ID (unlikely with the random one), or Wi-Fi signal is weak. |
{% endraw %}
