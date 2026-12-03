# Lab 8 code: Send readings to Node-RED

[← All sketches](./) · [Lab 8 steps](../lab-guide.md#lab-8-send-your-readings-to-node-red-40-min) · [Source: `firmware/lab08_http_post`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab08_http_post/lab08_http_post.ino) · [Next: Lab 9 →](lab09.md)

**What it does:** every 5 seconds, reads temperature and humidity from the DHT11 sensor, packs them into a small JSON message and sends it to your Node-RED on Render with an **HTTPS POST** request. The dashboard gauges move.

**New ideas:** reading a sensor with a library, building JSON text, `isnan()`, HTTP POST, HTTP status codes, HTTPS with `setInsecure()`.

## How it's connected

<div class="ns-doc" data-story="lab08"></div>

**Wiring:** DHT11 DATA → GPIO 4, VCC → 3V3, GND → GND ([hardware](../hardware.md)).

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | ESP32 core (built in) | Joins the workshop Wi-Fi, like [Lab 6](lab06.md). |
| `<WiFiClientSecure.h>` | ESP32 core | A network connection that is **encrypted with TLS**. Render only accepts `https://`, so a plain connection would be refused. |
| `<HTTPClient.h>` | ESP32 core | Speaks **HTTP** on top of that connection: writes the request line, the headers and the body, then reads the status code and the reply. |
| `<DHT.h>` | Install: *DHT sensor library* by Adafruit | Handles the DHT11's timing-sensitive one-wire signal and turns it into °C and %. It depends on *Adafruit Unified Sensor*, a small shared library Adafruit uses across its sensor drivers. The Library Manager offers to install it too: say **Install all**. |

Why two network libraries? Think of `WiFiClientSecure` as a sealed tube to the server, and `HTTPClient` as the language spoken through the tube. HTTPClient can talk through a plain `WiFiClient` (for `http://`) or a `WiFiClientSecure` (for `https://`); you choose by which one you hand it.

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |
| WiFiClientSecure | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/NetworkClientSecure](https://github.com/espressif/arduino-esp32/tree/master/libraries/NetworkClientSecure) |
| HTTPClient | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/HTTPClient](https://github.com/espressif/arduino-esp32/tree/master/libraries/HTTPClient) |
| DHT sensor library | Adafruit | Library Manager: search `DHT sensor library` | 1.4.7 | [adafruit/DHT-sensor-library](https://github.com/adafruit/DHT-sensor-library) |
| Adafruit Unified Sensor | Adafruit | Installed with the DHT library: click **Install all** | 1.1.15 | [adafruit/Adafruit_Sensor](https://github.com/adafruit/Adafruit_Sensor) |

<!-- libs:end -->

## The whole sketch

```cpp
// Lab 8: Send sensor readings to Node-RED over HTTP
//
// Every 5 s:  POST https://<your-app>.onrender.com/api/sensors
//             {"temperature":28.4,"humidity":61.0}
//
// Libraries: "DHT sensor library" by Adafruit
// Wiring: DHT11 DATA -> GPIO 4, VCC -> 3V3, GND -> GND

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <DHT.h>

#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
#define NODE_RED_URL  "https://your-app.onrender.com"   // no / at the end

DHT dht(4, DHT11);
WiFiClientSecure client;

void setup() {
  Serial.begin(115200);
  dht.begin();
  client.setInsecure();   // HTTPS, but we don't check the server's certificate

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");
}

void loop() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();

  if (isnan(t) || isnan(h)) {
    Serial.println("DHT11 read failed, check the wiring");
    delay(2000);
    return;
  }

  String json = "{\"temperature\":" + String(t) + ",\"humidity\":" + String(h) + "}";

  HTTPClient http;
  http.begin(client, String(NODE_RED_URL) + "/api/sensors");
  http.addHeader("Content-Type", "application/json");
  int code = http.POST(json);

  Serial.print(json);
  Serial.print("  ->  HTTP ");
  Serial.println(code);     // 200 = OK
  http.end();

  delay(5000);
}
```

## Line by line

### Comments and libraries

```cpp
// Lab 8: Send sensor readings to Node-RED over HTTP
// ...
// Wiring: DHT11 DATA -> GPIO 4, VCC -> 3V3, GND -> GND
```

The header comment tells you what the sketch sends, where, and how to wire the sensor. The compiler ignores it.

```cpp
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <DHT.h>
```

Brings in the four libraries from the table above.

### Settings

```cpp
#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
```

The workshop Wi-Fi name and password. Change these.

```cpp
#define NODE_RED_URL  "https://your-app.onrender.com"   // no / at the end
```

Your Node-RED address on Render. Copy it from the Render dashboard. No `/` at the end, because the code adds `/api/sensors` and you would get `//api/sensors`.

### Global objects

```cpp
DHT dht(4, DHT11);
```

Creates a sensor object called `dht`. The two values are the **data pin** (GPIO 4) and the **sensor type** (`DHT11`; the same library also supports `DHT22` and others, which send their data in a different format).

```cpp
WiFiClientSecure client;
```

Creates the encrypted connection object. It is created once here, at the top, and reused for every request.

### `setup()`

```cpp
void setup() {
  Serial.begin(115200);
```

Starts the Serial Monitor link at 115200 baud, as in [Lab 1](lab01.md).

```cpp
  dht.begin();
```

Prepares the sensor's data pin. Call it once before reading.

```cpp
  client.setInsecure();   // HTTPS, but we don't check the server's certificate
```

HTTPS does two jobs: **encryption** (nobody on the Wi-Fi can read the data) and **identity** (you are really talking to Render, not an impostor). The identity check needs the server's root certificate stored on the ESP32. `setInsecure()` says "encrypt, but skip the identity check". It keeps the lab simple and still hides the data from snoopers, but a clever attacker could pretend to be your server. [Lab 13](lab13.md) does it properly with `setCACert()`. Without either line, the TLS connection fails and you get code `-1`.

```cpp
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");
}
```

Joins the Wi-Fi and waits, printing a dot every half second until connected. This is the same loop as [Lab 6](lab06.md), which explains each line. (`WiFi.begin()` switches the radio to station mode by itself, so `WiFi.mode()` is not needed here.)

### `loop()`: read the sensor

```cpp
void loop() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();
```

Reads temperature in **°C** and relative humidity in **%** into two decimal-number (`float`) variables. The library remembers the last reading for 2 seconds, because the DHT11 can't be read faster than about once a second.

```cpp
  if (isnan(t) || isnan(h)) {
```

If the sensor doesn't answer (loose wire, wrong pin), the library returns a special value called **NaN**, "not a number". `isnan()` checks for it. `||` means "or": if *either* reading failed...

```cpp
    Serial.println("DHT11 read failed, check the wiring");
    delay(2000);
    return;
  }
```

...print a warning, wait 2 s and `return`: leave `loop()` now, so we never send garbage to Node-RED. `loop()` then starts again and tries another reading.

### Build the JSON message

```cpp
  String json = "{\"temperature\":" + String(t) + ",\"humidity\":" + String(h) + "}";
```

Node-RED expects **JSON**, a text format for data that looks like this:

```json
{"temperature":28.40,"humidity":61.00}
```

JSON needs double quotes around the names, but in C++ a double quote ends the text. So inside the C++ text we write `\"`: the backslash **escapes** the quote, meaning "a real quote character, not the end of the text". `String(t)` turns the number into text (2 decimal places by default), and `+` glues the pieces together.

### Send it with HTTP POST

```cpp
  HTTPClient http;
```

Creates a fresh HTTP request object for this round. It lives only inside this `loop()` run.

```cpp
  http.begin(client, String(NODE_RED_URL) + "/api/sensors");
```

Tells the request where to go (`https://your-app.onrender.com/api/sensors`) and to use our encrypted `client`. `/api/sensors` is the **path**: in Node-RED, an *http in* node listens on exactly that path.

```cpp
  http.addHeader("Content-Type", "application/json");
```

Headers are labels on the request. `Content-Type: application/json` tells Node-RED "the body is JSON", so it turns it into an object automatically and the flow can read `msg.payload.temperature`. Without it, Node-RED would see plain text.

```cpp
  int code = http.POST(json);
```

Connects, sends a **POST** request (POST = "here is some data for you") with our JSON as the body, waits for the answer and returns the **status code**:

| Code | Meaning |
|---|---|
| `200` | OK, Node-RED got it. |
| `404` | Not found: the path is wrong, or the flow isn't deployed. |
| `502`, `503` | Render's gateway couldn't reach your app, usually because it is still waking up (free apps sleep after 15 minutes idle). Wait a minute. |
| negative, e.g. `-1` | The ESP32 never got an HTTP answer: wrong address, no internet, or the TLS connection failed. `-11` is a timeout. |

```cpp
  Serial.print(json);
  Serial.print("  ->  HTTP ");
  Serial.println(code);     // 200 = OK
```

Prints what was sent and the code on one line.

```cpp
  http.end();
```

Closes the connection and frees its memory. Forgetting this leaks memory and the board eventually crashes.

```cpp
  delay(5000);
}
```

Waits 5 seconds before the next reading.

## The Node-RED side

![Node-RED flow for Lab 8](img/nodered-lab08.png)

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `debug`, `comment`, `function`, `trigger`, `http in`, `http response` | Nothing to install | 4.1 |
| @flowfuse/node-red-dashboard | `ui-chart`, `ui-gauge`, `ui-switch`, `ui-text` | ☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard` | 1.38.0 |

<!-- palette:end -->

These nodes are on the **IoT Workshop** tab of the starter flow. Faded nodes belong to other labs.

### The message's journey

1. The ESP32 sends `POST /api/sensors` with the body `{"temperature":28.40,"humidity":61.00}`.
2. **POST /api/sensors** (http in) receives it. Because the request says `Content-Type: application/json`, Node-RED turns the body into an object in `msg.payload`.
3. **check + remember** (function) checks it's JSON, saves it as `flow.last`, and sends three things out of three outputs:
   - the reading, to **split readings**, the **HTTP body** debug and the **online until 30 s of silence** trigger;
   - the LED state the board reports (only if the body contains `led`; Lab 8's sketch doesn't send it), to the **LED** switch;
   - the answer for the ESP32, to **reply**.
4. **split readings** splits the reading into one message per value; the **Temperature** and **Humidity** gauges and the **history** chart update.
5. **online until 30 s of silence** shows "online (HTTP)" in the **Device** text, and changes it to "offline" if no POST arrives for 30 s.
6. **reply** (http response) sends `200` and `{"ok":true,"led":"OFF"}` back to the ESP32, which prints `HTTP 200`.

### The nodes

| Node | Type (palette) | What it does | Key settings |
|---|---|---|---|
| POST /api/sensors | http in | Waits for HTTP requests from the ESP32 | Method `POST`, URL `/api/sensors` |
| check + remember | function | Checks the JSON, remembers it, prepares the reply | 3 outputs: readings, LED the board reports, HTTP reply |
| HTTP body | debug | Shows each reading in the Debug sidebar (🐞) | Output `msg.payload` |
| online until 30 s of silence | trigger | Sends "online (HTTP)", then "offline: no POST for 30 s" after 30 s of silence | Duration 30 s, *extend delay if new message arrives* on |
| split readings | function | One message per reading | 4 outputs: temperature, humidity, light, rssi |
| Temperature, Humidity, Light | ui-gauge | Dashboard gauges | 0 to 50 °C; 0 to 100 %; 0 to 100 % |
| history | ui-chart | Line chart of temperature and humidity | Line chart, series by `msg.topic` |
| Wi-Fi RSSI (dBm), Device | ui-text | Text rows on the dashboard | |
| LED | ui-switch | The dashboard switch (shows what the board reports) | ON = `ON`, OFF = `OFF` |
| reply | http response | Sends the answer back to the waiting ESP32 | Status code from `msg.statusCode` |

An **http in** node must always be followed, somewhere, by an **http response** node. Otherwise the ESP32 waits for an answer that never comes and times out.

### Function: `check + remember`

```javascript
let d = msg.payload;
if (typeof d === "string") { try { d = JSON.parse(d); } catch (e) { d = null; } }
if (!d || typeof d !== "object") {
    msg.statusCode = 400;
    msg.payload = { ok: false, error: "send JSON with Content-Type: application/json" };
    return [null, null, msg];
}
flow.set("last", { ...d, at: new Date().toISOString() });
// reply on the same request: tell the ESP32 what the dashboard wants
msg.statusCode = 200;
const readings = { payload: d };
const reported = (d.led === undefined) ? null : { payload: d.led ? "ON" : "OFF" };
msg.payload = { ok: true, led: flow.get("led_cmd") || "OFF" };
return [readings, reported, msg];
```

- `let d = msg.payload;` the body the ESP32 sent. With `Content-Type: application/json` the http in node has already turned it into an object.
- `if (typeof d === "string") { try { d = JSON.parse(d); } catch (e) { d = null; } }` if the header was missing, the body arrives as plain text: try to read it as JSON anyway, or give up (`null`).
- `if (!d || typeof d !== "object") { ... }` not JSON: set `msg.statusCode = 400` ("bad request"), put an error message in the reply, and `return [null, null, msg];` send nothing on outputs 1 and 2, only the error reply on output 3.
- `flow.set("last", { ...d, at: new Date().toISOString() });` saves the reading in **flow context** (memory shared by every node on this tab), plus the time it arrived. `GET /api/sensors` (last reading) and the AI tab read it back. `...d` copies all the fields of `d`.
- `msg.statusCode = 200;` the reply will be "200 OK".
- `const readings = { payload: d };` a new, separate message for the dashboard.
- `const reported = (d.led === undefined) ? null : { payload: d.led ? "ON" : "OFF" };` if the board included an `led` field, turn it into "ON"/"OFF" for the switch; otherwise `null` (send nothing).
- `msg.payload = { ok: true, led: flow.get("led_cmd") || "OFF" };` the answer to the ESP32: OK, and what the dashboard switch wants the LED to be (saved by Lab 9's *remember wanted LED*). `|| "OFF"` is the default before anyone touches the switch.
- `return [readings, reported, msg];` three outputs, three messages. We reuse `msg` for the reply because it carries the hidden `msg.res` object that the **reply** node needs to answer the right request.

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

Saved next to the sketch: [`firmware/lab08_http_post/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab08_http_post/nodered-flow.json). It opens on its own tab, **Lab 8: HTTP POST**, with the dashboard settings it needs. Import it (☰ → **Import** → select the file or paste it → **Import** → **Deploy**) **instead of** the starter flow, not as well: both use the same URLs and topics. Needs `@flowfuse/node-red-dashboard`.

{% raw %}
```json
[
  {
    "id": "lab08_tab",
    "type": "tab",
    "label": "Lab 8: HTTP POST",
    "disabled": false,
    "info": "The ESP32 POSTs its readings to /api/sensors; the dashboard shows them.",
    "env": []
  },
  {
    "id": "lab08_ws_fn_split",
    "type": "function",
    "z": "lab08_tab",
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
    "y": 340,
    "wires": [
      [
        "lab08_ws_g_temp",
        "lab08_ws_chart"
      ],
      [
        "lab08_ws_g_hum",
        "lab08_ws_chart"
      ],
      [
        "lab08_ws_g_light"
      ],
      [
        "lab08_ws_t_rssi"
      ]
    ]
  },
  {
    "id": "lab08_ws_g_temp",
    "type": "ui-gauge",
    "z": "lab08_tab",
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
    "y": 280,
    "wires": []
  },
  {
    "id": "lab08_ws_g_hum",
    "type": "ui-gauge",
    "z": "lab08_tab",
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
    "y": 320,
    "wires": []
  },
  {
    "id": "lab08_ws_g_light",
    "type": "ui-gauge",
    "z": "lab08_tab",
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
    "y": 360,
    "wires": []
  },
  {
    "id": "lab08_ws_chart",
    "type": "ui-chart",
    "z": "lab08_tab",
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
    "y": 400,
    "wires": [
      []
    ]
  },
  {
    "id": "lab08_ws_t_status",
    "type": "ui-text",
    "z": "lab08_tab",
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
    "y": 520,
    "wires": []
  },
  {
    "id": "lab08_ws_t_rssi",
    "type": "ui-text",
    "z": "lab08_tab",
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
    "y": 440,
    "wires": []
  },
  {
    "id": "lab08_ws_sw_led",
    "type": "ui-switch",
    "z": "lab08_tab",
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
    "y": 580,
    "wires": [
      []
    ]
  },
  {
    "id": "lab08_ws_hc1",
    "type": "comment",
    "z": "lab08_tab",
    "name": "Stage 1) HTTP: ESP32 POSTs JSON to /api/sensors",
    "info": "The ESP32 sends the same JSON it would publish on MQTT:\n\n    POST /api/sensors  {\"temperature\":27.5,\"humidity\":61,\"light\":40,\"led\":false,...}\n\nThe reply carries the LED the dashboard wants: {\"ok\":true,\"led\":\"ON\"}.\n\nNote: these endpoints have no login. Anyone who knows the URL can post fake readings. MQTT with a username and password (stage 3) fixes that.",
    "x": 230,
    "y": 40,
    "wires": []
  },
  {
    "id": "lab08_ws_h_post",
    "type": "http in",
    "z": "lab08_tab",
    "name": "POST /api/sensors",
    "url": "/api/sensors",
    "method": "post",
    "upload": false,
    "skipBodyParsing": false,
    "swaggerDoc": "",
    "x": 140,
    "y": 100,
    "wires": [
      [
        "lab08_ws_h_body"
      ]
    ]
  },
  {
    "id": "lab08_ws_h_body",
    "type": "function",
    "z": "lab08_tab",
    "name": "check + remember",
    "func": "let d = msg.payload;\nif (typeof d === \"string\") { try { d = JSON.parse(d); } catch (e) { d = null; } }\nif (!d || typeof d !== \"object\") {\n    msg.statusCode = 400;\n    msg.payload = { ok: false, error: \"send JSON with Content-Type: application/json\" };\n    return [null, null, msg];\n}\nflow.set(\"last\", { ...d, at: new Date().toISOString() });\n// reply on the same request: tell the ESP32 what the dashboard wants\nmsg.statusCode = 200;\nconst readings = { payload: d };\nconst reported = (d.led === undefined) ? null : { payload: d.led ? \"ON\" : \"OFF\" };\nmsg.payload = { ok: true, led: flow.get(\"led_cmd\") || \"OFF\" };\nreturn [readings, reported, msg];",
    "outputs": 3,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [
      "readings",
      "LED the board reports",
      "HTTP reply"
    ],
    "x": 360,
    "y": 100,
    "wires": [
      [
        "lab08_ws_fn_split",
        "lab08_ws_h_dbg",
        "lab08_ws_h_alive"
      ],
      [
        "lab08_ws_sw_led"
      ],
      [
        "lab08_ws_h_resp"
      ]
    ]
  },
  {
    "id": "lab08_ws_h_dbg",
    "type": "debug",
    "z": "lab08_tab",
    "name": "HTTP body",
    "active": true,
    "tosidebar": true,
    "console": false,
    "tostatus": false,
    "complete": "payload",
    "targetType": "msg",
    "statusVal": "",
    "statusType": "auto",
    "x": 610,
    "y": 60,
    "wires": []
  },
  {
    "id": "lab08_ws_h_alive",
    "type": "trigger",
    "z": "lab08_tab",
    "name": "online until 30 s of silence",
    "op1": "online (HTTP)",
    "op2": "offline: no POST for 30 s",
    "op1type": "str",
    "op2type": "str",
    "duration": "30",
    "extend": true,
    "overrideDelay": false,
    "units": "s",
    "reset": "",
    "bytopic": "all",
    "topic": "topic",
    "outputs": 1,
    "x": 650,
    "y": 140,
    "wires": [
      [
        "lab08_ws_t_status"
      ]
    ]
  },
  {
    "id": "lab08_ws_h_resp",
    "type": "http response",
    "z": "lab08_tab",
    "name": "reply",
    "statusCode": "",
    "headers": {},
    "x": 870,
    "y": 200,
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
  }
]
```
{% endraw %}

## On the Serial Monitor (115200 baud)

```
........ Wi-Fi connected
{"temperature":28.40,"humidity":61.00}  ->  HTTP 200
{"temperature":28.40,"humidity":60.00}  ->  HTTP 200
```

The first one can take up to a minute (or show a negative code or 502) while Render wakes up.

## Try this

- Breathe on the sensor: humidity jumps within 10 seconds.
- Add a third value: `",\"uptime\":" + String(millis() / 1000)` before the `"}"`. Look at it in Node-RED's debug panel.
- Change the path to `/api/wrong` and watch the code become `404`.

## If it doesn't work

| What you see | Why |
|---|---|
| Dots forever | Wrong Wi-Fi name/password, or a 5 GHz-only network (the ESP32 only does 2.4 GHz). |
| `DHT11 read failed` | DATA not on GPIO 4, loose jumper, or VCC/GND swapped. |
| `HTTP -1` | Typo in `NODE_RED_URL`, `http://` instead of `https://`, or no internet on that Wi-Fi. |
| `HTTP 404` | Starter flow not imported or not deployed in Node-RED. |
| `HTTP 502` / `503` | Render is waking up. Wait a minute. |
