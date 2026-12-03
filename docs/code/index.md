# Code explained

Every workshop sketch, line by line. Read the page for a lab before or after you upload it: what each library is for, what each line does, and what to change.

You don't need to know C++. Start with **[How an Arduino sketch works](#how-an-arduino-sketch-works)** below, then open any lab.

## The sketches

| Lab | Sketch | What it does | New idea |
|---|---|---|---|
| 1 | [lab01_blink](lab01.md) | Blinks the on-board LED | `setup()`, `loop()`, pins, `delay` |
| 2 | [lab02_wifi_scan](lab02.md) | Lists the Wi-Fi networks around you | The Wi-Fi radio, signal strength |
| 3 | [lab03_ap_webserver](lab03.md) | Makes its own Wi-Fi and serves an ON/OFF web page | Access point, web server, routes |
| 4 | [lab04_ap_websocket](lab04.md) | Same page, but live over a WebSocket | WebSocket server, events, broadcast |
| 5 | [lab05_dht_graph](lab05.md) | Live temperature/humidity graph on the hotspot | DHT11, JSON over WebSocket, `<canvas>` graph |
| 6 | [lab06_station](lab06.md) | Joins the workshop Wi-Fi | Station mode, IP address |
| 7 | [lab07_station_ap](lab07.md) | Joins Wi-Fi and keeps its own hotspot | Two Wi-Fi modes at once |
| 8 | [lab08_http_post](lab08.md) | Sends temperature and humidity to Node-RED | DHT11 sensor, JSON, HTTPS POST |
| 9 | [lab09_http_led_poll](lab09.md) | Asks Node-RED for the LED state every 5 s | HTTPS GET, polling |
| 10 | [lab10_nodered_websocket](lab10.md) | One open line to Node-RED, both directions | WebSocket client, `wss://`, `millis()` |
| 11 | [lab11_mqtt_publish](lab11.md) | Publishes readings to an MQTT broker | MQTT client, topics, publish |
| 12 | [lab12_mqtt_pubsub](lab12.md) | Also receives LED commands over MQTT | Subscribe, callback, retained messages |
| 13 | [lab13_mqtt_tls](lab13.md) | Lab 12 with encryption and a login | TLS, certificates, username/password |
| 14 | [AI tab](lab14.md) (no new sketch) | AI chat in Node-RED switches the LED | Groq API, tool calling, `ui-template`; ESP32 runs Lab 12 or 13 unchanged |
| 15 | [lab15_tinyml_collect + model](lab15.md) | Streams light readings, then runs your trained model | Analog input, a neural network in C |
| demo | [ai_cam_stream](ai-cam.md) | ESP32-CAM sends live video to Node-RED | Camera, binary WebSocket frames |

**Node-RED:** [Node-RED flows](nodered.md): the starter flow explained, with flow views. Each lab from 8 on has a *The Node-RED side* section.

**Next steps:** [Libraries and examples](libraries.md): authors, GitHub links, and the ready-made examples in **File → Examples** worth trying after each lab.

## Extras: ESP32 + Node-RED

Small projects for fast groups and day 2 ideas. Each is a sketch plus a Node-RED flow (in `firmware/extras/`), built on [Lab 12](lab12.md). [About the extras](extras/)

