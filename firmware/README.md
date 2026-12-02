# Firmware

Small sketches, one per lab. Each one adds a single new idea to the one before. Open the `.ino` inside each folder with Arduino IDE 2 and change only the `#define` lines at the top.

**Line-by-line explanations of every sketch:** [Code explained](https://utils.elabins.com/iot-workshop/docs/code/) ([source](../docs/code/)).

| Sketch | Lab | New idea | Talks to |
|---|---|---|---|
| `lab01_blink` | 1 | `setup()`, `loop()`, `digitalWrite`, `delay` | nothing |
| `lab02_wifi_scan` | 2 | Wi-Fi radio, signal strength (RSSI) | the air |
| `lab03_ap_webserver` | 3 | ESP32 makes its own Wi-Fi (access point), web page with ON/OFF links | your phone, `http://192.168.4.1` |
| `lab04_ap_websocket` | 4 | WebSocket: the page stays open, every phone updates instantly | your phone, `ws://192.168.4.1:81` |
| `lab04_1_dht_graph` | 4.1 (bonus) | DHT11 + WebSocket: live temperature/humidity graph, drawn by the phone, no internet | your phone, `http://192.168.4.1` |
| `lab05_station` | 5 | Join an existing Wi-Fi (station), get an IP address | workshop router |
| `lab06_station_ap` | 6 | Station + access point at the same time, same web page on both | router and phone |
| `lab07_http_post` | 7 | Send sensor JSON to Node-RED: `POST /api/sensors` | `https://<app>.onrender.com` |
| `lab08_http_led_poll` | 8 | Ask Node-RED for the LED state every 5 s: `GET /api/led` | `https://<app>.onrender.com` |
| `lab09_nodered_websocket` | 9 | One open WebSocket to Node-RED: sensors up, LED down, no polling | `wss://<app>.onrender.com/ws/esp32` |
| `lab10_mqtt_publish` | 10 | MQTT publish | `broker.emqx.io:1883` (public, no TLS) |
| `lab11_mqtt_pubsub` | 11 | MQTT subscribe: LED commands, report the real state back | `broker.emqx.io:1883` (public, no TLS) |
| `lab12_mqtt_tls` | 12 | TLS + certificate check + username/password (changes marked `NEW`) | your EMQX Serverless, `8883` |
| (Lab 11 or 12) | 13 | AI in the cloud: a dashboard chat that can switch the LED. No new sketch: it's all in Node-RED's **AI** tab | Groq, through Node-RED |
| `lab14_tinyml_collect` | 14 | TinyML: stream the light sensor to the trainer page, then upload the sketch it generates | the [TinyML Trainer](https://utils.elabins.com/iot-workshop/tinyml/), over USB |


**Demo, not a lab:** `ai_cam_stream` streams an AI Thinker ESP32-CAM to Node-RED over `wss://` for the camera + AI demo (`node-red/camera-flow.json`).

Labs 7 to 12 feed the same dashboard in [`../node-red/starter-flow.json`](../node-red/starter-flow.json): HTTP endpoints, a WebSocket endpoint at `/ws/esp32`, and MQTT topics `ws/<group>/sensors`, `led/set`, `led/state`.

## Setup

**Board:** Tools → Board → esp32 → *ESP32 Dev Module* (esp32 core by Espressif, 3.x).

**Libraries** (Tools → Manage Libraries):

| Library | Needed from |
|---|---|
| *WebSockets* by Markus Sattler ([GitHub](https://github.com/Links2004/arduinoWebSockets)) | Lab 4 |
| *DHT sensor library* by Adafruit ([GitHub](https://github.com/adafruit/DHT-sensor-library)) + *Adafruit Unified Sensor* ([GitHub](https://github.com/adafruit/Adafruit_Sensor)) | Lab 7 |
| *PubSubClient* by Nick O'Leary ([GitHub](https://github.com/knolleary/pubsubclient)) | Lab 10 |

More about each library and its built-in examples: [Libraries and examples](../docs/code/libraries.md).

**Wiring:** on-board LED on GPIO 2 (nothing to wire). From Lab 7: DHT11 DATA → GPIO 4, VCC → 3V3, GND → GND.

## Notes

- The hotspot in Labs 3, 4 and 6 is `ESP32-g01` / `12345678`. Change `g01` to your group so groups don't see each other's hotspots.
- Render only serves HTTPS, so Labs 7 to 9 are encrypted, but `setInsecure()` skips the certificate check. Lab 12 is the one that checks it properly.
- The public broker in Labs 10 and 11 is shared with the whole internet: anyone can subscribe to `ws/#` and read your data. That's the point of Lab 12.
- `ca_cert.h` (Lab 12) is the EMQX root CA, DigiCert Global Root G2, valid until 2038. Same as `emqxsl-ca.crt` from the EMQX console.

## Command line

```bash
arduino-cli lib install "WebSockets" "DHT sensor library" "Adafruit Unified Sensor" PubSubClient
arduino-cli compile --fqbn esp32:esp32:esp32 firmware/lab11_mqtt_pubsub
arduino-cli upload  --fqbn esp32:esp32:esp32 -p /dev/ttyUSB0 firmware/lab11_mqtt_pubsub
```
