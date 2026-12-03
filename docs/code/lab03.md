# Lab 3 code: Your ESP32's own web page

[← All sketches](./) · [Lab 3 steps](../lab-guide.md#lab-3-your-esp32s-own-web-page-20-min) · [Source: `firmware/lab03_ap_webserver`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab03_ap_webserver/lab03_ap_webserver.ino) · [Next: Lab 4 →](lab04.md)

**What it does:** the ESP32 makes its own Wi-Fi network (a hotspot). Join it from your phone, open `http://192.168.4.1`, and you get a web page with **ON** and **OFF** buttons that switch the LED.

**New ideas:** access point mode, a web server, routes (`/`, `/on`, `/off`), HTTP status codes, a web page stored inside the sketch.

## How it's connected

<div class="ns-doc" data-story="lab03" data-snoop="0"></div>

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | Built into the ESP32 core | Turns the radio into an **access point**, a small Wi-Fi router of its own (see [Lab 2](lab02.md#libraries)). |
| `<WebServer.h>` | Built into the ESP32 core | Makes the ESP32 a **web server**: it waits for a browser to ask for a page and sends one back. It understands the HTTP language browsers speak, so we only write "for this address, do this". |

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
// Lab 3: The ESP32 makes its own Wi-Fi and serves a web page with LED buttons
//
// 1. Upload, then join the Wi-Fi "ESP32-g01" (password 12345678) from your phone
// 2. Open http://192.168.4.1

#include <WiFi.h>
#include <WebServer.h>

#define AP_SSID  "ESP32-g01"     // change g01 to your group
#define AP_PASS  "12345678"      // at least 8 characters
#define LED_PIN  2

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

  WiFi.softAP(AP_SSID, AP_PASS);
  Serial.print("Join Wi-Fi ");
  Serial.print(AP_SSID);
  Serial.print(" and open http://");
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
Your phone                                   ESP32 (hotspot "ESP32-g01", 192.168.4.1)
  open http://192.168.4.1/      ── GET / ──►  handleRoot()  sends the page
  tap ON  (link to /on)         ── GET /on ─► handleOn()    LED on, sends the page again
  tap OFF (link to /off)        ── GET /off ► handleOff()   LED off, sends the page again
```

Every tap is a brand-new request. The phone asks, the ESP32 answers, the connection closes. This is plain **HTTP**.

## Line by line

### Comments and libraries

```cpp
// Lab 3: The ESP32 makes its own Wi-Fi and serves a web page with LED buttons
//
// 1. Upload, then join the Wi-Fi "ESP32-g01" (password 12345678) from your phone
// 2. Open http://192.168.4.1

#include <WiFi.h>
#include <WebServer.h>
```

Instructions for you, then the two libraries from the table above.

### Settings

```cpp
#define AP_SSID  "ESP32-g01"     // change g01 to your group
```

The name of the Wi-Fi network the ESP32 will create. Every group uses its own number (`ESP32-g05` for group 5), otherwise phones see many networks with the same name and join the wrong board.

```cpp
#define AP_PASS  "12345678"      // at least 8 characters
```

The hotspot password. Wi-Fi (WPA2) needs **at least 8 characters**: with a shorter password the hotspot is not created at all.

```cpp
#define LED_PIN  2
```

The on-board LED, as in [Lab 1](lab01.md#settings).

### The web server object

```cpp
WebServer server(80);
```

Creates a web server called `server` that listens on **port 80**. One device can run several services; the port number says which one you want, like a room number in a building. Port 80 is the standard port for `http://`, so the browser uses it automatically and you don't have to type `:80`.

### The web page

```cpp
const char PAGE[] = R"rawliteral(
...
)rawliteral";
```

The whole web page, stored as one piece of text called `PAGE`. `const` means it never changes, so it stays in flash memory. `R"rawliteral( ... )rawliteral"` is a **raw string**: everything between the markers is taken exactly as written, across many lines, and the `"` quotes inside the HTML don't need escaping. (`rawliteral` is just a label; any word would work as long as both ends match.)

The HTML inside, line by line:

| HTML | What it does |
|---|---|
| `<!doctype html>` | Tells the browser "this is a modern HTML page". |
| `<html>` ... `</html>` | Start and end of the page. |
| `<head><meta name="viewport" content="width=device-width"></head>` | Page settings, not shown. The `viewport` line tells a phone to use its real screen width, so the page isn't shown tiny and zoomed out. |
| `<body style="font-family:sans-serif; text-align:center">` | The visible part. The `style` picks a clean font and centres everything. |
| `<h1>ESP32 LED</h1>` | A big heading. |
| `<a href="/on"><button style="font-size:40px">ON</button></a>` | A big **ON** button inside a link. Tapping it makes the browser go to `/on` on the same address, so it asks the ESP32 for `http://192.168.4.1/on`. |
| `<a href="/off"><button ...>OFF</button></a>` | Same for `/off`. |
| `</body>` | End of the visible part. |

There is no JavaScript here: the buttons are just links. The ESP32 learns which button you pressed from the **address** the browser asks for.

### Handlers: what to do for each address

```cpp
void handleRoot() {
  server.send(200, "text/html", PAGE);
}
```

Called when a browser asks for `/` (the "root", just `http://192.168.4.1`). `server.send` sends the answer back, which has three parts:

- `200` is the **HTTP status code**, meaning "OK, here it is". Others you may know: `404` = not found, `500` = server error.
- `"text/html"` tells the browser what kind of content follows, so it draws it as a web page instead of showing raw text.
- `PAGE` is the content itself.

```cpp
void handleOn() {
  digitalWrite(LED_PIN, HIGH);
  server.send(200, "text/html", PAGE);
}
```

Called for `/on`: switch the LED on, then send the same page back so the buttons are still on the screen.

```cpp
void handleOff() {
  digitalWrite(LED_PIN, LOW);
  server.send(200, "text/html", PAGE);
}
```

Called for `/off`: LED off, send the page.

You never call these three functions yourself. They are **callbacks**: we hand them to the server in `setup()` and it calls the right one when a request arrives.

### `setup()`

```cpp
void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
```

Serial Monitor at 115200 and the LED pin as an output, as in [Lab 1](lab01.md#setup-runs-once).

```cpp
  WiFi.softAP(AP_SSID, AP_PASS);
```

Starts the hotspot ("soft" access point, because it's done in software). From now on phones can see and join `ESP32-g01`. The ESP32 acts as the router of this small network: it gives itself the address **192.168.4.1** and hands out addresses like 192.168.4.2, 192.168.4.3 to the phones that join (this hand-out is called DHCP). By default up to 4 devices can join at once. This network is **not connected to the internet**: it only connects your phone to the ESP32.

```cpp
  Serial.print("Join Wi-Fi ");
  Serial.print(AP_SSID);
  Serial.print(" and open http://");
  Serial.println(WiFi.softAPIP());
```

Prints one helpful line. `WiFi.softAPIP()` returns the hotspot's own IP address, `192.168.4.1`.

```cpp
  server.on("/", handleRoot);
  server.on("/on", handleOn);
  server.on("/off", handleOff);
```

Registers the **routes**: "when someone asks for this path, call this function". A route is the part of the address after the host, e.g. `/on` in `http://192.168.4.1/on`. Any other path (say `/hello`) gets an automatic `404 Not found`.

```cpp
  server.begin();
}
```

Starts listening on port 80. Before this line, browsers would get no answer.

### `loop()`

```cpp
void loop() {
  server.handleClient();
}
```

The only job in `loop()`: "has a browser sent a request? If yes, read it, find the matching route and call its handler". It runs thousands of times a second, so requests are answered almost instantly. If you put a long `delay()` in `loop()`, the page becomes slow, because nobody is checking for requests during the delay.

## On the Serial Monitor (115200 baud)

```
Join Wi-Fi ESP32-g01 and open http://192.168.4.1
```

That's all: the handlers don't print anything.

## Try this

- Add `Serial.println("ON pressed");` inside `handleOn()` and watch the Serial Monitor while you tap.
- Add a third route `/blink` that blinks the LED 3 times, and a third button linking to it.
- Look at your phone's address bar after tapping ON: it shows `/on`. Press refresh. What happens, and why?

## If it doesn't work

| What you see | Why |
|---|---|
| Hotspot doesn't appear | `AP_PASS` shorter than 8 characters, or wrong board selected. |
| Phone joins, but the page won't load | Phones often switch back to mobile data because this Wi-Fi "has no internet". Turn mobile data off, or tap "stay connected". |
| Page loads with `https://` error | Type `http://192.168.4.1` exactly, not `https`. |
| You joined another group's board | Change `g01` to your own group number. |
