# Lab 10 code: One open line to Node-RED

[← All sketches](./) · [Lab 10 steps](../lab-guide.md#lab-10-one-open-line-to-node-red-25-min) · [Source: `firmware/lab10_nodered_websocket`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab10_nodered_websocket/lab10_nodered_websocket.ino) · [Next: Lab 11 →](lab11.md)

**What it does:** opens **one secure WebSocket** to Node-RED (`wss://your-app.onrender.com/ws/esp32`) and keeps it open. Sensor readings go **up** every 5 seconds; LED commands come **down** the moment you flip the dashboard switch. No more polling.

**New ideas:** WebSocket *client* (Lab 4 was a server), `wss://` = WebSocket inside TLS, event callbacks, the `millis()` timer that doesn't block.

## How it's connected

<div class="ns-doc" data-story="lab10"></div>

**Wiring:** DHT11 on GPIO 4, as in [Lab 8](lab08.md).

## Why this fixes Lab 9

The ESP32 still makes the connection (outward, so the router's NAT allows it, see [Lab 9](lab09.md#why-polling)). But instead of closing it after each question, it keeps it open. Since the line is already open, Node-RED can now **push** a message down it whenever it wants. Push is instant and only sends when something happens.

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | ESP32 core (built in) | Joins the workshop Wi-Fi. |
| `<WebSocketsClient.h>` | Install: *WebSockets* by Markus Sattler (same library as Lab 4) | The WebSocket **client**: connects out to a server, does the HTTP "Upgrade" handshake, keeps the line alive, reconnects if it drops, and calls your function when a message arrives. With `beginSSL` it also handles the TLS encryption itself, so no separate `WiFiClientSecure` is needed. |
| `<DHT.h>` | Install: *DHT sensor library* by Adafruit | Reads the DHT11, as in Lab 8. |

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |
| WebSockets | Markus Sattler | Library Manager: search `WebSockets`, pick the one *by Markus Sattler* | 2.7.2 | [Links2004/arduinoWebSockets](https://github.com/Links2004/arduinoWebSockets) |
| DHT sensor library | Adafruit | Library Manager: search `DHT sensor library` | 1.4.7 | [adafruit/DHT-sensor-library](https://github.com/adafruit/DHT-sensor-library) |
| Adafruit Unified Sensor | Adafruit | Installed with the DHT library: click **Install all** | 1.1.15 | [adafruit/Adafruit_Sensor](https://github.com/adafruit/Adafruit_Sensor) |

<!-- libs:end -->

## The whole sketch

```cpp
// Lab 10: One WebSocket to Node-RED: sensors go up, LED commands come down
//
// The ESP32 opens   wss://<your-app>.onrender.com/ws/esp32   and keeps it open.
// No more polling: the dashboard switch reaches the LED instantly.
//
// Libraries: "WebSockets" by Markus Sattler, "DHT sensor library" by Adafruit

#include <WiFi.h>
#include <WebSocketsClient.h>
#include <DHT.h>

#define WIFI_SSID      "IoT-Workshop"
#define WIFI_PASS      "change-me"
#define NODE_RED_HOST  "your-app.onrender.com"   // host name only: no https://, no /
#define LED_PIN        2

DHT dht(4, DHT11);
WebSocketsClient webSocket;
unsigned long lastSend = 0;

// Called when Node-RED sends something
void onWebSocket(WStype_t type, uint8_t* payload, size_t length) {
  if (type == WStype_CONNECTED) Serial.println("WebSocket connected");
  if (type == WStype_DISCONNECTED) Serial.println("WebSocket disconnected");

  if (type == WStype_TEXT) {
    Serial.printf("Node-RED says: %s\n", payload);
    if (strcmp((char*)payload, "ON") == 0) digitalWrite(LED_PIN, HIGH);
    if (strcmp((char*)payload, "OFF") == 0) digitalWrite(LED_PIN, LOW);
    webSocket.sendTXT(payload, length);   // report back, so the dashboard switch moves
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

  webSocket.beginSSL(NODE_RED_HOST, 443, "/ws/esp32");
  webSocket.onEvent(onWebSocket);
  webSocket.setReconnectInterval(5000);
}

void loop() {
  webSocket.loop();   // keep the connection alive and receive messages

  if (millis() - lastSend > 5000) {
    lastSend = millis();
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    if (!isnan(t) && !isnan(h)) {
      String json = "{\"temperature\":" + String(t) + ",\"humidity\":" + String(h) + "}";
      webSocket.sendTXT(json);
      Serial.println("Sent " + json);
    }
  }
}
```

## Line by line

### Libraries and settings

```cpp
#include <WiFi.h>
#include <WebSocketsClient.h>
#include <DHT.h>
```

Wi-Fi, the WebSocket client, and the sensor.

```cpp
#define WIFI_SSID      "IoT-Workshop"
#define WIFI_PASS      "change-me"
```

Workshop Wi-Fi details.

```cpp
#define NODE_RED_HOST  "your-app.onrender.com"   // host name only: no https://, no /
```

Unlike Lab 8, this is only the **host name**. The library asks for the host, port and path separately (see `beginSSL` below), so `https://` or a trailing `/` here would break it.

```cpp
#define LED_PIN        2
```

The on-board LED.

### Global objects

```cpp
DHT dht(4, DHT11);
```

The DHT11 on GPIO 4, as in Lab 8.

```cpp
WebSocketsClient webSocket;
```

The WebSocket client object. Created once; it holds the open connection for the whole run.

```cpp
unsigned long lastSend = 0;
```

Remembers **when** we last sent a reading, in milliseconds. `unsigned long` is a big whole number that can't be negative, the same type `millis()` returns. Using any other type here causes bugs after a while.

### The event callback

```cpp
// Called when Node-RED sends something
void onWebSocket(WStype_t type, uint8_t* payload, size_t length) {
```

A **callback**: we never call it ourselves. We hand it to the library in `setup()`, and the library calls it whenever something happens on the connection. It receives:

- `type`: what happened (`WStype_CONNECTED`, `WStype_DISCONNECTED`, `WStype_TEXT`, `WStype_BIN`, ...)
- `payload`: the bytes of the message (`uint8_t*` = pointer to bytes)
- `length`: how many bytes

Compared with Lab 4's server callback, there is no `client` number: a client only has one connection, to the server.

```cpp
  if (type == WStype_CONNECTED) Serial.println("WebSocket connected");
  if (type == WStype_DISCONNECTED) Serial.println("WebSocket disconnected");
```

Report when the line opens or drops. Very useful for debugging.

```cpp
  if (type == WStype_TEXT) {
    Serial.printf("Node-RED says: %s\n", payload);
```

A text message arrived. `printf` with `%s` prints it as text; `\n` is a new line.

```cpp
    if (strcmp((char*)payload, "ON") == 0) digitalWrite(LED_PIN, HIGH);
    if (strcmp((char*)payload, "OFF") == 0) digitalWrite(LED_PIN, LOW);
```

`payload` is plain C bytes, not an Arduino `String`, so `==` would compare memory addresses, not the text. `strcmp` (string compare) compares the text and returns **0 when equal**. `(char*)` tells the compiler to treat the bytes as characters. Same as [Lab 4](lab04.md).

```cpp
    webSocket.sendTXT(payload, length);   // report back, so the dashboard switch moves
  }
}
```

Sends the same word back to Node-RED: "I did it, the LED is now ON". The dashboard uses this to show the LED's **real** state. If the ESP32 is offline, nothing comes back and the switch doesn't lie.

### `setup()`

```cpp
void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  dht.begin();
```

Serial Monitor, LED pin as output, sensor ready.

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
  webSocket.beginSSL(NODE_RED_HOST, 443, "/ws/esp32");
```

Tells the client where to connect:

- `beginSSL` instead of `begin`: wrap the WebSocket in TLS. That's what makes it `wss://` (secure) instead of `ws://`. Render only accepts secure connections.
- `443`: the standard port for HTTPS and `wss://`. (Lab 4's plain server used port 81.)
- `"/ws/esp32"`: the **path**. In Node-RED, a *websocket in* node listens on exactly this path. The browser dashboard uses a different path, so the two don't mix.

Like `setInsecure()` in Lab 8, this call doesn't check Render's certificate: encrypted, but no identity check.

`beginSSL` doesn't connect yet. The connection happens inside `webSocket.loop()`.

```cpp
  webSocket.onEvent(onWebSocket);
```

Registers our callback function.

```cpp
  webSocket.setReconnectInterval(5000);
}
```

If the connection fails or drops (Render restarts, Wi-Fi hiccup), try again every 5 seconds automatically.

### `loop()`

```cpp
void loop() {
  webSocket.loop();   // keep the connection alive and receive messages
```

Gives the library a turn: connect or reconnect, read incoming data, answer pings, call `onWebSocket`. It must run **very often**. If `loop()` is stuck in a long `delay()`, messages pile up and the LED reacts late.

### The non-blocking timer

```cpp
  if (millis() - lastSend > 5000) {
    lastSend = millis();
```

This is why we can't just write `delay(5000)` like Lab 8. A delay would freeze `webSocket.loop()` for 5 s and the LED would react late again.

Instead, `loop()` runs thousands of times a second and each time asks: "has it been more than 5000 ms since the last send?" `millis()` is the time since power-on. When the answer is yes, we note the new time and send. The rest of the time we skip straight back to `webSocket.loop()`. Writing it as `millis() - lastSend` (not `millis() > lastSend + 5000`) keeps it working even when `millis()` wraps round to 0 after about 49 days.

```cpp
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    if (!isnan(t) && !isnan(h)) {
```

Read the sensor. `!isnan(...)` = "is a real number". `&&` = "and". Only send if both readings are good (see [Lab 8](lab08.md) for NaN).

```cpp
      String json = "{\"temperature\":" + String(t) + ",\"humidity\":" + String(h) + "}";
```

The same JSON text as Lab 8, with `\"` for the quotes inside.

```cpp
      webSocket.sendTXT(json);
      Serial.println("Sent " + json);
    }
  }
}
```

Send the JSON as a text message on the open line (no new connection, no headers: much lighter than an HTTP POST), and print it.

## The Node-RED side

![Node-RED flow for Lab 10](img/nodered-lab10.png)

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `debug`, `comment`, `function`, `websocket in`, `websocket out` | Nothing to install | 4.1 |
| @flowfuse/node-red-dashboard | `ui-chart`, `ui-gauge`, `ui-switch`, `ui-text` | ☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard` | 1.38.0 |

<!-- palette:end -->

These nodes are on the **IoT Workshop** tab of the starter flow. Faded nodes belong to other labs.

### The message's journey

**Up (readings):**

1. The ESP32 opens `wss://<your-app>.onrender.com/ws/esp32` and keeps it open. Every 5 s it sends `{"temperature":28.40,"humidity":61.00}`.
2. **/ws/esp32** (websocket in) receives each message as text in `msg.payload`. A copy goes to the **WebSocket in** debug.
3. **readings or LED echo** (function) decides what it is: JSON readings go out of output 1 to **split readings** (gauges and chart); `ON`/`OFF` go out of output 2 to the **LED** switch.

**Down (LED commands):**

4. You flip the **LED** switch. It sends `ON` or `OFF` to **to ESP32** (websocket out).
5. **to ESP32** sends it down the same open connection, instantly. The ESP32 switches its LED and sends the same word back.
6. That echo comes in through steps 2 and 3, and the switch shows the board's real state.

### The nodes

| Node | Type (palette) | What it does | Key settings |
|---|---|---|---|
| /ws/esp32 | websocket in | Receives messages from the ESP32 | *Listen on* path `/ws/esp32`, send/receive *payload* |
| WebSocket in | debug | Shows each message in the Debug sidebar | Output `msg.payload` |
| readings or LED echo | function | Readings or LED state? | 2 outputs: readings, LED the board reports |
| split readings | function | One message per reading | 4 outputs: temperature, humidity, light, rssi |
| Temperature, Humidity, Light, history, Wi-Fi RSSI (dBm) | ui-gauge, ui-chart, ui-text | The dashboard | Same as Lab 8 |
| LED | ui-switch | The dashboard switch | ON = `ON`, OFF = `OFF` |
| to ESP32 | websocket out | Sends to every ESP32 connected to `/ws/esp32` | Same listener: path `/ws/esp32` |

Both WebSocket nodes share one **websocket-listener** config node with the path `/ws/esp32`. That's what makes them two ends of the same connection: whatever the board sends arrives at *websocket in*, and whatever reaches *websocket out* goes to the board. On Render the path is served over `wss://` automatically.

### Function: `readings or LED echo`

```javascript
const text = String(msg.payload);
if (text === "ON" || text === "OFF") return [null, { payload: text }];
let d;
try { d = JSON.parse(text); } catch (e) { return null; }
flow.set("last", { ...d, at: new Date().toISOString() });
return [{ payload: d }, null];
```

- `const text = String(msg.payload);` the message as text.
- `if (text === "ON" || text === "OFF") return [null, { payload: text }];` the board is reporting its LED (the echo from its `sendTXT`): nothing on output 1, the word on output 2 to the switch.
- `let d; try { d = JSON.parse(text); } catch (e) { return null; }` otherwise it should be JSON readings. If it isn't, `return null` drops the message (nothing on any output).
- `flow.set("last", { ...d, at: new Date().toISOString() });` remember the latest reading with its time, exactly like Lab 8's *check + remember*, so the AI tab and `GET /api/sensors` see it too.
- `return [{ payload: d }, null];` the reading object out of output 1 to *split readings*, nothing on output 2.

### Function: `split readings`

Shared by Labs 8, 10 and 11: whatever brought the reading in (HTTP, WebSocket or MQTT), it ends up here.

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

- `const d = msg.payload;` the reading object, e.g. `{temperature: 28.4, humidity: 61}`.
- `const out = (v, topic) => ...` a tiny helper: if the value is missing (`null` or `undefined`) it returns `null`, otherwise a new message `{ payload: v, topic }`. The `topic` names the line on the chart.
- `return [ ... ];` this node has **4 outputs** (set on its *Setup* tab). Returning an array sends element 0 out of output 1, element 1 out of output 2, and so on. A `null` element means "send nothing on that output", so a missing light reading simply doesn't move the Light gauge.
- Output 1 (temperature) goes to the *Temperature* gauge and the *history* chart, output 2 (humidity) to the *Humidity* gauge and the chart, output 3 to *Light*, output 4 to the *Wi-Fi RSSI* text. Lab 8's sketch sends only temperature and humidity, so Light and RSSI stay empty.

### Node-RED flow for just this lab

Saved next to the sketch: [`firmware/lab10_nodered_websocket/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab10_nodered_websocket/nodered-flow.json). It opens on its own tab, **Lab 10: WebSocket**, with the dashboard settings it needs. Import it (☰ → **Import** → select the file or paste it → **Import** → **Deploy**) **instead of** the starter flow, not as well: both use the same URLs and topics. Needs `@flowfuse/node-red-dashboard`.

{% raw %}
```json
[
  {
    "id": "lab10_tab",
    "type": "tab",
    "label": "Lab 10: WebSocket",
    "disabled": false,
    "info": "One open WebSocket at /ws/esp32: readings come up, LED commands go down.",
    "env": []
  },
  {
    "id": "lab10_ws_fn_split",
    "type": "function",
    "z": "lab10_tab",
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
    "y": 240,
    "wires": [
      [
        "lab10_ws_g_temp",
        "lab10_ws_chart"
      ],
      [
        "lab10_ws_g_hum",
        "lab10_ws_chart"
      ],
      [
        "lab10_ws_g_light"
      ],
      [
        "lab10_ws_t_rssi"
      ]
    ]
  },
  {
    "id": "lab10_ws_g_temp",
    "type": "ui-gauge",
    "z": "lab10_tab",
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
    "y": 180,
    "wires": []
  },
  {
    "id": "lab10_ws_g_hum",
    "type": "ui-gauge",
    "z": "lab10_tab",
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
    "y": 220,
    "wires": []
  },
  {
    "id": "lab10_ws_g_light",
    "type": "ui-gauge",
    "z": "lab10_tab",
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
    "y": 260,
    "wires": []
  },
  {
    "id": "lab10_ws_chart",
    "type": "ui-chart",
    "z": "lab10_tab",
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
    "y": 300,
    "wires": [
      []
    ]
  },
  {
    "id": "lab10_ws_t_rssi",
    "type": "ui-text",
    "z": "lab10_tab",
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
    "y": 340,
    "wires": []
  },
  {
    "id": "lab10_ws_sw_led",
    "type": "ui-switch",
    "z": "lab10_tab",
    "name": "LED",
    "label": "LED",
    "group": "ws_grp_ctrl",
    "order": 2,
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
    "x": 350,
    "y": 420,
    "wires": [
      [
        "lab10_ws_w_out"
      ]
    ]
  },
  {
    "id": "lab10_ws_wc1",
    "type": "comment",
    "z": "lab10_tab",
    "name": "Lab 10) WebSocket: wss://<app>/ws/esp32",
    "info": "The ESP32 (lab10_nodered_websocket) keeps one WebSocket open. It sends sensor JSON every 5 s and gets ON/OFF the moment you flip the switch. It echoes ON/OFF back, which moves the (decoupled) switch.",
    "x": 220,
    "y": 40,
    "wires": []
  },
  {
    "id": "lab10_ws_w_in",
    "type": "websocket in",
    "z": "lab10_tab",
    "name": "/ws/esp32",
    "server": "ws_wsl",
    "client": "",
    "x": 130,
    "y": 100,
    "wires": [
      [
        "lab10_ws_w_parse",
        "lab10_ws_w_dbg"
      ]
    ]
  },
  {
    "id": "lab10_ws_w_parse",
    "type": "function",
    "z": "lab10_tab",
    "name": "readings or LED echo",
    "func": "const text = String(msg.payload);\nif (text === \"ON\" || text === \"OFF\") return [null, { payload: text }];\nlet d;\ntry { d = JSON.parse(text); } catch (e) { return null; }\nflow.set(\"last\", { ...d, at: new Date().toISOString() });\nreturn [{ payload: d }, null];",
    "outputs": 2,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [
      "readings",
      "LED the board reports"
    ],
    "x": 360,
    "y": 100,
    "wires": [
      [
        "lab10_ws_fn_split"
      ],
      [
        "lab10_ws_sw_led"
      ]
    ]
  },
  {
    "id": "lab10_ws_w_dbg",
    "type": "debug",
    "z": "lab10_tab",
    "name": "WebSocket in",
    "active": true,
    "tosidebar": true,
    "console": false,
    "tostatus": false,
    "complete": "payload",
    "targetType": "msg",
    "statusVal": "",
    "statusType": "auto",
    "x": 350,
    "y": 60,
    "wires": []
  },
  {
    "id": "lab10_ws_w_out",
    "type": "websocket out",
    "z": "lab10_tab",
    "name": "to ESP32",
    "server": "ws_wsl",
    "client": "",
    "x": 760,
    "y": 420,
    "wires": []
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
  },
  {
    "id": "ws_wsl",
    "type": "websocket-listener",
    "path": "/ws/esp32",
    "wholemsg": "false"
  }
]
```
{% endraw %}

## On the Serial Monitor (115200 baud)

```
....... Wi-Fi connected
WebSocket connected
Sent {"temperature":28.40,"humidity":61.00}
Node-RED says: ON
Sent {"temperature":28.40,"humidity":61.00}
```

## Try this

- Flip the dashboard switch and time it. Compare with Lab 9.
- Change `5000` in the `millis()` check to `1000`: readings every second, and the LED still reacts instantly.
- Add a `delay(3000)` at the end of `loop()` and see the LED become slow again. Then remove it.

## If it doesn't work

| What you see | Why |
|---|---|
| Never `WebSocket connected` | `NODE_RED_HOST` has `https://` or a `/` in it, or Render is still waking up (wait a minute). |
| Connects, then `disconnected` every few seconds | The Node-RED flow isn't deployed, or the path isn't `/ws/esp32`. |
| `Sent ...` but the dashboard is empty | Wrong Render app: check the host name matches your dashboard's address. |
| Switch flips back by itself | The ESP32 isn't connected, so no confirmation comes back. |
