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

<div class="flow-draw"></div>

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `debug`, `comment`, `change`, `switch`, `websocket in`, `websocket out`, `json` | Nothing to install | 4.1 |
| @flowfuse/node-red-dashboard | `ui-gauge`, `ui-switch` | ☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard` | 1.38.0 |

<!-- palette:end -->

These nodes are on the tab **Lab 10: WebSocket** after you import the flow below.

### The message's journey

1. The ESP32 opens one WebSocket to `/ws/esp32` and keeps it open. Every 5 s it sends `{"temperature":28.4,"humidity":61.0}`.
2. **from ESP32** (websocket in) receives each message as text. **ON/OFF or readings?** (switch) sends readings to output 2.
3. **text → object** (json) turns the text into an object; the two **change** nodes pick the numbers and the **gauges** move.
4. You flip the **LED** switch: `ON` goes through **to ESP32** (websocket out) straight down the open line. The LED reacts at once.
5. The ESP32 sends `ON` back as a confirmation. **ON/OFF or readings?** sends it to output 1, the **LED** switch, which now shows the real state.

### Node by node

| Node | Type | What it does | Settings |
|---|---|---|---|
| from ESP32 | websocket in | Receives everything the ESP32 sends | Listen on path `/ws/esp32` |
| what arrived | debug | Shows each message in the Debug sidebar | Output `msg.payload` |
| ON/OFF or readings? | switch | Sends each message one of two ways | Rule 1: matches `^(ON\|OFF)$` → output 1; rule 2: otherwise → output 2 |
| text → object | json | Turns JSON text into an object | Action: always convert to an object |
| temperature / humidity | change | Keep only one number each | Set `msg.payload` to `msg.payload.temperature` / `.humidity` |
| Temperature / Humidity | ui-gauge | Gauges on the dashboard | 0 to 50 °C and 0 to 100 %, group *Lab 10: WebSocket* |
| LED | ui-switch | The switch on the dashboard | Sends `ON` / `OFF`; **Decouple** on: it moves only when the ESP32 confirms |
| to ESP32 | websocket out | Sends down the same open line | Path `/ws/esp32` (shared with *from ESP32*) |

**The switch node `ON/OFF or readings?`.** Two kinds of message arrive on the same WebSocket. The first rule is a *regular expression*: `^(ON|OFF)$` means "the whole text is exactly ON or OFF". Those go to output 1 (the LED switch). Everything else (the readings) goes to output 2.

**The json node.** A WebSocket carries text. `"{\"temperature\":28.4…}"` is just characters until the json node turns it into an object, so the change nodes can find `temperature` inside it. (In Lab 8, http in did this for us.)

**The two `change` nodes (`temperature`, `humidity`).** A change node edits the message. Each one has a single rule: **Set** `msg.payload` **to** `msg.payload.temperature` (or `msg.payload.humidity`). So the object `{temperature: 28.4, humidity: 61}` goes in, and just the number `28.4` (or `61`) comes out, which is exactly what a gauge wants.

**The gauges.** A gauge shows whatever number arrives in `msg.payload`. Temperature: 0 to 50 °C, colours change at 20, 32 and 40. Humidity: 0 to 100 %, colours change at 30 and 70.

**Why Decouple?** With Decouple on, clicking the switch sends `ON` but doesn't move it. It moves only when `ON` comes back from the ESP32. So if the board is unplugged, the switch doesn't pretend the LED is on.

**No code.** switch, json and change nodes do all the sorting: no function node needed.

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
    "info": "One WebSocket at /ws/esp32: the ESP32 sends readings up, the switch sends ON/OFF down, and the ESP32 echoes ON/OFF back so the switch shows the real state.",
    "env": []
  },
  {
    "id": "lab10_c1",
    "type": "comment",
    "z": "lab10_tab",
    "name": "Lab 10) one open line: readings up, LED commands down",
    "info": "Two kinds of message arrive on the same WebSocket: JSON readings, and the ESP32's ON/OFF echo. The switch node sends each kind its own way.",
    "x": 250,
    "y": 40,
    "wires": []
  },
  {
    "id": "lab10_in",
    "type": "websocket in",
    "z": "lab10_tab",
    "name": "from ESP32",
    "server": "ws_wsl",
    "client": "",
    "x": 120,
    "y": 120,
    "wires": [
      [
        "lab10_dbg",
        "lab10_which"
      ]
    ]
  },
  {
    "id": "lab10_dbg",
    "type": "debug",
    "z": "lab10_tab",
    "name": "what arrived",
    "active": true,
    "tosidebar": true,
    "console": false,
    "tostatus": false,
    "complete": "payload",
    "targetType": "msg",
    "statusVal": "",
    "statusType": "auto",
    "x": 330,
    "y": 60,
    "wires": []
  },
  {
    "id": "lab10_which",
    "type": "switch",
    "z": "lab10_tab",
    "name": "ON/OFF or readings?",
    "property": "payload",
    "propertyType": "msg",
    "rules": [
      {
        "t": "regex",
        "v": "^(ON|OFF)$",
        "vt": "str",
        "case": false
      },
      {
        "t": "else"
      }
    ],
    "checkall": "false",
    "repair": false,
    "outputs": 2,
    "x": 330,
    "y": 140,
    "wires": [
      [
        "lab10_sw"
      ],
      [
        "lab10_json"
      ]
    ]
  },
  {
    "id": "lab10_json",
    "type": "json",
    "z": "lab10_tab",
    "name": "text → object",
    "property": "payload",
    "action": "obj",
    "pretty": false,
    "x": 510,
    "y": 180,
    "wires": [
      [
        "lab10_pick_t",
        "lab10_pick_h"
      ]
    ]
  },
  {
    "id": "lab10_pick_t",
    "type": "change",
    "z": "lab10_tab",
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
    "x": 690,
    "y": 180,
    "wires": [
      [
        "lab10_g_t"
      ]
    ]
  },
  {
    "id": "lab10_pick_h",
    "type": "change",
    "z": "lab10_tab",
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
    "x": 690,
    "y": 240,
    "wires": [
      [
        "lab10_g_h"
      ]
    ]
  },
  {
    "id": "lab10_g_t",
    "type": "ui-gauge",
    "z": "lab10_tab",
    "name": "Temperature",
    "group": "lab10_grp",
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
    "x": 910,
    "y": 180,
    "wires": []
  },
  {
    "id": "lab10_g_h",
    "type": "ui-gauge",
    "z": "lab10_tab",
    "name": "Humidity",
    "group": "lab10_grp",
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
    "x": 910,
    "y": 240,
    "wires": []
  },
  {
    "id": "lab10_sw",
    "type": "ui-switch",
    "z": "lab10_tab",
    "name": "LED",
    "label": "LED",
    "group": "lab10_grp",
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
    "x": 690,
    "y": 100,
    "wires": [
      [
        "lab10_out"
      ]
    ]
  },
  {
    "id": "lab10_out",
    "type": "websocket out",
    "z": "lab10_tab",
    "name": "to ESP32",
    "server": "ws_wsl",
    "client": "",
    "x": 900,
    "y": 100,
    "wires": []
  },
  {
    "id": "lab10_grp",
    "type": "ui-group",
    "name": "Lab 10: WebSocket",
    "page": "ws_ui_page",
    "width": "6",
    "height": "1",
    "order": 3,
    "showTitle": true,
    "className": "",
    "visible": "true",
    "disabled": "false",
    "groupType": "default"
  },
  {
    "id": "ws_wsl",
    "type": "websocket-listener",
    "path": "/ws/esp32",
    "wholemsg": "false"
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
