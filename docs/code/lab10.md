# Lab 10 code: One open line to Node-RED

[← All sketches](./) · [Lab 10 steps](../lab-guide.md#lab-10-one-open-line-to-node-red-25-min) · [Source: `firmware/lab10_nodered_websocket`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab10_nodered_websocket/lab10_nodered_websocket.ino) · [Next: Lab 11 →](lab11.md)

**What it does:** opens **one secure WebSocket** to Node-RED (`wss://your-app.onrender.com/ws/esp32`) and keeps it open. Sensor readings go **up** every 5 seconds; LED commands come **down** the moment you flip the dashboard switch. No more polling.

**New ideas:** WebSocket *client* (Lab 4 was a server), `wss://` = WebSocket inside TLS, event callbacks, the `millis()` timer that doesn't block.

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
