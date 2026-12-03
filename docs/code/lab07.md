# Lab 7 code: Both at once

[← All sketches](./) · [Lab 7 steps](../lab-guide.md#lab-7-both-at-once-15-min) · [Source: `firmware/lab07_station_ap`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab07_station_ap/lab07_station_ap.ino) · [Next: Lab 8 →](lab08.md)

**What it does:** the ESP32 joins the workshop Wi-Fi **and** keeps its own hotspot at the same time. The LED page from [Lab 3](lab03.md) works from both networks: from any laptop on the workshop Wi-Fi, and from a phone on the ESP32's hotspot.

**New ideas:** `WIFI_AP_STA` (two modes at once), one device with two IP addresses, one web server reachable from two networks.

## How it's connected

<div class="ns-doc" data-story="lab07" data-snoop="0"></div>

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | Built into the ESP32 core | Runs the hotspot and the station connection together. |
| `<WebServer.h>` | Built into the ESP32 core | The same web server as [Lab 3](lab03.md#libraries). It answers requests from either network. |

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |
| WebServer | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WebServer](https://github.com/espressif/arduino-esp32/tree/master/libraries/WebServer) |

Nothing to install from the Library Manager.

<!-- libs:end -->

## The whole sketch

```cpp
// Lab 7: Station + hotspot at the same time
//
// The ESP32 joins the workshop Wi-Fi AND keeps its own hotspot.
// The LED page works from both:
//   on the workshop Wi-Fi:   http://<IP printed below>
//   on the ESP32 hotspot:    http://192.168.4.1

#include <WiFi.h>
#include <WebServer.h>

#define WIFI_SSID  "IoT-Workshop"
#define WIFI_PASS  "change-me"
#define AP_SSID    "ESP32-g01"
#define AP_PASS    "12345678"
#define LED_PIN    2

WebServer server(80);

const char PAGE[] = R"rawliteral(
<!doctype html>
<html>
<head><meta name="viewport" content="width=device-width"></head>
<body style="font-family:sans-serif; text-align:center">
  <h1>ESP32 LED</h1>
  <a href="/on"><button style="font-size:40px">ON</button></a>
  <a href="/off"><button style="font-size:40px">OFF</button></a>
</body>
</html>
)rawliteral";

void handleRoot() {
  server.send(200, "text/html", PAGE);
}

void handleOn() {
  digitalWrite(LED_PIN, HIGH);
  server.send(200, "text/html", PAGE);
}

void handleOff() {
  digitalWrite(LED_PIN, LOW);
  server.send(200, "text/html", PAGE);
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);

  WiFi.mode(WIFI_AP_STA);            // both modes
  WiFi.softAP(AP_SSID, AP_PASS);
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  Serial.print("Connecting");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();

  Serial.print("Workshop Wi-Fi: http://");
  Serial.println(WiFi.localIP());
  Serial.print("ESP32 hotspot:  http://");
  Serial.println(WiFi.softAPIP());

  server.on("/", handleRoot);
  server.on("/on", handleOn);
  server.on("/off", handleOff);
  server.begin();
}

void loop() {
  server.handleClient();
}
```

## How it fits together

```
 Laptop on workshop Wi-Fi                                  Phone on hotspot "ESP32-g01"
 http://192.168.1.37  ──► router ──► [ ESP32 ] ◄── http://192.168.4.1
                                     one web server, two addresses
```

The ESP32 now has **two IP addresses**, one on each network. It's like a house with doors on two different streets: same house, two door numbers.

This sketch is Lab 3 + Lab 6 glued together. Only the `setup()` is new.

## Line by line

### Comments, libraries, settings

```cpp
#include <WiFi.h>
#include <WebServer.h>

#define WIFI_SSID  "IoT-Workshop"
#define WIFI_PASS  "change-me"
```

The workshop network to join, as in [Lab 6](lab06.md#library-and-settings). Change these to the real name and password.

```cpp
#define AP_SSID    "ESP32-g01"
#define AP_PASS    "12345678"
```

The hotspot the ESP32 makes, as in [Lab 3](lab03.md#settings). Change `g01` to your group; the password needs at least 8 characters.

```cpp
#define LED_PIN    2
```

The on-board LED.

### Web server, page and handlers

```cpp
WebServer server(80);

const char PAGE[] = R"rawliteral( ... )rawliteral";

void handleRoot() { ... }
void handleOn()   { ... }
void handleOff()  { ... }
```

All of this is **exactly** Lab 3: a web server on port 80, the same ON/OFF page (a raw string of HTML; each tag is explained in [Lab 3](lab03.md#the-web-page)), and three handlers. `handleRoot` sends the page with status `200` (OK); `handleOn` and `handleOff` switch the LED and send the page again. See [Lab 3's handlers](lab03.md#handlers-what-to-do-for-each-address) for each line.

The server doesn't care which network a request comes from. A request to `192.168.1.37/on` and one to `192.168.4.1/on` both reach `handleOn()`.

### `setup()`: the new part

```cpp
void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
```

Serial Monitor and LED pin, as always.

```cpp
  WiFi.mode(WIFI_AP_STA);            // both modes
```

`WIFI_AP_STA` = access point **and** station together. The ESP32 has a single radio, and it shares it between the two jobs. One side effect: the hotspot has to use the same Wi-Fi channel as the workshop router, so when the station connects, phones on the hotspot may drop for a moment and reconnect.

```cpp
  WiFi.softAP(AP_SSID, AP_PASS);
```

Start the hotspot, address `192.168.4.1` ([Lab 3](lab03.md#setup)).

```cpp
  WiFi.begin(WIFI_SSID, WIFI_PASS);
```

Start joining the workshop Wi-Fi in the background ([Lab 6](lab06.md#setup-connect)).

```cpp
  Serial.print("Connecting");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();
```

Wait until the station side is connected (`WL_CONNECTED`), printing a dot every half second. Same loop as [Lab 6](lab06.md#setup-connect). The hotspot already works during this wait, but the web server isn't started yet, so the page won't load until the dots stop.

```cpp
  Serial.print("Workshop Wi-Fi: http://");
  Serial.println(WiFi.localIP());
```

The address on the **workshop network**, given by the router (`localIP()`). Use this from a laptop or phone connected to the workshop Wi-Fi.

```cpp
  Serial.print("ESP32 hotspot:  http://");
  Serial.println(WiFi.softAPIP());
```

The address on the **ESP32's own network**, always `192.168.4.1` (`softAPIP()`). Use this from a phone that joined `ESP32-g01`.

```cpp
  server.on("/", handleRoot);
  server.on("/on", handleOn);
  server.on("/off", handleOff);
  server.begin();
}
```

The three routes and start the server on port 80, as in [Lab 3](lab03.md#setup).

### `loop()`

```cpp
void loop() {
  server.handleClient();
}
```

Check for requests from either network and answer them ([Lab 3](lab03.md#loop)).

## On the Serial Monitor (115200 baud)

```
Connecting.....
Workshop Wi-Fi: http://192.168.1.37
ESP32 hotspot:  http://192.168.4.1
```

## Try this

- Open the page from a laptop on the workshop Wi-Fi and from a phone on the hotspot. Tap ON on one, then refresh the other: the LED changed, but the page doesn't show a state at all. How would you show it? (Hint: Lab 4.)
- Can a laptop on the workshop Wi-Fi open `http://192.168.4.1`? Why not? (It isn't on the hotspot network, and the router doesn't know that address.)
- Where is this useful? A device that you can set up on its own hotspot, even when the normal Wi-Fi is down.

## If it doesn't work

| What you see | Why |
|---|---|
| Dots forever | Wrong workshop Wi-Fi name or password ([Lab 6](lab06.md#if-it-doesnt-work)). The hotspot works, but the web server never starts. |
| Phone on the hotspot drops for a second | Normal: the hotspot moved to the router's channel when the station connected. Rejoin. |
| Workshop address loads on the laptop, not on a phone | The phone is on mobile data or on another network. Join the same Wi-Fi. |
