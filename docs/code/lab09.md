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

<div class="flow-draw"></div>

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `comment`, `function`, `change`, `http in`, `http response` | Nothing to install | 4.1 |
| @flowfuse/node-red-dashboard | `ui-switch` | ☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard` | 1.38.0 |

<!-- palette:end -->

These nodes are on the tab **Lab 9: HTTP polling** after you import the flow below.

### The message's journey

1. You flip the **LED** switch on the dashboard. It sends `ON` (or `OFF`).
2. **remember in flow.led** stores that word in the flow's memory (`flow.led`). Nothing goes to the ESP32 yet: Node-RED can't call it.
3. Every 5 s the ESP32 asks `GET /api/led`, and **GET /api/led** (http in) receives the question.
4. **answer ON or OFF** looks up `flow.led`, and **reply** sends the word back. The ESP32 switches its LED.

### Node by node

| Node | Type | What it does | Settings |
|---|---|---|---|
| LED | ui-switch | The switch on the dashboard | Sends `ON` / `OFF` (text), group *Lab 9: LED by polling* |
| remember in flow.led | change | Saves the switch's word | Set `flow.led` to `msg.payload` |
| GET /api/led | http in | Waits for the ESP32's question | Method `GET`, URL `/api/led` |
| answer ON or OFF | function | Puts the saved word in the message | 2 lines of code, below |
| reply | http response | Sends the word back to the ESP32 | Status code empty = 200 |

**The change node `remember in flow.led`.** Its rule: **Set** `flow.led` **to** `msg.payload`. `flow` is a small memory shared by every node on this tab. The switch's message stops here: it has nowhere else to go, because the ESP32 isn't connected.

**The function node `answer ON or OFF`:**

```javascript
// What the switch last said, or OFF if nobody touched it yet
msg.payload = flow.get('led') || 'OFF';
return msg;
```

- `msg.payload = flow.get('led') || 'OFF';` reads the saved word from the flow memory. If nothing was saved yet (just after Deploy), `flow.get` gives nothing, and `|| 'OFF'` uses `OFF` instead. The result becomes the answer.
- `return msg;` passes the message on to **reply**. The message still carries the ESP32's request inside it, so the http response node knows who to answer.

**The delay you'll see.** The switch moves instantly, but the LED follows only at the ESP32's next question: up to 5 s later. That's polling, and it's why Lab 10 uses a WebSocket.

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
    "info": "Flip the LED switch on the dashboard: Node-RED remembers ON or OFF. The ESP32 asks GET /api/led every 5 s and gets that word back.",
    "env": []
  },
  {
    "id": "lab09_c1",
    "type": "comment",
    "z": "lab09_tab",
    "name": "Lab 9) the switch stores ON/OFF, the ESP32 asks for it",
    "info": "Node-RED can't call the ESP32 (it's behind your router), so it just remembers the wanted state until the ESP32 asks.",
    "x": 230,
    "y": 40,
    "wires": []
  },
  {
    "id": "lab09_sw",
    "type": "ui-switch",
    "z": "lab09_tab",
    "name": "LED",
    "label": "LED",
    "group": "lab09_grp",
    "order": 1,
    "width": 0,
    "height": 0,
    "passthru": false,
    "decouple": false,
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
    "x": 130,
    "y": 100,
    "wires": [
      [
        "lab09_save"
      ]
    ]
  },
  {
    "id": "lab09_save",
    "type": "change",
    "z": "lab09_tab",
    "name": "remember in flow.led",
    "rules": [
      {
        "t": "set",
        "p": "led",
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
    "x": 340,
    "y": 100,
    "wires": [
      []
    ]
  },
  {
    "id": "lab09_in",
    "type": "http in",
    "z": "lab09_tab",
    "name": "GET /api/led",
    "url": "/api/led",
    "method": "get",
    "upload": false,
    "skipBodyParsing": false,
    "swaggerDoc": "",
    "x": 130,
    "y": 180,
    "wires": [
      [
        "lab09_read"
      ]
    ]
  },
  {
    "id": "lab09_read",
    "type": "function",
    "z": "lab09_tab",
    "name": "answer ON or OFF",
    "func": "// What the switch last said, or OFF if nobody touched it yet\nmsg.payload = flow.get('led') || 'OFF';\nreturn msg;",
    "outputs": 1,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "x": 340,
    "y": 180,
    "wires": [
      [
        "lab09_resp"
      ]
    ]
  },
  {
    "id": "lab09_resp",
    "type": "http response",
    "z": "lab09_tab",
    "name": "reply",
    "statusCode": "",
    "headers": {},
    "x": 540,
    "y": 180,
    "wires": []
  },
  {
    "id": "lab09_grp",
    "type": "ui-group",
    "name": "Lab 9: LED by polling",
    "page": "ws_ui_page",
    "width": "6",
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