| # | Extra | What it does | Node-RED learns |
|---|---|---|---|
| 1 | [Button → notification](extras/extra01.md) | Press the button, a pop-up appears on the dashboard | `ui-notification`, counting |
| 2 | [Online / offline badge](extras/extra02.md) | Pull the cable, the dashboard says "offline" by itself | MQTT last will |
| 3 | [Dimmer slider](extras/extra03.md) | A slider sets the LED brightness | `ui-slider`, PWM |
| 4 | [Night light in the cloud](extras/extra04.md) | Dark room, Node-RED turns the LED on | A rule in a function node |
| 5 | [Too-hot alert](extras/extra05.md) | Over the limit: pop-up + fast blink | Thresholds, alert once |
| 6 | [LED scheduler](extras/extra06.md) | LED follows on/off times | Repeating inject, time zones |
| 7 | [Inside vs outside](extras/extra07.md) | Your room next to the real weather | `http request` to an API |
| 8 | [Morse messenger](extras/extra08.md) | Type a word, the LED blinks it | Text input → device |
| 9 | [Friend's button](extras/extra09.md) | Your button switches another group's LED | Topics as addresses |
| 10 | [Telegram alert](extras/extra10.md) | Button press or too hot: a Telegram message | Telegram bot, sender node |
| 11 | [Control from Telegram](extras/extra11.md) | `/on` `/off` `/status` switch the LED | Telegram commands |
| 12 | [Ask your room](extras/extra12.md) | `/temp` answers with the latest reading | Answering from memory |

## How an Arduino sketch works

A sketch is a small C++ program. The Arduino IDE adds a hidden `main()` that does this:

```cpp
setup();          // once, when the board powers on or you press EN (reset)
while (true) {
  loop();         // again and again, forever
}
```

So every sketch has two functions:

- **`setup()`** prepares things: start the Serial Monitor, set pins, connect to Wi-Fi.
- **`loop()`** is the job the board repeats: read a sensor, send it, wait, repeat.

## The building blocks you will meet

| You see | What it means | Example |
|---|---|---|
| `// text` | A comment. The compiler ignores it; it's for people. | `// change g01 to your group` |
| `#include <X.h>` | "Copy in library X so I can use its functions." `<...>` = an installed library, `"..."` = a file in this sketch's folder. | `#include <WiFi.h>` |
| `#define NAME value` | A name for a fixed value. Before compiling, every `NAME` is replaced with `value`. Settings go here so you only change one place. | `#define LED_PIN 2` |
| `int`, `float`, `bool` | Whole number, decimal number, true/false. | `int count = 0;` |
| `String` | Arduino's text type. You can join text with `+`. | `"esp32-" + String(42)` |
| `char*`, `const char[]` | Plain C text: a row of characters ending with a hidden 0. Many libraries want this form; `myString.c_str()` converts a `String` to it. | `mqtt.publish(TOPIC, json.c_str())` |
| `R"rawliteral( ... )rawliteral"` | A **raw string**: multi-line text (like a whole HTML page) where quotes don't need escaping. The word `rawliteral` is just a marker; any word works. | the web pages in Labs 3, 4, 7 |
| `Type name(args);` at the top | Creates an **object** that lives for the whole program, like a web server or a sensor. | `WebServer server(80);` |
| `object.function()` | Asks that object to do something. | `server.begin();` |
| `void name() { ... }` | Defines your own function. `void` = it returns nothing. | `void handleRoot() { ... }` |
| `if (...) { }` | Do something only when the condition is true. `==` compares, `=` assigns. | `if (msg == "ON")` |
| `for (int i = 0; i < n; i++)` | Repeat with `i` = 0, 1, 2 ... n-1. | looping over Wi-Fi networks |
| `while (...) { }` | Repeat as long as the condition is true. | waiting for Wi-Fi |
| `return;` | Leave the function now. In `loop()` that means "skip the rest, start the next loop". | skip a bad sensor reading |
| **callback** | A function you write but never call yourself. You give it to a library, and the library calls it when something happens (a page is requested, a message arrives). | `server.on("/", handleRoot);` |

## Functions every sketch uses

These are built into the ESP32 Arduino core, no `#include` needed:

| Function | What it does |
|---|---|
| `Serial.begin(115200)` | Starts the USB serial link at 115200 bits per second. The Serial Monitor must be set to the same speed or you see garbage. |
| `Serial.print(x)` / `Serial.println(x)` | Sends text to the Serial Monitor. `println` adds a new line at the end. |
| `Serial.printf("...%d...", n)` | Print with placeholders: `%d` whole number, `%s` text, `%f` decimal. |
| `pinMode(pin, OUTPUT)` | Makes a pin an output so it can drive an LED. |
| `digitalWrite(pin, HIGH / LOW)` | Puts 3.3 V (HIGH) or 0 V (LOW) on an output pin. |
| `analogRead(pin)` | Measures the voltage on a pin: 0 (0 V) to 4095 (3.3 V). |
| `delay(ms)` | Waits. The board does nothing else meanwhile. |
| `millis()` | Milliseconds since the board started. Used to do something every N ms **without** stopping (Labs 10, 12, 13). |

## The libraries

Full details, versions and the ready-made examples that come with each one: **[Libraries and examples](libraries.md)**.

| Library | `#include` | Author | GitHub | Get it | Labs |
|---|---|---|---|---|---|
| WiFi | `<WiFi.h>` | Espressif (Hristo Gochkov) | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) | Built into the ESP32 core | 2 to 13, demo |
| WebServer | `<WebServer.h>` | Espressif (Ivan Grokhotkov) | [arduino-esp32/WebServer](https://github.com/espressif/arduino-esp32/tree/master/libraries/WebServer) | Built in | 3, 4, 5, 7 |
| WiFiClientSecure | `<WiFiClientSecure.h>` | Espressif (Evandro Luis Copercini) | [arduino-esp32/NetworkClientSecure](https://github.com/espressif/arduino-esp32/tree/master/libraries/NetworkClientSecure) | Built in | 8, 9, 13 |
| HTTPClient | `<HTTPClient.h>` | Espressif (Markus Sattler) | [arduino-esp32/HTTPClient](https://github.com/espressif/arduino-esp32/tree/master/libraries/HTTPClient) | Built in | 8, 9 |
| WebSockets | `<WebSocketsServer.h>`, `<WebSocketsClient.h>` | Markus Sattler | [Links2004/arduinoWebSockets](https://github.com/Links2004/arduinoWebSockets) | Library Manager: *WebSockets* by Markus Sattler | 4, 5, 10, demo |
| DHT sensor library | `<DHT.h>` | Adafruit | [adafruit/DHT-sensor-library](https://github.com/adafruit/DHT-sensor-library) | Library Manager: *DHT sensor library* | 5, 8, 10 to 13 |
| Adafruit Unified Sensor | (used by `DHT.h`) | Adafruit | [adafruit/Adafruit_Sensor](https://github.com/adafruit/Adafruit_Sensor) | Library Manager: *Adafruit Unified Sensor* | 5, 8, 10 to 13 |
| PubSubClient | `<PubSubClient.h>` | Nick O'Leary | [knolleary/pubsubclient](https://github.com/knolleary/pubsubclient) | Library Manager: *PubSubClient* by Nick O'Leary | 11 to 13 |
| esp32-camera | `"esp_camera.h"` | Espressif | [espressif/esp32-camera](https://github.com/espressif/esp32-camera) | Built in | demo |

The built-in ones come with the ESP32 core, [espressif/arduino-esp32](https://github.com/espressif/arduino-esp32). Install the other four once from **Tools → Manage Libraries** (see [Group setup](../student-setup.md)).

## Settings you change

Almost every sketch starts with a few `#define` lines. Those are the **only** lines you need to edit:

| Setting | Put in |
|---|---|
| `WIFI_SSID`, `WIFI_PASS` | The workshop Wi-Fi name and password |
| `AP_SSID` | `ESP32-g05` for group 5 (so groups don't clash) |
| `NODE_RED_URL`, `NODE_RED_HOST` | Your Render app address |
| `TOPIC...` | Change `g01` to your group number |
| `MQTT_HOST`, `MQTT_USER`, `MQTT_PASS` | From your EMQX deployment (Lab 13) |

[Lab guide](../lab-guide.md) · [Protocols explained](../protocols.md) · [ESP32 pinout](../pinout.md) · [Hardware & wiring](../hardware.md) · [Troubleshooting](../troubleshooting.md) · [All firmware on GitHub](https://github.com/e-labInnovations/iot-workshop/tree/main/firmware)
