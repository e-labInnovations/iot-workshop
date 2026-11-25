# Firmware

Arduino sketches, one per lab. Open the `.ino` inside each folder with Arduino IDE 2.

| Sketch | Lab | Talks to | Needs |
|---|---|---|---|
| `lab1_hello_esp32` | 1: blink + chip info | nothing | nothing |
| `lab2_sensors` | 2: DHT11, LDR, button | nothing | DHT sensor library |
| `lab3_wifi` | 3: Wi-Fi scan + connect | Wi-Fi | Wi-Fi details |
| `lab4_http_post` | 4: POST sensor JSON to Node-RED, LED from the reply | `https://<app>.onrender.com/api/sensors` | DHT, Node-RED URL |
| `lab5_mqtt_publish` | 5: publish sensor JSON over MQTT | `broker.emqx.io:1883`, no TLS | PubSubClient, DHT |
| `lab6_two_way_control` | 6: sensors up, LED commands down, LWT | `broker.emqx.io:1883`, no TLS | PubSubClient, DHT |
| `lab6_two_way_control` | 7: same sketch, secured | Your EMQX Serverless, `8883` TLS + login | EMQX details |

**Board:** Tools → Board → esp32 → *ESP32 Dev Module* (esp32 core by Espressif, 3.x).
**Libraries:** *PubSubClient* by Nick O'Leary, *DHT sensor library* by Adafruit (+ *Adafruit Unified Sensor*).

Edit only the `EDIT ME` block at the top of each sketch.

## The three stages

| Setting | Lab 4: HTTP | Labs 5 + 6: MQTT | Lab 7: MQTT + TLS | Pi backup |
|---|---|---|---|---|
| Address | `NODE_RED_URL` = `https://<app>.onrender.com` | `MQTT_HOST` = `broker.emqx.io` | `xxxx.….emqxsl.com` | Pi IP, e.g. `192.168.0.10` |
| Port | 443 (in the URL) | `1883` | `8883` | `1883` |
| Encryption | HTTPS, server not verified (`HTTPS_CHECK 0`) | none (`USE_TLS 0`) | TLS, server verified (`USE_TLS 1`) | none |
| Login | none | none (`MQTT_USER ""`) | `MQTT_USER` / `MQTT_PASS` | none |

Render only serves HTTPS, so even Lab 4 is encrypted. What it lacks is a check that the server is really yours, and any login. Labs 5 and 6 use no encryption at all, on purpose: subscribe to `ws/#` on the projector and everyone's data scrolls past. Lab 7 fixes both.

The public broker is shared with the whole internet. Keep `GROUP_ID` unique (e.g. `mec-g01`) if `g01` is already busy.

## Certificates

- `ca_cert.h` (Labs 5 to 7) holds the EMQX root CA (DigiCert Global Root G2, valid until 2038). EMQX Serverless and `broker.emqx.io:8883` both chain to it. It's a public certificate, identical to `emqxsl-ca.crt` from the EMQX console.
- `render_ca.h` (Lab 4, only with `HTTPS_CHECK 1`) holds the roots Render's certificates chain to: GTS Root R4 (today's chain), GTS Root R1 and ISRG Root X1 (in case Render changes issuer).

`TLS_INSECURE 1` skips the certificate check. Use it only to tell a certificate problem from a network problem.

## Build from the command line

```bash
arduino-cli lib install PubSubClient "DHT sensor library" "Adafruit Unified Sensor"
arduino-cli compile --fqbn esp32:esp32:esp32 firmware/lab6_two_way_control
arduino-cli upload  --fqbn esp32:esp32:esp32 -p /dev/ttyUSB0 firmware/lab6_two_way_control
```
