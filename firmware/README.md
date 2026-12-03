# Firmware

Small sketches, one per lab. Each one adds a single new idea to the one before. Open the `.ino` inside each folder with Arduino IDE 2 and change only the `#define` lines at the top.

**Line-by-line explanations of every sketch:** [Code explained](https://utils.elabins.com/iot-workshop/docs/code/) ([source](../docs/code/)).

| Sketch | Lab | New idea | Talks to |
|---|---|---|---|
| `lab01_blink` | 1 | `setup()`, `loop()`, `digitalWrite`, `delay` | nothing |
| `lab02_wifi_scan` | 2 | Wi-Fi radio, signal strength (RSSI) | the air |
| `lab03_ap_webserver` | 3 | ESP32 makes its own Wi-Fi (access point), web page with ON/OFF links | your phone, `http://192.168.4.1` |
| `lab04_ap_websocket` | 4 | WebSocket: the page stays open, every phone updates instantly | your phone, `ws://192.168.4.1:81` |
| `lab05_dht_graph` | 5 | First sensor: DHT11 + WebSocket: live temperature/humidity graph, drawn by the phone, no internet | your phone, `http://192.168.4.1` |
| `lab06_station` | 6 | Join an existing Wi-Fi (station), get an IP address | workshop router |
| `lab07_station_ap` | 7 | Station + access point at the same time, same web page on both | router and phone |
| `lab08_http_post` | 8 | Send sensor JSON to Node-RED: `POST /api/sensors` | `https://<app>.onrender.com` |
| `lab09_http_led_poll` | 9 | Ask Node-RED for the LED state every 5 s: `GET /api/led` | `https://<app>.onrender.com` |
| `lab10_nodered_websocket` | 10 | One open WebSocket to Node-RED: sensors up, LED down, no polling | `wss://<app>.onrender.com/ws/esp32` |
| `lab11_mqtt_publish` | 11 | MQTT publish | `broker.emqx.io:1883` (public, no TLS) |
| `lab12_mqtt_pubsub` | 12 | MQTT subscribe: LED commands, report the real state back | `broker.emqx.io:1883` (public, no TLS) |
| `lab13_mqtt_tls` | 13 | TLS + certificate check + username/password (changes marked `NEW`) | your EMQX Serverless, `8883` |
| (Lab 12 or 13) | 14 | AI in the cloud: a dashboard chat that can switch the LED. No new sketch: it's all in Node-RED's **AI** tab | Groq, through Node-RED |
| `lab15_tinyml_collect` | 15 | TinyML: stream the light sensor to the trainer page, then upload the sketch it generates | the [TinyML Trainer](https://utils.elabins.com/iot-workshop/tinyml/), over USB |


**Node-RED flows:** Labs 8 to 13 each have a `nodered-flow.json` next to the sketch: a small flow with only what that lab's sketch uses, on its own tab, ready to import (Lab 14's is in `node-red/ai/`). Use either these or the starter flow, not both.

**Extras:** `extras/` holds 12 small ESP32 + Node-RED projects, each a sketch + `nodered-flow.json` (10 to 12 use a Telegram bot and the `node-red-contrib-telegrambot` palette), explained at [Extras](https://utils.elabins.com/iot-workshop/docs/code/extras/).

**Demo, not a lab:** `ai_cam_stream` streams an AI Thinker ESP32-CAM to Node-RED over `wss://` for the camera + AI demo (`node-red/camera-flow.json`).

Labs 8 to 13 feed the same dashboard in [`../node-red/starter-flow.json`](../node-red/starter-flow.json): HTTP endpoints, a WebSocket endpoint at `/ws/esp32`, and MQTT topics `ws/<group>/sensors`, `led/set`, `led/state`.

## Setup

**Board:** Tools → Board → esp32 → *ESP32 Dev Module* (esp32 core by Espressif, 3.x).

**Libraries** (Tools → Manage Libraries):

| Library | Needed from |
|---|---|
| *WebSockets* by Markus Sattler ([GitHub](https://github.com/Links2004/arduinoWebSockets)) | Lab 4 |
| *DHT sensor library* by Adafruit ([GitHub](https://github.com/adafruit/DHT-sensor-library)) + *Adafruit Unified Sensor* ([GitHub](https://github.com/adafruit/Adafruit_Sensor)) | Lab 5 |
| *PubSubClient* by Nick O'Leary ([GitHub](https://github.com/knolleary/pubsubclient)) | Lab 11 |

More about each library and its built-in examples: [Libraries and examples](../docs/code/libraries.md).

**Wiring:** on-board LED on GPIO 2 (nothing to wire). From Lab 5: DHT11 DATA → GPIO 4, VCC → 3V3, GND → GND.

## Notes

- The hotspot in Labs 3, 4, 5 and 7 is `ESP32-g01` / `12345678`. Change `g01` to your group so groups don't see each other's hotspots.
- Render only serves HTTPS, so Labs 8 to 10 are encrypted, but `setInsecure()` skips the certificate check. Lab 13 is the one that checks it properly.
- The public broker in Labs 11 and 12 is shared with the whole internet: anyone can subscribe to `ws/#` and read your data. That's the point of Lab 13.
- `ca_cert.h` (Lab 13) is the EMQX root CA, DigiCert Global Root G2, valid until 2038. Same as `emqxsl-ca.crt` from the EMQX console.

## Command line

```bash
arduino-cli lib install "WebSockets" "DHT sensor library" "Adafruit Unified Sensor" PubSubClient
arduino-cli compile --fqbn esp32:esp32:esp32 firmware/lab12_mqtt_pubsub
arduino-cli upload  --fqbn esp32:esp32:esp32 -p /dev/ttyUSB0 firmware/lab12_mqtt_pubsub
```
