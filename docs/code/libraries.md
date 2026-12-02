# Libraries and examples

[← All sketches](./) · [Group setup](../student-setup.md) · [Lab guide](../lab-guide.md)

Every library the workshop sketches use: who wrote it, where its code lives, how to get it, and which **ready-made examples** come with it. Those examples are the best next step after a lab: open one, read it, change it.

**Where the examples are:** Arduino IDE → **File → Examples**. Choose the board first (*Tools → Board → ESP32 Dev Module*), or the ESP32 examples are hidden.

- Libraries that come with the ESP32 core are under **Examples for ESP32 Dev Module**.
- Libraries you installed yourself are under **Examples from Custom Libraries**.

Versions below are the ones we tested with: **ESP32 Arduino core 3.3.7**.

## Required libraries

### Install these three (Tools → Manage Libraries)

| Library | Author | Version tested | GitHub | Search for | Used in |
|---|---|---|---|---|---|
| **WebSockets** | Markus Sattler | 2.7.2 | [Links2004/arduinoWebSockets](https://github.com/Links2004/arduinoWebSockets) | `WebSockets` (pick the one *by Markus Sattler*) | Labs 4, 5, 10, camera demo |
| **DHT sensor library** | Adafruit | 1.4.7 | [adafruit/DHT-sensor-library](https://github.com/adafruit/DHT-sensor-library) | `DHT sensor library` | Labs 5, 8, 10 to 13 |
| **Adafruit Unified Sensor** (needed by the DHT library) | Adafruit | 1.1.15 | [adafruit/Adafruit_Sensor](https://github.com/adafruit/Adafruit_Sensor) | `Adafruit Unified Sensor` (or click *Install all* when the DHT library asks) | Labs 5, 8, 10 to 13 |
| **PubSubClient** | Nick O'Leary | 2.8 | [knolleary/pubsubclient](https://github.com/knolleary/pubsubclient) | `PubSubClient` (pick the one *by Nick O'Leary*) | Labs 11, 12, 13 |

Several libraries have similar names. Check the author before you click *Install*.

### Already inside the ESP32 core (nothing to install)

All of these come with the **ESP32 Arduino core by Espressif Systems**, [espressif/arduino-esp32](https://github.com/espressif/arduino-esp32). The author column is the original author named in each library; Espressif maintains them now.

| Library | `#include` | Original author | Source on GitHub | Used in |
|---|---|---|---|---|
| WiFi | `<WiFi.h>` | Hristo Gochkov | [libraries/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) | Labs 2 to 13, demo |
| WebServer | `<WebServer.h>` | Ivan Grokhotkov | [libraries/WebServer](https://github.com/espressif/arduino-esp32/tree/master/libraries/WebServer) | Labs 3, 4, 5, 7 |
| WiFiClientSecure (part of NetworkClientSecure) | `<WiFiClientSecure.h>` | Evandro Luis Copercini | [libraries/NetworkClientSecure](https://github.com/espressif/arduino-esp32/tree/master/libraries/NetworkClientSecure) | Labs 8, 9, 13 |
| HTTPClient | `<HTTPClient.h>` | Markus Sattler | [libraries/HTTPClient](https://github.com/espressif/arduino-esp32/tree/master/libraries/HTTPClient) | Labs 8, 9 |
| esp32-camera | `"esp_camera.h"` | Espressif Systems | [espressif/esp32-camera](https://github.com/espressif/esp32-camera) | camera demo |
| TFLiteMicro | `<TFLiteMicro.h>` | Sanket Wadekar (port of TensorFlow Lite Micro) | [libraries/TFLiteMicro](https://github.com/espressif/arduino-esp32/tree/master/libraries/TFLiteMicro) | not used in labs; see Lab 15 extras |

Lab 1 and Lab 15 need no library: `pinMode`, `digitalWrite`, `analogRead`, `delay` and `Serial` are part of the core itself.

The same install from the command line:

```bash
arduino-cli lib install "WebSockets" "DHT sensor library" "Adafruit Unified Sensor" PubSubClient
```

## Useful examples, library by library

Each row is **File → Examples → library → example**. The "after" column says which lab it builds on.

### WiFi (built in)

| Example | What it shows | After |
|---|---|---|
| `WiFiScan` | The full version of our Lab 2: encryption type and channel too | Lab 2 |
| `WiFiScanAsync` | Scan without freezing `loop()` | Lab 2 |
| `WiFiAccessPoint` | Hotspot + tiny web server written by hand, without the WebServer library | Lab 3 |
| `WiFiClientConnect` | Join Wi-Fi with a timeout and retries, not an endless `while` | Lab 6 |
| `WiFiClientStaticIP` | Give the ESP32 a fixed IP address on the router | Lab 6 |
| `WiFiMulti` | Remember several networks (home, college, phone hotspot) and join whichever is around | Lab 6 |
| `WiFiClientEvents` | Print every Wi-Fi event: connected, got IP, lost connection | Lab 6 |
| `WiFiUDPClient` | Send and receive UDP packets, the lighter cousin of TCP | Lab 10 |

### WebServer (built in)

| Example | What it shows | After |
|---|---|---|
| `HelloServer` | The smallest web server, plus a "404 not found" handler | Lab 3 |
| `AdvancedWebServer` | Serves a live SVG chart drawn by the ESP32 | Lab 3 |
| `PathArgServer` | URLs with values in them, like `/led/2/on` | Lab 3 |
| `HttpBasicAuth` | Protect your page with a username and password | Lab 3 |
| `WebUpdate` | Upload new firmware from the browser, no USB cable | Lab 7 |
| `FSBrowser` | Store HTML/CSS/JS files in the ESP32's flash instead of a C string | Lab 4 |

### WiFiClientSecure / NetworkClientSecure (built in)

| Example | What it shows | After |
|---|---|---|
| `WiFiClientSecure` | HTTPS with a real root certificate, the proper version of `setInsecure()` | Lab 8, 13 |
| `WiFiClientInsecure` | What `setInsecure()` does, and why it's only for testing | Lab 8 |
| `WiFiClientShowPeerCredentials` | Print the certificate the server sends you | Lab 13 |

### HTTPClient (built in)

| Example | What it shows | After |
|---|---|---|
| `BasicHttpClient` | Plain `http://` GET | Lab 9 |
| `BasicHttpsClient` | `https://` GET with a certificate check | Lab 9 |
| `Authorization` | Send a username and password with the request | Lab 8 |
| `ReuseConnection` | Keep one connection open for many requests: faster than reconnecting every time | Lab 9 |
| `StreamHttpClient` | Read a big response piece by piece, without running out of memory | Lab 9 |

### WebSockets by Markus Sattler

Pick the examples in the **esp32** folder. The `esp8266_pico` ones are for another chip.

| Example | What it shows | After |
|---|---|---|
| `esp32 → WebSocketServer` | A WebSocket server with every event printed (connect, text, binary, disconnect) | Lab 4 |
| `esp32 → WebSocketClient` | Plain `ws://` client | Lab 10 |
| `esp32 → WebSocketClientSSL` | `wss://` client, like Lab 10 | Lab 10 |
| `esp32 → WebSocketClientSSLBundle` | `wss://` with a certificate check, using the core's built-in certificate list | Lab 10, 13 |
| `esp32 → WebSocketClientSocketIOack` | Talk to a Socket.IO server (popular with Node.js apps) | Lab 10 |

### PubSubClient by Nick O'Leary

| Example | What it shows | After |
|---|---|---|
| `mqtt_esp8266` | Publish + subscribe + reconnect, almost exactly our Lab 12. For the ESP32, change `#include <ESP8266WiFi.h>` to `#include <WiFi.h>` | Lab 12 |
| `mqtt_auth` | Connect with a username and password | Lab 13 |
| `mqtt_reconnect_nonblocking` | Reconnect without blocking `loop()`, so the LED keeps working while the broker is down | Lab 12 |
| `mqtt_publish_in_callback` | Publish from inside the message callback, like our `led/state` reply | Lab 12 |
| `mqtt_large_message` | Send a big message in pieces (`beginPublish`, `write`, `endPublish`) instead of one string | Lab 11 |

These examples are written for other boards: `mqtt_auth`, `mqtt_reconnect_nonblocking` and `mqtt_publish_in_callback` (and `mqtt_basic`) use an Ethernet shield, `mqtt_esp8266` and `mqtt_large_message` use the ESP8266. To run one on the ESP32, swap their network part for Lab 11's (`#include <WiFi.h>`, `WiFiClient net;`, the `WiFi.begin` loop) and keep their MQTT part.

### DHT sensor library by Adafruit

| Example | What it shows | After |
|---|---|---|
| `DHTtester` | Temperature, humidity and the **heat index** ("feels like"). Set `DHTPIN 4` and `DHTTYPE DHT11` | Lab 8 |
| `DHT_Unified_Sensor` | The same through Adafruit's common sensor interface, with the sensor's limits printed | Lab 8 |

### ESP32 core extras worth trying

Not used in the labs, but great for the Day 2 projects. All under **File → Examples → (Examples for ESP32 Dev Module)**.

| Example | What it shows | Project idea |
|---|---|---|
| `ESP32 → AnalogRead` | Read a voltage on any ADC pin | Light, soil moisture, gas sensors |
| `ESP32 → Touch → TouchRead` | Use a bare wire or coin as a touch button (GPIO 4, 12 to 15, 27, 32, 33) | Touch switch, no button needed |
| `ESP32 → DeepSleep → TimerWakeUp` | Sleep for N seconds using almost no power, then wake up | Battery sensor that reports every 10 min |
| `ESP32 → Time → SimpleTime` | Get the real date and time from the internet (NTP) | Timestamps, alarms, schedules |
| `ESP32 → GPIO → GPIOInterrupt` | React to a button instantly, without checking it in `loop()` | Door sensor, counter |
| `ESP32 → Camera → CameraWebServer` | The classic ESP32-CAM live video page (choose your camera model at the top) | Camera demo, security cam |
| `Preferences → StartCounter` | Save values in flash that survive a reset or power cut | Remember Wi-Fi settings, counters |
| `ESPmDNS → mDNS_Web_Server` | Open `http://esp32.local` instead of typing an IP address | Any web-server project |
| `DNSServer → CaptivePortal` | Phones open your page automatically when they join the hotspot | Setup page, offline kiosk |
| `ArduinoOTA → BasicOTA` | Upload new code over Wi-Fi from the Arduino IDE | Boards mounted where USB can't reach |
| `ESP_NOW → ESP_NOW_Broadcast_Master` / `_Slave` | ESP32 to ESP32 messages without any router | Remote control, sensor network |
| `BLE → Server`, `BLE → Scan` | Bluetooth Low Energy: talk to phone apps, find nearby devices | Phone-controlled gadget, attendance by BLE |
| `Ticker → Blinker` | Run a function every N ms without `delay()` | Blink while doing other work |
| `TFLiteMicro → hello_world` | A real TensorFlow Lite model (a sine wave predictor) running on the ESP32 | After Lab 15: the "professional" TinyML route |

## Reading an example

1. Open it from **File → Examples**. The IDE opens a copy, so you can't break the original.
2. Look at the top for `#define` or `const char*` lines with Wi-Fi names, pins or addresses. Change them.
3. Read `setup()` and `loop()` first, then the functions they call.
4. Upload, open the Serial Monitor at the baud rate in `Serial.begin(...)`, often 115200.
5. **Save As** into your own folder before you change it a lot.
