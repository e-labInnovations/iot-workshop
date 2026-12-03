# Lab 5 code: Live sensor graph

[← All sketches](./) · [Lab 5 steps](../lab-guide.md#lab-5-live-sensor-graph-15-min) · [Source: `firmware/lab05_dht_graph`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab05_dht_graph/lab05_dht_graph.ino) · [Next: Lab 6 →](lab06.md)

**What it does:** the ESP32 makes its own hotspot (like [Lab 4](lab04.md)), reads the DHT11 every 2 seconds and pushes the temperature and humidity over a WebSocket to every open page. The page draws a live graph of the last 2 minutes. No internet, no cloud, no chart library: the phone's browser draws the lines itself.

**New ideas:** reading the DHT11, sending JSON over a WebSocket, keeping a history array on the ESP32, sending old readings to a page that just connected, drawing on an HTML `<canvas>`.

## How it's connected

<div class="ns-doc tall" data-story="lab05" data-snoop="0"></div>

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | ESP32 core (built in) | Makes the hotspot. |
| `<WebServer.h>` | ESP32 core (built in) | Serves the page on port 80. |
| `<WebSocketsServer.h>` | Install: *WebSockets* by Markus Sattler | The live connection on port 81 that carries the readings. |
| `<DHT.h>` | Install: *DHT sensor library* by Adafruit (+ *Adafruit Unified Sensor*) | Talks to the DHT11 over its single data wire and turns its bits into °C and %. |

**Wiring:** DHT11 DATA → GPIO 4, VCC → 3V3, GND → GND ([hardware](../hardware.md)). Leave it wired: Labs 8 to 13 use the same sensor.

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |
| WebServer | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WebServer](https://github.com/espressif/arduino-esp32/tree/master/libraries/WebServer) |
| WebSockets | Markus Sattler | Library Manager: search `WebSockets`, pick the one *by Markus Sattler* | 2.7.2 | [Links2004/arduinoWebSockets](https://github.com/Links2004/arduinoWebSockets) |
| DHT sensor library | Adafruit | Library Manager: search `DHT sensor library` | 1.4.7 | [adafruit/DHT-sensor-library](https://github.com/adafruit/DHT-sensor-library) |
| Adafruit Unified Sensor | Adafruit | Installed with the DHT library: click **Install all** | 1.1.15 | [adafruit/Adafruit_Sensor](https://github.com/adafruit/Adafruit_Sensor) |

<!-- libs:end -->

## How the pieces talk

```
DHT11 ──(GPIO 4, every 2 s)──► ESP32 ──WebSocket :81──► every open phone
                                 │   {"t":28.4,"h":61.0}       │
                                 └── keeps the last 60 ──► sent to a phone that opens the page late
```

## The whole sketch

```cpp
// Lab 5: Live temperature and humidity graph from the ESP32's own hotspot
//
// Lab 4's hotspot + WebSocket, now with the DHT11 sensor. Every 2 s the ESP32 reads it
// and pushes {"t":28.4,"h":61.0} to every open page, and the page draws a live graph.
// No internet needed: the phone's browser draws the graph with a few lines of JavaScript.
//
// 1. Upload, then join the Wi-Fi "ESP32-g01" (password 12345678) from your phone
// 2. Open http://192.168.4.1
//
// Libraries: "WebSockets" by Markus Sattler, "DHT sensor library" by Adafruit
// Wiring: DHT11 DATA -> GPIO 4, VCC -> 3V3, GND -> GND

#include <WiFi.h>
#include <WebServer.h>
#include <WebSocketsServer.h>
#include <DHT.h>

#define AP_SSID  "ESP32-g01"     // change g01 to your group
#define AP_PASS  "12345678"
#define HISTORY  60              // readings kept for pages that open later: 60 x 2 s = 2 minutes

WebServer server(80);              // serves the page
WebSocketsServer webSocket(81);    // pushes the readings
DHT dht(4, DHT11);

float temps[HISTORY];              // the last readings, oldest first
float hums[HISTORY];
int count = 0;                     // how many are stored (0 to HISTORY)
unsigned long lastRead = 0;

const char PAGE[] = R"rawliteral(
<!doctype html>
<html>
<head><meta name="viewport" content="width=device-width"></head>
<body style="font-family:sans-serif; text-align:center">
  <h1>ESP32 Weather</h1>
  <h2><span id="t" style="color:#d9480f">--</span> &deg;C &nbsp; <span id="h" style="color:#1c7ed6">--</span> %</h2>
  <canvas id="chart" width="360" height="220" style="width:100%; max-width:640px"></canvas>
  <p><b style="color:#d9480f">&#9473; temperature &deg;C</b> &nbsp; <b style="color:#1c7ed6">&#9473; humidity %</b></p>
  <script>
    var MAX = 60, temps = [], hums = [];
    var cv = document.getElementById("chart"), g = cv.getContext("2d");
    var L = 30, R = 10, T = 10, B = 20;                 // margins inside the canvas

    function x(i) { return L + i * (cv.width - L - R) / (MAX - 1); }
    function y(v) { return cv.height - B - v * (cv.height - T - B) / 100; }   // 0..100 on one scale

    function line(data, color) {
      g.strokeStyle = color; g.lineWidth = 2; g.beginPath();
      for (var i = 0; i < data.length; i++) {
        if (i == 0) g.moveTo(x(i), y(data[i])); else g.lineTo(x(i), y(data[i]));
      }
      g.stroke();
    }

    function draw() {
      g.clearRect(0, 0, cv.width, cv.height);
      g.font = "11px sans-serif"; g.lineWidth = 1;
      for (var v = 0; v <= 100; v += 20) {               // grid lines and numbers
        g.strokeStyle = "#ddd"; g.beginPath(); g.moveTo(L, y(v)); g.lineTo(cv.width - R, y(v)); g.stroke();
        g.fillStyle = "#888"; g.fillText(v, 4, y(v) + 4);
      }
      g.fillText("last 2 minutes", L, cv.height - 4);
      line(temps, "#d9480f");
      line(hums, "#1c7ed6");
    }

    var ws = new WebSocket("ws://" + location.hostname + ":81/");
    ws.onmessage = function (e) {
      var d = JSON.parse(e.data);                        // {"t":28.4,"h":61.0}
      temps.push(d.t); hums.push(d.h);
      if (temps.length > MAX) { temps.shift(); hums.shift(); }
      document.getElementById("t").innerText = d.t;
      document.getElementById("h").innerText = d.h;
      draw();
    };
    draw();
  </script>
</body>
</html>
)rawliteral";

String toJson(float t, float h) {
  return "{\"t\":" + String(t, 1) + ",\"h\":" + String(h, 1) + "}";
}

void handleRoot() {
  server.send(200, "text/html", PAGE);
}

// A new page connected: send it the readings it missed, so its graph isn't empty
void onWebSocket(uint8_t client, WStype_t type, uint8_t* payload, size_t length) {
  if (type == WStype_CONNECTED) {
    Serial.printf("Page %d connected, sending %d old readings\n", client, count);
    for (int i = 0; i < count; i++) {
      String json = toJson(temps[i], hums[i]);
      webSocket.sendTXT(client, json);
    }
  }
}

void setup() {
  Serial.begin(115200);
  dht.begin();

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

  if (millis() - lastRead > 2000) {        // the DHT11 can't be read faster than about once a second
    lastRead = millis();
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    if (isnan(t) || isnan(h)) {
      Serial.println("DHT11 read failed, check the wiring");
      return;
    }

    if (count == HISTORY) {                // full: forget the oldest, move the rest down
      for (int i = 1; i < HISTORY; i++) {
        temps[i - 1] = temps[i];
        hums[i - 1] = hums[i];
      }
      count--;
    }
    temps[count] = t;
    hums[count] = h;
    count++;

    String json = toJson(t, h);
    webSocket.broadcastTXT(json);          // to every open page
    Serial.println("Sent " + json);
  }
}
```

## Line by line

### Libraries and settings

```cpp
#include <WiFi.h>
#include <WebServer.h>
#include <WebSocketsServer.h>
#include <DHT.h>
```

The same three as Lab 4, plus `DHT.h` for the sensor.

```cpp
#define AP_SSID  "ESP32-g01"     // change g01 to your group
#define AP_PASS  "12345678"
```

The hotspot name and password, as in Lab 3. The password must be at least 8 characters or the hotspot won't start.

```cpp
#define HISTORY  60              // readings kept for pages that open later: 60 x 2 s = 2 minutes
```

How many old readings the ESP32 remembers. 60 readings, one every 2 seconds, is 2 minutes. Each reading is two `float`s (4 bytes each), so 60 of them use under half a kilobyte. The ESP32 has about 300 KB free, so you could keep far more.

### Objects and variables

```cpp
WebServer server(80);              // serves the page
WebSocketsServer webSocket(81);    // pushes the readings
```

Two servers on two ports, exactly like Lab 4: port **80** for the normal web page, port **81** for the WebSocket.

```cpp
DHT dht(4, DHT11);
```

Creates the sensor object: data wire on **GPIO 4**, sensor type **DHT11**. (For the more accurate DHT22, write `DHT22`.)

```cpp
float temps[HISTORY];              // the last readings, oldest first
float hums[HISTORY];
```

Two **arrays**: rows of 60 boxes each, one for temperatures and one for humidities. `temps[0]` is the oldest reading, `temps[count - 1]` the newest.

```cpp
int count = 0;                     // how many are stored (0 to HISTORY)
```

How many boxes are filled so far. Starts at 0, grows to 60, then stays at 60.

```cpp
unsigned long lastRead = 0;
```

When we last read the sensor, in milliseconds since power-on. Used for the 2-second timer in `loop()`. `unsigned long` because `millis()` returns that type and it gets big quickly.

### The web page (inside `PAGE`)

The whole page is one raw string, as in Lab 3. The ESP32 just sends it; the **phone** runs the HTML and JavaScript.

```html
<h2><span id="t" style="color:#d9480f">--</span> &deg;C &nbsp; <span id="h" style="color:#1c7ed6">--</span> %</h2>
```

The big numbers at the top. The two `<span>`s have ids `t` and `h` so JavaScript can replace the `--` with real values. `&deg;` is the ° symbol, `&nbsp;` a space.

```html
<canvas id="chart" width="360" height="220" style="width:100%; max-width:640px"></canvas>
```

A **canvas** is a blank drawing area. `width`/`height` set how many pixels we draw on (360 × 220). The `style` stretches it to the screen width, up to 640 px, so it fits any phone.

```html
<p><b style="color:#d9480f">&#9473; temperature &deg;C</b> &nbsp; <b style="color:#1c7ed6">&#9473; humidity %</b></p>
```

The legend. `&#9473;` is a thick line character (━) in each line's colour.

```js
var MAX = 60, temps = [], hums = [];
```

The page keeps its own copy of the last 60 readings in two JavaScript arrays (they start empty).

```js
var cv = document.getElementById("chart"), g = cv.getContext("2d");
```

Finds the canvas and gets its **2D drawing context** `g`: the object with the drawing functions (`moveTo`, `lineTo`, `fillText`...).

```js
var L = 30, R = 10, T = 10, B = 20;                 // margins inside the canvas
```

Empty space on the left (for the numbers), right, top and bottom (for the caption).

```js
function x(i) { return L + i * (cv.width - L - R) / (MAX - 1); }
```

Turns a reading's position (0 to 59) into a pixel column. Reading 0 sits at the left margin, reading 59 at the right edge.

```js
function y(v) { return cv.height - B - v * (cv.height - T - B) / 100; }   // 0..100 on one scale
```

Turns a value (0 to 100) into a pixel row. On a canvas, row 0 is the **top**, so we subtract from the height to make bigger values go **up**. Both temperature (°C) and humidity (%) use this same 0 to 100 scale: the DHT11 measures 0 to 50 °C and 20 to 90 %, so both fit.

```js
function line(data, color) {
  g.strokeStyle = color; g.lineWidth = 2; g.beginPath();
  for (var i = 0; i < data.length; i++) {
    if (i == 0) g.moveTo(x(i), y(data[i])); else g.lineTo(x(i), y(data[i]));
  }
  g.stroke();
}
```

Draws one line through all the points in `data`. `beginPath` starts a new line, `moveTo` lifts the pen to the first point, each `lineTo` draws to the next point, and `stroke` actually paints it in the chosen colour, 2 px thick.

```js
function draw() {
  g.clearRect(0, 0, cv.width, cv.height);
```

Wipes the whole canvas. We redraw everything after every new reading: simpler than editing the old picture, and fast enough for 60 points.

```js
  g.font = "11px sans-serif"; g.lineWidth = 1;
  for (var v = 0; v <= 100; v += 20) {               // grid lines and numbers
    g.strokeStyle = "#ddd"; g.beginPath(); g.moveTo(L, y(v)); g.lineTo(cv.width - R, y(v)); g.stroke();
    g.fillStyle = "#888"; g.fillText(v, 4, y(v) + 4);
  }
```

Draws light grey grid lines at 0, 20, 40, 60, 80 and 100, with the number at the left of each.

```js
  g.fillText("last 2 minutes", L, cv.height - 4);
  line(temps, "#d9480f");
  line(hums, "#1c7ed6");
}
```

A caption under the graph, then the orange temperature line and the blue humidity line.

```js
var ws = new WebSocket("ws://" + location.hostname + ":81/");
```

Opens the WebSocket to the ESP32, as in Lab 4. `location.hostname` is the address in the browser bar (`192.168.4.1`), so the page always connects back to the board that served it.

```js
ws.onmessage = function (e) {
  var d = JSON.parse(e.data);                        // {"t":28.4,"h":61.0}
```

Runs every time the ESP32 sends a reading. `e.data` is the text; `JSON.parse` turns it into an object, so `d.t` is 28.4 and `d.h` is 61.

```js
  temps.push(d.t); hums.push(d.h);
  if (temps.length > MAX) { temps.shift(); hums.shift(); }
```

`push` adds the new reading at the end. If we now have more than 60, `shift` removes the oldest from the front. This makes the graph **scroll** to the left.

```js
  document.getElementById("t").innerText = d.t;
  document.getElementById("h").innerText = d.h;
  draw();
};
draw();
```

Updates the big numbers and redraws the graph. The last `draw()` runs once when the page loads, so you see the empty grid straight away.

### `toJson()`: build the message

```cpp
String toJson(float t, float h) {
  return "{\"t\":" + String(t, 1) + ",\"h\":" + String(h, 1) + "}";
}
```

Makes text like `{"t":28.4,"h":61.0}`. `\"` is a quote character inside a C string. `String(t, 1)` writes the number with **1 decimal place**. Short keys (`t`, `h`) keep each message small. We made this a function because it's needed in two places.

### `handleRoot()`

```cpp
void handleRoot() {
  server.send(200, "text/html", PAGE);
}
```

When a phone asks for `/`, answer with status 200 (OK), say it's HTML, and send the page. Same as Lab 3.

### `onWebSocket()`: a page just connected

```cpp
void onWebSocket(uint8_t client, WStype_t type, uint8_t* payload, size_t length) {
  if (type == WStype_CONNECTED) {
```

The WebSockets library calls this function for every event (see [Lab 4](lab04.md)). In Lab 4 we reacted to `WStype_TEXT` (a button press). Here the page never sends anything; we only care about **`WStype_CONNECTED`**: a new page has just opened its WebSocket. `client` is that page's number (0, 1, 2...).

```cpp
    Serial.printf("Page %d connected, sending %d old readings\n", client, count);
```

Prints which page connected and how many old readings it will get.

```cpp
    for (int i = 0; i < count; i++) {
      String json = toJson(temps[i], hums[i]);
      webSocket.sendTXT(client, json);
    }
```

Sends every stored reading, oldest first, **to that one page only** (`sendTXT(client, ...)`, not `broadcastTXT`). Without this, a phone that opens the page now would start with an empty graph and wait 2 minutes to fill it. The page can't tell old and new readings apart, and doesn't need to: it just adds each one to its graph.

### `setup()`

```cpp
  Serial.begin(115200);
  dht.begin();
```

Start the Serial Monitor and the sensor.

```cpp
  WiFi.softAP(AP_SSID, AP_PASS);
  Serial.print("Join Wi-Fi ");
  Serial.print(AP_SSID);
  Serial.print(" and open http://");
  Serial.println(WiFi.softAPIP());
```

Start the hotspot and print its address (`192.168.4.1`), as in Lab 3.

```cpp
  server.on("/", handleRoot);
  server.begin();

  webSocket.begin();
  webSocket.onEvent(onWebSocket);
```

Register the page, start the web server, start the WebSocket server and tell it which function to call on events. Same as Lab 4.

### `loop()`

```cpp
  server.handleClient();
  webSocket.loop();
```

Let both servers do their work: answer page requests, accept WebSocket connections, send queued messages. These must run often, which is why we don't use `delay()` in this sketch.

```cpp
  if (millis() - lastRead > 2000) {        // the DHT11 can't be read faster than about once a second
    lastRead = millis();
```

A **non-blocking timer**: "has it been more than 2000 ms since the last reading?" If not, skip the block and keep serving pages. If yes, remember the time and read the sensor. With `delay(2000)` instead, the page would load slowly and the WebSocket would lag. (Also explained in [Lab 10](lab10.md).)

```cpp
    float t = dht.readTemperature();
    float h = dht.readHumidity();
```

Read the DHT11: temperature in °C and relative humidity in %.

```cpp
    if (isnan(t) || isnan(h)) {
      Serial.println("DHT11 read failed, check the wiring");
      return;
    }
```

If the sensor didn't answer, the library returns **NaN** ("not a number"). `isnan` checks for it. We print a hint and `return`: leave `loop()` now, so no bad value reaches the graph. `loop()` starts again and the next try is 2 seconds later.

```cpp
    if (count == HISTORY) {                // full: forget the oldest, move the rest down
      for (int i = 1; i < HISTORY; i++) {
        temps[i - 1] = temps[i];
        hums[i - 1] = hums[i];
      }
      count--;
    }
```

When all 60 boxes are full, copy box 1 into box 0, box 2 into box 1, and so on. The oldest reading is overwritten, and the last box is free again (`count` goes back to 59).

```cpp
    temps[count] = t;
    hums[count] = h;
    count++;
```

Put the new reading in the first free box and count it.

```cpp
    String json = toJson(t, h);
    webSocket.broadcastTXT(json);          // to every open page
    Serial.println("Sent " + json);
```

Turn the reading into JSON, send it to **every** connected page at once (as Lab 4 did with ON/OFF), and print it.

## On the Serial Monitor (115200 baud)

```
Join Wi-Fi ESP32-g01 and open http://192.168.4.1
Sent {"t":28.4,"h":61.0}
Sent {"t":28.4,"h":61.0}
Page 0 connected, sending 2 old readings
Sent {"t":28.5,"h":60.0}
...
```

## Try this

- Open the page on two phones. Both graphs move together. Open a third one a minute later: its graph starts already filled.
- Breathe on the sensor: humidity jumps within a few seconds. Hold it between your fingers: temperature climbs slowly.
- Change the timer to `5000` and `HISTORY` to `120`: a 10-minute graph. Remember to change the caption in the page too.
- Add Lab 4's ON/OFF buttons back: in `onWebSocket`, handle `WStype_TEXT` as Lab 4 does. Now one page shows the sensor **and** controls the LED.
- Turn the LED on automatically when the temperature goes above 32 °C.

## If it doesn't work

| What you see | Why |
|---|---|
| `DHT11 read failed, check the wiring` every 2 s | DATA not on GPIO 4, VCC/GND swapped, or a bare DHT11 without the 10 kΩ pull-up (modules on a small board already have it). |
| Page loads but numbers stay `--` | The WebSocket didn't connect: check the Serial Monitor for `Page 0 connected`. Some phones switch to mobile data on a hotspot with no internet: turn mobile data off. |
| Graph is flat at the bottom | Values are 0: wrong sensor type in `DHT dht(4, DHT11)` (a DHT22 needs `DHT22`). |
| Compile error `WebSocketsServer.h: No such file` | Install *WebSockets* by Markus Sattler. |
| Compile error `DHT.h: No such file` | Install *DHT sensor library* by Adafruit and *Adafruit Unified Sensor*. |
