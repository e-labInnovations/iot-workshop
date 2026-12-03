# Extra 7 code: Inside vs outside
{% raw %}

[← All sketches](../) · [All extras](./) · [Source: `firmware/extras/x07_inside_outside`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x07_inside_outside/x07_inside_outside.ino) · [Next: Extra 8 →](extra08.md)

**What it does:** the ESP32 sends your room's temperature and humidity every 5 seconds, exactly like [Lab 11](../lab11.md). Node-RED, on its own, asks a free internet weather service for the weather **outside** your college, and the dashboard shows both side by side with a line like *"Inside is 3.2 °C warmer"*.

**New ideas:** Node-RED fetching data from the internet (`http request`), reading a JSON answer from a web API, combining two sources that arrive at different times with `flow` context.

The interesting part of this extra is in Node-RED. The sketch is Lab 11 with the light and LED parts removed.

## How it's connected

<div class="ns-doc tall" data-story="extra07" data-snoop="0"></div>

## Parts

- DHT11: DATA → GPIO 4, VCC → 3V3, GND → GND (same as [Lab 5](../lab05.md)).

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](../libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | ESP32 core (built in) | Join the workshop Wi-Fi. Also provides `WiFiClient`, a plain TCP connection. |
| `<PubSubClient.h>` | Install: *PubSubClient* by Nick O'Leary | Speaks MQTT: connect and publish. |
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

On the ESP32 side, **less**: no LED, no subscribe, no callback. It only publishes, like Lab 11, and uses a plain `delay(5000)` because it has nothing else to listen for. Everything new is on the [Node-RED side](#the-node-red-side).

| Topic | Direction | Payload |
|---|---|---|
| `ws/g01/sensors` | ESP32 → broker → Node-RED | `{"temperature":28.40,"humidity":61.00}` every 5 s |

## The whole sketch

```cpp
// Extra 7: Inside vs outside
//
// Publishes the room's temperature and humidity to ws/<group>/sensors every 5 s.
// Node-RED asks a free weather service (Open-Meteo, no key needed) for the weather
// outside, and the dashboard shows inside and outside side by side.
//
// Needs: DHT11 (DATA -> GPIO 4, VCC -> 3V3, GND -> GND)
// Node-RED: import nodered-flow.json from this folder
// Libraries: "PubSubClient" by Nick O'Leary, "DHT sensor library" by Adafruit

#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

#define WIFI_SSID   "IoT-Workshop"
#define WIFI_PASS   "change-me"
#define TOPIC_DATA  "ws/g01/sensors"      // change g01 to your group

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
    mqtt.publish(TOPIC_DATA, json.c_str());
    Serial.println("Published " + json);
  }

  delay(5000);
}
```

## Line by line

### Comments and libraries

```cpp
#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>
```

Wi-Fi, MQTT and the sensor library, as in [Lab 11](../lab11.md).

### Settings

```cpp
#define WIFI_SSID   "IoT-Workshop"
#define WIFI_PASS   "change-me"
#define TOPIC_DATA  "ws/g01/sensors"      // change g01 to your group
```

Your Wi-Fi and the topic. It's the **same topic** the starter flow's gauges listen to, so your normal dashboard also keeps working.

### Objects

```cpp
DHT dht(4, DHT11);
WiFiClient net;
PubSubClient mqtt(net);
```

The sensor on GPIO 4, a plain TCP connection, and the MQTT client that talks through it. Explained in [Lab 11](../lab11.md).

### `connectMqtt()`

```cpp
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
```

Keep trying to connect with a random client ID until it works. Same as [Lab 12](../lab12.md#connecting-to-the-broker-connectmqtt), minus the subscribe: this sketch doesn't listen to anything.

### `setup()`

```cpp
void setup() {
  Serial.begin(115200);
  dht.begin();
```

Start the Serial Monitor and the sensor.

```cpp
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");
```

Join the Wi-Fi and wait, printing dots ([Lab 6](../lab06.md)).

```cpp
  mqtt.setServer("broker.emqx.io", 1883);
}
```

Which broker to use: the public EMQX broker on the plain MQTT port.

### `loop()`

```cpp
  connectMqtt();
  mqtt.loop();
```

Reconnect if needed, then let the MQTT library do its housekeeping (keep-alive pings).

```cpp
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (!isnan(t) && !isnan(h)) {
```

Read the sensor. `isnan` ("is not a number") catches a failed read, so we never send garbage.

```cpp
    String json = "{\"temperature\":" + String(t) + ",\"humidity\":" + String(h) + "}";
    mqtt.publish(TOPIC_DATA, json.c_str());
    Serial.println("Published " + json);
  }

  delay(5000);
```

Build the JSON text, publish it, print it, wait 5 seconds. `delay` is fine here because the sketch never needs to react to incoming messages.

## The Node-RED side

<div class="flow-draw"></div>

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `inject`, `debug`, `comment`, `function`, `http request`, `mqtt in` | Nothing to install | 4.1 |
| @flowfuse/node-red-dashboard | `ui-gauge`, `ui-text` | ☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard` | 1.38.0 |

<!-- palette:end -->

Two separate paths feed one comparison:

- **Top:** every 10 minutes, Node-RED itself asks [Open-Meteo](https://open-meteo.com/) for the weather outside. Open-Meteo is free and needs no account or key.
- **Bottom:** the ESP32's readings arrive over MQTT every 5 seconds.

Both write their temperature into **flow context** (a small memory shared by all nodes on this tab), and **compare** reads both.

### The journey of the outside temperature

1. **every 10 min** fires once 2 s after Deploy, then every 600 s.
2. **where am I?** builds the web address with your latitude and longitude and puts it in `msg.url`.
3. **Open-Meteo** (an `http request`) sends `GET` to that address. The answer is JSON, and the node turns it into a JavaScript object:

   ```json
   {"latitude": 11.07, "longitude": 75.94, "current_units": {"temperature_2m": "°C", "relative_humidity_2m": "%"},
    "current": {"time": "2026-12-02T15:30", "interval": 900, "temperature_2m": 24.9, "relative_humidity_2m": 91}}
   ```

4. **read outside** picks `current.temperature_2m` and `current.relative_humidity_2m`, saves the temperature as `flow.outside`, and sends three messages: one to the **Outside** gauge, one to **Humidity outside**, one to **compare**.
5. **compare** says which side is warmer and shows it in **Difference**.

### The journey of the inside temperature

1. The ESP32 publishes `{"temperature":28.40,"humidity":61.00}` to `ws/g01/sensors`.
2. **sensors** (`mqtt in`, output *parsed JSON*) receives it as an object.
3. **read inside** saves `flow.inside` and feeds the **Inside** gauge, **Humidity inside**, and **compare**.

### Node by node

| Node | Palette type | What it does | Settings |
|---|---|---|---|
| **every 10 min** | `inject` | Starts a weather request | Repeat every 600 s, **inject once** after 2 s |
| **where am I?** | `function` | Builds the Open-Meteo address | Latitude/longitude inside the code |
| **Open-Meteo** | `http request` | Downloads the current weather | Method `GET`, URL empty (taken from `msg.url`), return **a parsed JSON object** |
| **weather JSON** | `debug` | Shows the full answer in the Debug sidebar | Output `msg.payload` |
| **read outside** | `function` | Picks the two numbers out of the answer | 3 outputs: temperature, humidity, compare |
| **sensors** | `mqtt in` | Receives the ESP32's readings | Topic `ws/g01/sensors`, QoS 1, output **a parsed JSON object** |
| **read inside** | `function` | Picks the two numbers out of the ESP32's JSON | 3 outputs: temperature, humidity, compare |
| **Outside**, **Inside** | `ui-gauge` | Half gauges, 0 to 50 °C, blue/green/orange/red | Group *Extra 7: Inside vs outside* |
| **Humidity outside**, **Humidity inside**, **Difference** | `ui-text` | One line of text each | Same group |
| **compare** | `function` | Writes the "warmer/cooler" sentence | Reads `flow.inside` and `flow.outside` |

### The function node "where am I?"

```javascript
// Where are you? Vengara, Kerala. Find your own numbers on https://www.latlong.net
const lat = 11.05;
const lon = 75.98;
```

Your position on Earth. **Change these two numbers** for another place: search your town on latlong.net (north and east are positive numbers).

```javascript
msg.url = "https://api.open-meteo.com/v1/forecast" +
    "?latitude=" + lat + "&longitude=" + lon +
    "&current=temperature_2m,relative_humidity_2m";
return msg;
```

Build the web address. Everything after `?` are **query parameters**: `latitude`, `longitude`, and `current=` lists what we want right now (temperature 2 m above the ground, and humidity). The `http request` node uses `msg.url` because its own URL box is empty. Paste the address into your browser to see the same JSON yourself.

### The function node "read outside"

```javascript
// Open-Meteo answers: {"current": {"temperature_2m": 24.9, "relative_humidity_2m": 91, ...}, ...}
const now = msg.payload && msg.payload.current;
```

`msg.payload` is the whole answer; `current` is the part with today's numbers. `msg.payload && ...` means "only look inside if there *is* a payload", so a failed request doesn't crash the node.

```javascript
if (!now) {
    node.status({ fill: "red", shape: "ring", text: "no weather data" });
    return null;
}
```

No `current` part (no internet, or the service changed)? Show a red status under the node in the editor and stop (`return null` sends nothing).

```javascript
flow.set("outside", now.temperature_2m);
node.status({ fill: "green", shape: "dot", text: now.temperature_2m + " °C outside" });
```

Remember the outside temperature for **compare**, and show it under the node as a green status.

```javascript
return [
    { payload: now.temperature_2m },
    { payload: now.relative_humidity_2m + " %" },
    { payload: "compare" }
];
```

Three outputs, three new messages: the number for the gauge, a text like `91 %` for the humidity line, and a "go and compare" nudge. A function with several outputs returns an **array**: item 1 goes out of output 1, and so on.

### The function node "read inside"

```javascript
// The ESP32 sends: {"temperature": 28.4, "humidity": 61.0}
const t = msg.payload.temperature;
const h = msg.payload.humidity;
if (typeof t !== "number") return null;
```

The `mqtt in` node already turned the JSON text into an object, so `msg.payload.temperature` is a number. If it isn't (someone published something else on the topic), stop.

```javascript
flow.set("inside", t);
return [
    { payload: t },
    { payload: h + " %" },
    { payload: "compare" }
];
```

Remember it, then feed the gauge, the humidity line and **compare**, mirroring **read outside**.

### The function node "compare"

```javascript
const inside = flow.get("inside");
const outside = flow.get("outside");
if (inside === undefined || outside === undefined) {
    msg.payload = "Waiting for both readings...";
    return msg;
}
```

Read both remembered temperatures. Right after Deploy one of them may not exist yet (the weather arrives after 2 s, the ESP32 every 5 s), so say we're waiting.

```javascript
const diff = Math.round((inside - outside) * 10) / 10;   // one decimal place
```

The difference, rounded to one decimal: multiply by 10, round to a whole number, divide by 10. `28.4 - 24.9` would otherwise print as `3.4999999999999996`.

```javascript
if (diff > 0) msg.payload = "Inside is " + diff + " °C warmer";
else if (diff < 0) msg.payload = "Inside is " + (-diff) + " °C cooler";
else msg.payload = "Same temperature inside and outside";
return msg;
```

Turn the number into a sentence. `-diff` turns `-2.5` into `2.5` so the sentence reads naturally.

**Why flow context?** The two temperatures arrive at different times on different wires. A function node only sees the one message that just arrived, so each side **saves** its value in `flow`, and **compare** reads both whenever either changes.

### Node-RED flow for this extra

Saved next to the sketch: [`firmware/extras/x07_inside_outside/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x07_inside_outside/nodered-flow.json). It opens on its own tab, **Extra 7: Inside vs outside**, and adds the card *Extra 7: Inside vs outside* to your dashboard page. Import it (☰ → **Import** → select the file or paste it → **Import** → **Deploy**). It can sit **next to** the starter flow: it has its own node ids, and it listens to the same `ws/g01/sensors` topic, so both dashboards update together. Change `g01` in the **sensors** node to your group. Needs `@flowfuse/node-red-dashboard`.

```json
[
  {
    "id": "x07_tab",
    "type": "tab",
    "label": "Extra 7: Inside vs outside",
    "disabled": false,
    "info": "Your DHT11 (ws/g01/sensors) next to the weather outside from Open-Meteo (free, no key). Change g01 to your group in the mqtt in node, and lat/lon in 'where am I?'.",
    "env": []
  },
  {
    "id": "x07_c1",
    "type": "comment",
    "z": "x07_tab",
    "name": "Extra 7) inside (your DHT11) vs outside (Open-Meteo)",
    "info": "Outside: every 10 minutes Node-RED asks api.open-meteo.com for the current weather. Inside: the ESP32 publishes every 5 s. 'compare' says which is warmer.",
    "x": 260,
    "y": 40,
    "wires": []
  },
  {
    "id": "x07_tick",
    "type": "inject",
    "z": "x07_tab",
    "name": "every 10 min",
    "props": [
      {
        "p": "payload"
      }
    ],
    "repeat": "600",
    "crontab": "",
    "once": true,
    "onceDelay": "2",
    "topic": "",
    "payload": "",
    "payloadType": "date",
    "x": 140,
    "y": 100,
    "wires": [
      [
        "x07_url"
      ]
    ]
  },
  {
    "id": "x07_url",
    "type": "function",
    "z": "x07_tab",
    "name": "where am I?",
    "func": "// Where are you? Vengara, Kerala. Find your own numbers on https://www.latlong.net\nconst lat = 11.05;\nconst lon = 75.98;\n\nmsg.url = \"https://api.open-meteo.com/v1/forecast\" +\n    \"?latitude=\" + lat + \"&longitude=\" + lon +\n    \"&current=temperature_2m,relative_humidity_2m\";\nreturn msg;",
    "outputs": 1,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "x": 330,
    "y": 100,
    "wires": [
      [
        "x07_http"
      ]
    ]
  },
  {
    "id": "x07_http",
    "type": "http request",
    "z": "x07_tab",
    "name": "Open-Meteo",
    "method": "GET",
    "ret": "obj",
    "paytoqs": "ignore",
    "url": "",
    "tls": "",
    "persist": false,
    "proxy": "",
    "insecureHTTPParser": false,
    "authType": "",
    "senderr": false,
    "headers": [],
    "x": 510,
    "y": 100,
    "wires": [
      [
        "x07_out",
        "x07_dbg"
      ]
    ]
  },
  {
    "id": "x07_dbg",
    "type": "debug",
    "z": "x07_tab",
    "name": "weather JSON",
    "active": true,
    "tosidebar": true,
    "console": false,
    "tostatus": false,
    "complete": "payload",
    "targetType": "msg",
    "statusVal": "",
    "statusType": "auto",
    "x": 700,
    "y": 60,
    "wires": []
  },
  {
    "id": "x07_out",
    "type": "function",
    "z": "x07_tab",
    "name": "read outside",
    "func": "// Open-Meteo answers: {\"current\": {\"temperature_2m\": 24.9, \"relative_humidity_2m\": 91, ...}, ...}\nconst now = msg.payload && msg.payload.current;\nif (!now) {\n    node.status({ fill: \"red\", shape: \"ring\", text: \"no weather data\" });\n    return null;\n}\nflow.set(\"outside\", now.temperature_2m);\nnode.status({ fill: \"green\", shape: \"dot\", text: now.temperature_2m + \" °C outside\" });\nreturn [\n    { payload: now.temperature_2m },\n    { payload: now.relative_humidity_2m + \" %\" },\n    { payload: \"compare\" }\n];",
    "outputs": 3,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "x": 690,
    "y": 140,
    "wires": [
      [
        "x07_g_out"
      ],
      [
        "x07_t_hout"
      ],
      [
        "x07_cmp"
      ]
    ],
    "outputLabels": [
      "temperature",
      "humidity",
      "compare"
    ]
  },
  {
    "id": "x07_g_out",
    "type": "ui-gauge",
    "z": "x07_tab",
    "name": "Outside",
    "group": "x07_grp",
    "order": 2,
    "width": 3,
    "height": 3,
    "gtype": "gauge-half",
    "gstyle": "needle",
    "title": "Outside",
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
    "x": 920,
    "y": 100,
    "wires": []
  },
  {
    "id": "x07_t_hout",
    "type": "ui-text",
    "z": "x07_tab",
    "group": "x07_grp",
    "order": 4,
    "width": 0,
    "height": 0,
    "name": "Humidity outside",
    "label": "Humidity outside",
    "format": "{{msg.payload}}",
    "layout": "row-spread",
    "style": false,
    "font": "",
    "fontSize": 16,
    "color": "#334155",
    "wrapText": false,
    "className": "",
    "x": 950,
    "y": 140,
    "wires": []
  },
  {
    "id": "x07_in",
    "type": "mqtt in",
    "z": "x07_tab",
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
    "y": 240,
    "wires": [
      [
        "x07_inr"
      ]
    ]
  },
  {
    "id": "x07_inr",
    "type": "function",
    "z": "x07_tab",
    "name": "read inside",
    "func": "// The ESP32 sends: {\"temperature\": 28.4, \"humidity\": 61.0}\nconst t = msg.payload.temperature;\nconst h = msg.payload.humidity;\nif (typeof t !== \"number\") return null;\n\nflow.set(\"inside\", t);\nreturn [\n    { payload: t },\n    { payload: h + \" %\" },\n    { payload: \"compare\" }\n];",
    "outputs": 3,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "x": 330,
    "y": 240,
    "wires": [
      [
        "x07_g_in"
      ],
      [
        "x07_t_hin"
      ],
      [
        "x07_cmp"
      ]
    ],
    "outputLabels": [
      "temperature",
      "humidity",
      "compare"
    ]
  },
  {
    "id": "x07_g_in",
    "type": "ui-gauge",
    "z": "x07_tab",
    "name": "Inside",
    "group": "x07_grp",
    "order": 1,
    "width": 3,
    "height": 3,
    "gtype": "gauge-half",
    "gstyle": "needle",
    "title": "Inside",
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
    "x": 560,
    "y": 220,
    "wires": []
  },
  {
    "id": "x07_t_hin",
    "type": "ui-text",
    "z": "x07_tab",
    "group": "x07_grp",
    "order": 3,
    "width": 0,
    "height": 0,
    "name": "Humidity inside",
    "label": "Humidity inside",
    "format": "{{msg.payload}}",
    "layout": "row-spread",
    "style": false,
    "font": "",
    "fontSize": 16,
    "color": "#334155",
    "wrapText": false,
    "className": "",
    "x": 580,
    "y": 260,
    "wires": []
  },
  {
    "id": "x07_cmp",
    "type": "function",
    "z": "x07_tab",
    "name": "compare",
    "func": "const inside = flow.get(\"inside\");\nconst outside = flow.get(\"outside\");\nif (inside === undefined || outside === undefined) {\n    msg.payload = \"Waiting for both readings...\";\n    return msg;\n}\n\nconst diff = Math.round((inside - outside) * 10) / 10;   // one decimal place\nif (diff > 0) msg.payload = \"Inside is \" + diff + \" °C warmer\";\nelse if (diff < 0) msg.payload = \"Inside is \" + (-diff) + \" °C cooler\";\nelse msg.payload = \"Same temperature inside and outside\";\nreturn msg;",
    "outputs": 1,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "x": 720,
    "y": 320,
    "wires": [
      [
        "x07_t_diff"
      ]
    ]
  },
  {
    "id": "x07_t_diff",
    "type": "ui-text",
    "z": "x07_tab",
    "group": "x07_grp",
    "order": 5,
    "width": 0,
    "height": 0,
    "name": "Difference",
    "label": "Difference",
    "format": "{{msg.payload}}",
    "layout": "row-spread",
    "style": false,
    "font": "",
    "fontSize": 16,
    "color": "#334155",
    "wrapText": false,
    "className": "",
    "x": 910,
    "y": 320,
    "wires": []
  },
  {
    "id": "x07_grp",
    "type": "ui-group",
    "name": "Extra 7: Inside vs outside",
    "page": "ws_ui_page",
    "width": "6",
    "height": "1",
    "order": 17,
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
Published {"temperature":28.50,"humidity":61.00}
```

## Try this

- Change the latitude and longitude to your home town and compare.
- Add `&current=...,wind_speed_10m` to the address and show the wind on the dashboard (Open-Meteo's answer gets a `wind_speed_10m` field).
- Make **compare** turn the LED on (publish `ON` to `ws/g01/led/set`) when the room is more than 5 °C warmer than outside: time to open a window.

## If it doesn't work

| What you see | Why |
|---|---|
| **read outside** shows a red *no weather data* status | Node-RED can't reach the internet, or the address is mistyped. Open the **weather JSON** debug output, or paste the address into a browser. |
| Outside works, Inside stays empty | The group in the **sensors** node doesn't match the sketch's `TOPIC_DATA`, or the ESP32 isn't publishing (check its Serial Monitor). |
| *Waiting for both readings...* forever | One side never arrived: see the two rows above. |
| Outside value looks wrong | Wrong latitude/longitude, or a sign mistake (south and west are negative). |
| `failed, state -2` on the Serial Monitor | No internet on the Wi-Fi, or the broker address is mistyped. |
{% endraw %}
