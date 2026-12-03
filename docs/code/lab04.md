# Lab 4 code: Live control with a WebSocket

[← All sketches](./) · [Lab 4 steps](../lab-guide.md#lab-4-live-control-with-a-websocket-20-min) · [Source: `firmware/lab04_ap_websocket`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab04_ap_websocket/lab04_ap_websocket.ino) · [Next: Lab 5 →](lab05.md)

**What it does:** same hotspot and LED as [Lab 3](lab03.md), but the page keeps a **WebSocket** open to the ESP32. Buttons send `ON`/`OFF` without reloading the page, and every phone that has the page open updates instantly.

**New ideas:** a WebSocket server, two ports on one device, events, sending to every connected browser (broadcast), a little JavaScript.

## How it's connected

<div class="ns-doc" data-story="lab04" data-snoop="0"></div>

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | Built into the ESP32 core | Makes the hotspot, as in [Lab 3](lab03.md#libraries). |
| `<WebServer.h>` | Built into the ESP32 core | Still needed to send the web page itself the first time (plain HTTP on port 80). |
| `<WebSocketsServer.h>` | Install **WebSockets** by Markus Sattler (Tools → Manage Libraries) | Runs a **WebSocket server**. A WebSocket starts as an HTTP request, then "upgrades" into a connection that **stays open**, so both sides can send messages at any moment. The ESP32 core can't do this on its own; this library handles the handshake and the message framing for us. |

**Why a WebSocket?** In Lab 3 every tap was a new request, and the ESP32 could only answer, never speak first. With a WebSocket the line stays open, so the ESP32 can **push** a message to the browser whenever it wants. That is how phone B learns that phone A pressed ON.

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |
| WebServer | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WebServer](https://github.com/espressif/arduino-esp32/tree/master/libraries/WebServer) |
| WebSockets | Markus Sattler | Library Manager: search `WebSockets`, pick the one *by Markus Sattler* | 2.7.2 | [Links2004/arduinoWebSockets](https://github.com/Links2004/arduinoWebSockets) |

<!-- libs:end -->

## The whole sketch

```cpp
// Lab 4: Same hotspot, but the LED is controlled over a WebSocket
//
// The page stays open and talks to the ESP32 without reloading.
// Open it on two phones: press ON on one, and BOTH update instantly.
//
// Library: "WebSockets" by Markus Sattler

#include <WiFi.h>
#include <WebServer.h>
#include <WebSocketsServer.h>

#define AP_SSID  "ESP32-g01"
#define AP_PASS  "12345678"
#define LED_PIN  2

WebServer server(80);              // serves the page
WebSocketsServer webSocket(81);    // the live connection

const char PAGE[] = R"rawliteral(
<!doctype html>
<html>
<head><meta name="viewport" content="width=device-width"></head>
<body style="font-family:sans-serif; text-align:center">
  <h1>ESP32 LED</h1>
  <h2 id="state">?</h2>
  <button style="font-size:40px" onclick="ws.send('ON')">ON</button>
  <button style="font-size:40px" onclick="ws.send('OFF')">OFF</button>
  <script>
    var ws = new WebSocket("ws://" + location.hostname + ":81/");
    ws.onmessage = function (e) { document.getElementById("state").innerText = e.data; };
  </script>
</body>
</html>
)rawliteral";

void handleRoot() {
  server.send(200, "text/html", PAGE);
}

// Called when a browser sends something over the WebSocket
void onWebSocket(uint8_t client, WStype_t type, uint8_t* payload, size_t length) {
  if (type == WStype_TEXT) {
    Serial.printf("Browser %d says: %s\n", client, payload);

    if (strcmp((char*)payload, "ON") == 0) digitalWrite(LED_PIN, HIGH);
    if (strcmp((char*)payload, "OFF") == 0) digitalWrite(LED_PIN, LOW);

    webSocket.broadcastTXT(payload, length);   // tell EVERY open page
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);

  WiFi.softAP(AP_SSID, AP_PASS);
  Serial.print("Join Wi-Fi ");
  Serial.print(AP_SSID);
  Serial.print(" and open http://");
  Serial.println(WiFi.softAPIP());

  server.on("/", handleRoot);
  server.begin();

  webSocket.begin();
  webSocket.onEvent(onWebSocket);
}

void loop() {
  server.handleClient();
  webSocket.loop();
}
```

## How it fits together

```
Phone A                         ESP32 192.168.4.1                     Phone B
 GET / (port 80)  ───────────►  handleRoot() sends PAGE
 page opens ws://...:81/ ═════  WebSocket open  ═════  (B did the same)
 tap ON: send "ON" ═══════════► onWebSocket(): LED on
                  ◄═══════════  broadcastTXT("ON") ══════════════════► "ON" shown
```

Port **80** delivers the page once. Port **81** is the open line that carries every ON/OFF afterwards.

## Line by line

### Comments, libraries, settings

```cpp
#include <WiFi.h>
#include <WebServer.h>
#include <WebSocketsServer.h>

#define AP_SSID  "ESP32-g01"
#define AP_PASS  "12345678"
#define LED_PIN  2
```

The three libraries from the table, and the same settings as [Lab 3](lab03.md#settings): hotspot name (change `g01` to your group), password of at least 8 characters, LED on GPIO 2.

### Two servers, two ports

```cpp
WebServer server(80);              // serves the page
```

The ordinary web server on port 80, exactly as in Lab 3. It only has one job now: hand out the page.

```cpp
WebSocketsServer webSocket(81);    // the live connection
```

The WebSocket server, on **port 81**. Two services on one device need two different ports, the same way two shops in one building need two room numbers. The page's JavaScript will connect to port 81.

### The web page

The page is again a raw string (see [Lab 3](lab03.md#the-web-page)). New parts:

| HTML / JavaScript | What it does |
|---|---|
| `<h2 id="state">?</h2>` | A heading that shows the LED state. It starts as `?` and the script fills it in. The `id` gives it a name so JavaScript can find it. |
| `<button ... onclick="ws.send('ON')">ON</button>` | No link this time. When tapped, it runs the JavaScript `ws.send('ON')`: send the text `ON` over the open WebSocket. The page does not reload. |
| `<button ... onclick="ws.send('OFF')">OFF</button>` | Same for `OFF`. |
| `<script>` ... `</script>` | JavaScript that runs inside the phone's browser. |
| `var ws = new WebSocket("ws://" + location.hostname + ":81/");` | Opens the WebSocket. `location.hostname` is the address you typed in the browser (`192.168.4.1`), so the full address becomes `ws://192.168.4.1:81/`. `ws://` is the WebSocket version of `http://` (plain, not encrypted). |
| `ws.onmessage = function (e) { ... };` | "Whenever the ESP32 sends a message, run this." `e.data` is the text of the message. |
| `document.getElementById("state").innerText = e.data;` | Puts that text (`ON` or `OFF`) into the `<h2>`. |

Notice the page does **not** change the heading when you tap. It waits for the ESP32 to send the state back. So what you see is what the ESP32 confirmed, and every open phone sees the same thing.

### Sending the page

```cpp
void handleRoot() {
  server.send(200, "text/html", PAGE);
}
```

Status `200` (OK), content type HTML, the page. Same as [Lab 3](lab03.md#handlers-what-to-do-for-each-address). There are no `/on` and `/off` routes any more: that job moved to the WebSocket.

### The WebSocket event handler

```cpp
// Called when a browser sends something over the WebSocket
void onWebSocket(uint8_t client, WStype_t type, uint8_t* payload, size_t length) {
```

A **callback**: the library calls this function whenever something happens on the WebSocket. The library decides the shape (the four parameters); we must match it exactly. What each one means:

| Parameter | Meaning |
|---|---|
| `uint8_t client` | Which browser this is about. Each connected browser gets a number: 0, 1, 2 ... (`uint8_t` = a small whole number, 0 to 255). |
| `WStype_t type` | What happened: `WStype_CONNECTED` (a browser connected), `WStype_DISCONNECTED`, `WStype_TEXT` (a text message arrived), and a few others. |
| `uint8_t* payload` | The message content, as raw bytes. |
| `size_t length` | How many bytes the message has. |

```cpp
  if (type == WStype_TEXT) {
```

We only care about text messages. Connects and disconnects are ignored.

```cpp
    Serial.printf("Browser %d says: %s\n", client, payload);
```

Prints e.g. `Browser 0 says: ON`. In `printf`, `%d` is replaced by the number `client`, `%s` by the text `payload`, and `\n` means "new line".

```cpp
    if (strcmp((char*)payload, "ON") == 0) digitalWrite(LED_PIN, HIGH);
    if (strcmp((char*)payload, "OFF") == 0) digitalWrite(LED_PIN, LOW);
```

Compare the message with `"ON"` and `"OFF"`. `payload` is plain C text, not an Arduino `String`, so we can't use `==`. Instead:

- `(char*)payload` tells the compiler "treat these bytes as characters". The library adds an end-of-text marker after the message, so this is safe.
- `strcmp(a, b)` compares two C texts and returns **0 when they are equal**. So `== 0` means "the message is exactly ON".

Anything else (say `on` in small letters) does nothing.

```cpp
    webSocket.broadcastTXT(payload, length);   // tell EVERY open page
  }
}
```

Sends the same text back to **every** browser connected right now, including the one that sent it. Each page's `onmessage` then updates its heading. This one line is what makes all phones agree. (`sendTXT(client, ...)` would answer only one browser.)

### `setup()`

```cpp
void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);

  WiFi.softAP(AP_SSID, AP_PASS);
  Serial.print("Join Wi-Fi ");
  Serial.print(AP_SSID);
  Serial.print(" and open http://");
  Serial.println(WiFi.softAPIP());
```

Identical to [Lab 3](lab03.md#setup): Serial Monitor, LED pin, start the hotspot at 192.168.4.1, print where to go.

```cpp
  server.on("/", handleRoot);
  server.begin();
```

One route, `/`, then start the web server on port 80.

```cpp
  webSocket.begin();
  webSocket.onEvent(onWebSocket);
}
```

Start the WebSocket server on port 81, and tell it which function to call for events.

### `loop()`

```cpp
void loop() {
  server.handleClient();
  webSocket.loop();
}
```

Two servers, so two "check for work" calls. `server.handleClient()` answers page requests. `webSocket.loop()` accepts new WebSocket connections, reads incoming messages (which calls `onWebSocket`) and keeps the connections healthy. Both must run very often, so there is no `delay()` here.

## On the Serial Monitor (115200 baud)

```
Join Wi-Fi ESP32-g01 and open http://192.168.4.1
Browser 0 says: ON
Browser 1 says: OFF
Browser 0 says: ON
```

The number tells you which phone pressed the button.

## Try this

- Open the page on two phones side by side and tap on one. Then do the same with Lab 3: only the phone you tapped changes.
- When the page first opens, the heading shows `?` until someone presses a button. Fix it: in `onWebSocket`, when `type == WStype_CONNECTED`, send the current state to just that browser with `webSocket.sendTXT(client, digitalRead(LED_PIN) ? "ON" : "OFF");`.
- Add a `TOGGLE` button that flips the LED, and broadcast the new state.

## If it doesn't work

| What you see | Why |
|---|---|
| Compile error `WebSocketsServer.h: No such file` | Install the **WebSockets** library by Markus Sattler. |
| Page loads but buttons do nothing | The WebSocket didn't connect. Make sure the address is `http://192.168.4.1` (not `https`), and the sketch calls `webSocket.loop()`. |
| Works on one phone, the second can't join | The hotspot allows about 4 devices at once. |
| Page won't load at all | Phone switched to mobile data; see [Lab 3](lab03.md#if-it-doesnt-work). |
