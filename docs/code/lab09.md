# Lab 9 code: Control the LED by asking

[← All sketches](./) · [Lab 9 steps](../lab-guide.md#lab-9-control-the-led-by-asking-20-min) · [Source: `firmware/lab09_http_led_poll`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab09_http_led_poll/lab09_http_led_poll.ino) · [Next: Lab 10 →](lab10.md)

**What it does:** every 5 seconds, asks Node-RED "should the LED be on?" with an **HTTPS GET** request, and switches the LED to match the answer (`ON` or `OFF`). Flip the dashboard switch and count: the LED reacts up to 5 seconds later.

**New ideas:** HTTP GET, reading the reply with `getString()`, **polling**, and why the cloud can't simply call the ESP32.

## How it's connected

<div class="ns-doc" data-story="lab09"></div>

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | ESP32 core (built in) | Joins the workshop Wi-Fi. |
| `<WiFiClientSecure.h>` | ESP32 core | The TLS-encrypted connection Render requires for `https://`. |
| `<HTTPClient.h>` | ESP32 core | Builds the GET request and reads the reply. |

No sensor library: this lab only drives the LED.

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |
| WiFiClientSecure | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/NetworkClientSecure](https://github.com/espressif/arduino-esp32/tree/master/libraries/NetworkClientSecure) |
| HTTPClient | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/HTTPClient](https://github.com/espressif/arduino-esp32/tree/master/libraries/HTTPClient) |

Nothing to install from the Library Manager.

<!-- libs:end -->

## Why polling?

Your ESP32 sits behind the Wi-Fi router. The router gives it a private address like `192.168.1.37` and shares **one** public internet address among every device in the room. This is called **NAT**. A message *from* the ESP32 to Render works, and Render's reply comes back along the same connection. But Render can't start a new connection *to* the ESP32: it doesn't know its address, and the router would block it anyway.

So the ESP32 has to keep asking: "anything for me?" That is **polling**. It is simple, but slow (up to 5 s late) and wasteful (most answers are "nothing changed"). [Lab 10](lab10.md) fixes this with one connection that stays open.

## The whole sketch

```cpp
// Lab 9: Control the LED from the Node-RED dashboard over HTTP (polling)
//
// Every 5 s the ESP32 asks:  GET https://<your-app>.onrender.com/api/led
// Node-RED answers ON or OFF.
//
// Node-RED can't send to the ESP32 by itself (it's behind your Wi-Fi router),
// so the ESP32 has to keep asking. Flip the dashboard switch and count the seconds.

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>

#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
#define NODE_RED_URL  "https://your-app.onrender.com"   // no / at the end
#define LED_PIN       2

WiFiClientSecure client;

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  client.setInsecure();

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");
}

void loop() {
  HTTPClient http;
  http.begin(client, String(NODE_RED_URL) + "/api/led");
  int code = http.GET();
  String answer = http.getString();
  http.end();

  Serial.print("HTTP ");
  Serial.print(code);
  Serial.print("  LED should be: ");
  Serial.println(answer);

  if (answer == "ON") digitalWrite(LED_PIN, HIGH);
  if (answer == "OFF") digitalWrite(LED_PIN, LOW);

  delay(5000);
}
```

## Line by line

### Libraries and settings

```cpp
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
```

The same network libraries as [Lab 8](lab08.md), without the DHT.

```cpp
#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
#define NODE_RED_URL  "https://your-app.onrender.com"   // no / at the end
#define LED_PIN       2
```

Wi-Fi details, your Render address (no `/` at the end), and the on-board LED pin from [Lab 1](lab01.md).

```cpp
WiFiClientSecure client;
```

One encrypted connection object, reused for every request.

### `setup()`

```cpp
void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
```

Start the Serial Monitor and make GPIO 2 an output, as in Lab 1.

```cpp
  client.setInsecure();
```

Encrypt, but don't check Render's certificate. See [Lab 8](lab08.md#setup) for what that trades away; [Lab 13](lab13.md) does the real check.

```cpp
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");
}
```

Join the Wi-Fi and wait, printing dots. Explained line by line in [Lab 6](lab06.md).

### `loop()`: ask Node-RED

```cpp
void loop() {
  HTTPClient http;
  http.begin(client, String(NODE_RED_URL) + "/api/led");
```

A fresh request object, pointed at `https://your-app.onrender.com/api/led`. In Node-RED, an *http in* node listens for GET on `/api/led` and replies with the switch's last position.

```cpp
  int code = http.GET();
```

Sends a **GET** request. GET means "give me something" (POST in Lab 8 meant "here is something"). There is no body, just the path. It returns the status code: `200` OK, `404` path not found, `502`/`503` Render waking up, negative when the ESP32 got no HTTP answer at all.

```cpp
  String answer = http.getString();
```

Reads the **body** of the reply as text. Node-RED sends just `ON` or `OFF`.

```cpp
  http.end();
```

Closes the connection and frees memory. We've already copied the answer into `answer`, so it's safe to close now.

```cpp
  Serial.print("HTTP ");
  Serial.print(code);
  Serial.print("  LED should be: ");
  Serial.println(answer);
```

Prints one line like `HTTP 200  LED should be: ON`.

### Act on the answer

```cpp
  if (answer == "ON") digitalWrite(LED_PIN, HIGH);
  if (answer == "OFF") digitalWrite(LED_PIN, LOW);
```

Compares the text. `==` works on Arduino `String`s. If the answer is anything else (an error page, empty text), neither line runs and the LED stays as it was. That's a safe default.

A one-line `if` doesn't need `{ }`: the single statement after it is what runs.

```cpp
  delay(5000);
}
```

Wait 5 s, then ask again. That 5 s is the worst-case delay you see when you flip the switch. Smaller is faster but sends many more requests.

## The Node-RED side

![Node-RED flow for Lab 9](img/nodered-lab09.png)

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `comment`, `function`, `change`, `http in`, `http response` | Nothing to install | 4.1 |
| @flowfuse/node-red-dashboard | `ui-switch` | ☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard` | 1.38.0 |

<!-- palette:end -->

These nodes are on the **IoT Workshop** tab of the starter flow. Faded nodes belong to other labs.

### The message's journey

Two separate paths meet in **flow context**:

1. **You flip the switch.** The **LED** switch (ui-switch) sends `ON` or `OFF`. **remember wanted LED** (change) saves it as `flow.led_cmd`. Nothing is sent to the ESP32: Node-RED can't reach it.
2. **The ESP32 asks**, every 5 s: `GET /api/led`. **GET /api/led** (http in) receives the request.
3. **wanted LED** (function) reads `flow.led_cmd` and sends it out of two outputs: to **reply**, and back to the **LED** switch.
4. **reply** (http response) sends the plain text `ON` or `OFF` to the ESP32, which switches its LED.

That's why the LED lags behind your click by up to 5 seconds: the command waits in `flow.led_cmd` until the next poll.

### The nodes

| Node | Type (palette) | What it does | Key settings |
|---|---|---|---|
| LED | ui-switch | The dashboard switch | ON = `ON`, OFF = `OFF`, *decouple* on (it shows what it's told, not just what you clicked) |
| remember wanted LED | change | Saves the switch's value | Set `flow.led_cmd` to `msg.payload` |
| GET /api/led | http in | Waits for the ESP32's question | Method `GET`, URL `/api/led` |
| wanted LED | function | Reads the wanted state, answers | 2 outputs: HTTP reply, what the board got |
| reply | http response | Sends the answer back | |

The same switch also feeds **led/set** (MQTT, Labs 12 and 13) and **to ESP32** (WebSocket, Lab 10). Whichever method your board uses, it gets the command.

### Function: `wanted LED`

```javascript
// the ESP32 polls this: Node-RED cannot call the board, it sits behind the router
msg.payload = flow.get("led_cmd") || "OFF";
msg.headers = { "Content-Type": "text/plain", "Cache-Control": "no-store" };
// the switch shows what the board has just fetched: watch it lag behind your click
return [msg, { payload: msg.payload }];
```

- `msg.payload = flow.get("led_cmd") || "OFF";` read what the switch last asked for (saved by *remember wanted LED*); `OFF` if nobody has touched it yet. This becomes the body of the reply.
- `msg.headers = { "Content-Type": "text/plain", "Cache-Control": "no-store" };` reply headers: it's plain text (so the ESP32's `http.getString()` gets exactly `ON`), and no one should cache it (a cached answer would be out of date).
- `return [msg, { payload: msg.payload }];` output 1: the reply (it must be `msg`, which carries the request the **reply** node answers). Output 2: a new message to the **LED** switch, so the switch shows what the board has actually just fetched. Click the switch and watch it jump back until the next poll catches up.

### Node-RED flow for just this lab

Saved next to the sketch: [`firmware/lab09_http_led_poll/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab09_http_led_poll/nodered-flow.json). It opens on its own tab, **Lab 9: HTTP polling**, with the dashboard settings it needs. Import it (☰ → **Import** → select the file or paste it → **Import** → **Deploy**) **instead of** the starter flow, not as well: both use the same URLs and topics. Needs `@flowfuse/node-red-dashboard`.

{% raw %}
```json
[
  {
    "id": "lab09_tab",
    "type": "tab",
    "label": "Lab 9: HTTP polling",
    "disabled": false,
    "info": "The dashboard switch stores the wanted LED state; the ESP32 asks GET /api/led every 5 s.",
    "env": []
  },
  {
    "id": "lab09_ws_sw_led",
    "type": "ui-switch",
    "z": "lab09_tab",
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
    "y": 200,
    "wires": [
      [
        "lab09_ws_h_ledcmd"
      ]
    ]
  },
  {
    "id": "lab09_ws_h_resp",
    "type": "http response",
    "z": "lab09_tab",
    "name": "reply",
    "statusCode": "",
    "headers": {},
    "x": 870,
    "y": 40,
    "wires": []
  },
  {
    "id": "lab09_ws_h_get_led",
    "type": "http in",
    "z": "lab09_tab",
    "name": "GET /api/led",
    "url": "/api/led",
    "method": "get",
    "upload": false,
    "skipBodyParsing": false,
    "swaggerDoc": "",
    "x": 130,
    "y": 40,
    "wires": [
      [
        "lab09_ws_h_led"
      ]
    ]
  },
  {
    "id": "lab09_ws_h_led",
    "type": "function",
    "z": "lab09_tab",
    "name": "wanted LED",
    "func": "// the ESP32 polls this: Node-RED cannot call the board, it sits behind the router\nmsg.payload = flow.get(\"led_cmd\") || \"OFF\";\nmsg.headers = { \"Content-Type\": \"text/plain\", \"Cache-Control\": \"no-store\" };\n// the switch shows what the board has just fetched: watch it lag behind your click\nreturn [msg, { payload: msg.payload }];",
    "outputs": 2,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [
      "HTTP reply",
      "what the board got"
    ],
    "x": 360,
    "y": 40,
    "wires": [
      [
        "lab09_ws_h_resp"
      ],
      [
        "lab09_ws_sw_led"
      ]
    ]
  },
  {
    "id": "lab09_ws_h_ledcmd",
    "type": "change",
    "z": "lab09_tab",
    "name": "remember wanted LED",
    "rules": [
      {
        "t": "set",
        "p": "led_cmd",
        "pt": "flow",
        "to": "payload",
        "tot": "msg"
      }
    ],
    "action": "",
    "property": "",
    "from": "",
    "to": "",
    "reg": false,
    "x": 790,
    "y": 250,
    "wires": [
      []
    ]
  },
  {
    "id": "lab09_ws_hc2",
    "type": "comment",
    "z": "lab09_tab",
    "name": "The LED switch below feeds HTTP, WebSocket and MQTT",
    "info": "Clicking the dashboard switch stores ON/OFF in flow.led_cmd (GET /api/led, Lab 9), sends it down the WebSocket (Lab 10) and publishes it to led/set (Labs 12, 13).",
    "x": 240,
    "y": 120,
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
....... Wi-Fi connected
HTTP 200  LED should be: OFF
HTTP 200  LED should be: OFF
HTTP 200  LED should be: ON
```

## Try this

- Change `delay(5000)` to `delay(1000)`. Faster reaction, but count how many requests that is per hour (3600). With 15 groups, that is a lot of work for a free server doing nothing useful.
- Time it: flip the switch and count how long the LED takes. Then try it again in Lab 10.

## If it doesn't work

| What you see | Why |
|---|---|
| `HTTP 404` and an empty answer | The starter flow isn't deployed, or the URL path is wrong. |
| `HTTP 502` / `503` | Render is waking up. Wait a minute. |
| `HTTP -1` | Wrong `NODE_RED_URL`, or no internet on that Wi-Fi. |
| Code 200 but LED never changes | The answer isn't exactly `ON`/`OFF` (check the Serial Monitor), or the LED is on another pin. |
| Stuck on dots after many resets | Some routers refuse rapid reconnects. Unplug the board for 10 s. |
