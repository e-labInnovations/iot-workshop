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

<div class="flow-draw"></div>

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `debug`, `comment`, `change`, `http in`, `http response` | Nothing to install | 4.1 |
| @flowfuse/node-red-dashboard | `ui-gauge` | ☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard` | 1.38.0 |

<!-- palette:end -->

These nodes are on the tab **Lab 8: HTTP POST** after you import the flow below.

### The message's journey

1. Every 5 s the ESP32 sends `POST /api/sensors` with the body `{"temperature":28.4,"humidity":61.0}`.
2. **POST /api/sensors** (http in) receives it. The ESP32 says the body is JSON, so `msg.payload` is already an object, not text.
3. The message is copied to four places at once: the **debug** node, the two **change** nodes, and **reply OK**.
4. Each change node keeps only one number, and its **gauge** on the dashboard moves.
5. **reply OK** puts the text `OK` in the message and **200 OK** (http response) sends it back. The ESP32 prints `HTTP 200`.

### Node by node

| Node | Type | What it does | Settings |
|---|---|---|---|
| POST /api/sensors | http in | Waits for the ESP32's request | Method `POST`, URL `/api/sensors` |
| what arrived | debug | Shows each message in the Debug sidebar (the 🐞 tab) | Output `msg.payload` |
| temperature | change | Keeps only the temperature | Set `msg.payload` to `msg.payload.temperature` |
| humidity | change | Keeps only the humidity | Set `msg.payload` to `msg.payload.humidity` |
| Temperature | ui-gauge | Half-circle gauge on the dashboard | 0 to 50 °C, group *Lab 8: readings over HTTP* |
| Humidity | ui-gauge | Half-circle gauge on the dashboard | 0 to 100 %, same group |
| reply OK | change | Prepares the answer | Set `msg.payload` to the text `OK` |
| 200 OK | http response | Sends the answer back to the ESP32 | Status code empty = 200 |

**One wire in, many wires out.** A node's output can connect to several nodes. Each one gets its own copy of the message, so the gauges and the reply don't disturb each other.

**The two `change` nodes (`temperature`, `humidity`).** A change node edits the message. Each one has a single rule: **Set** `msg.payload` **to** `msg.payload.temperature` (or `msg.payload.humidity`). So the object `{temperature: 28.4, humidity: 61}` goes in, and just the number `28.4` (or `61`) comes out, which is exactly what a gauge wants.

**The gauges.** A gauge shows whatever number arrives in `msg.payload`. Temperature: 0 to 50 °C, colours change at 20, 32 and 40. Humidity: 0 to 100 %, colours change at 30 and 70.

**Why reply at all?** Every HTTP request must get an answer. Without the http response node the ESP32 would wait, then give up with an error. `reply OK` and `200 OK` close the conversation.

**No code.** This flow has no function node: http in, change, gauge and http response do everything.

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
    "info": "The ESP32 sends POST /api/sensors with {\"temperature\":..,\"humidity\":..} every 5 s. Node-RED shows both on gauges and answers OK.",
    "env": []
  },
  {
    "id": "lab08_c1",
    "type": "comment",
    "z": "lab08_tab",
    "name": "Lab 8) ESP32 POSTs {temperature, humidity} to /api/sensors",
    "info": "The http in node receives the request. Because the ESP32 says Content-Type: application/json, msg.payload is already an object: {temperature: 28.4, humidity: 61}.",
    "x": 250,
    "y": 40,
    "wires": []
  },
  {
    "id": "lab08_in",
    "type": "http in",
    "z": "lab08_tab",
    "name": "POST /api/sensors",
    "url": "/api/sensors",
    "method": "post",
    "upload": false,
    "skipBodyParsing": false,
    "swaggerDoc": "",
    "x": 140,
    "y": 120,
    "wires": [
      [
        "lab08_dbg",
        "lab08_pick_t",
        "lab08_pick_h",
        "lab08_ok"
      ]
    ]
  },
  {
    "id": "lab08_dbg",
    "type": "debug",
    "z": "lab08_tab",
    "name": "what arrived",
    "active": true,
    "tosidebar": true,
    "console": false,
    "tostatus": false,
    "complete": "payload",
    "targetType": "msg",
    "statusVal": "",
    "statusType": "auto",
    "x": 400,
    "y": 60,
    "wires": []
  },
  {
    "id": "lab08_pick_t",
    "type": "change",
    "z": "lab08_tab",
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
    "x": 400,
    "y": 120,
    "wires": [
      [
        "lab08_g_t"
      ]
    ]
  },
  {
    "id": "lab08_pick_h",
    "type": "change",
    "z": "lab08_tab",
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
    "x": 400,
    "y": 180,
    "wires": [
      [
        "lab08_g_h"
      ]
    ]
  },
  {
    "id": "lab08_g_t",
    "type": "ui-gauge",
    "z": "lab08_tab",
    "name": "Temperature",
    "group": "lab08_grp",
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
    "x": 620,
    "y": 120,
    "wires": []
  },
  {
    "id": "lab08_g_h",
    "type": "ui-gauge",
    "z": "lab08_tab",
    "name": "Humidity",
    "group": "lab08_grp",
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
    "x": 620,
    "y": 180,
    "wires": []
  },
  {
    "id": "lab08_ok",
    "type": "change",
    "z": "lab08_tab",
    "name": "reply OK",
    "rules": [
      {
        "t": "set",
        "p": "payload",
        "pt": "msg",
        "to": "OK",
        "tot": "str"
      }
    ],
    "action": "",
    "property": "",
    "from": "",
    "to": "",
    "reg": false,
    "x": 400,
    "y": 240,
    "wires": [
      [
        "lab08_resp"
      ]
    ]
  },
  {
    "id": "lab08_resp",
    "type": "http response",
    "z": "lab08_tab",
    "name": "200 OK",
    "statusCode": "",
    "headers": {},
    "x": 600,
    "y": 240,
    "wires": []
  },
  {
    "id": "lab08_grp",
    "type": "ui-group",
    "name": "Lab 8: readings over HTTP",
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
