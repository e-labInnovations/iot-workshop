# Firmware

Arduino sketches, one per lab. Open the `.ino` inside each folder with Arduino IDE 2.

| Sketch | Lab | Needs |
|---|---|---|
| `lab1_hello_esp32` | 1: blink + chip info | nothing |
| `lab2_sensors` | 2: DHT11, LDR, button | DHT sensor library |
| `lab3_wifi` | 3: Wi-Fi scan + connect | Wi-Fi details |
| `lab4_mqtt_publish` | 4: publish sensor JSON to EMQX | PubSubClient, DHT, EMQX details |
| `lab6_two_way_control` | 6: sensors up, LED commands down, LWT | PubSubClient, DHT, EMQX details |

Lab 5 is Node-RED only (see [`../node-red`](../node-red)).

**Board:** Tools → Board → esp32 → *ESP32 Dev Module* (esp32 core by Espressif, 3.x).
**Libraries:** *PubSubClient* by Nick O'Leary, *DHT sensor library* by Adafruit (+ *Adafruit Unified Sensor*).

Edit only the `EDIT ME` block at the top of each sketch. Settings:

| Setting | EMQX Serverless | Pi backup |
|---|---|---|
| `MQTT_HOST` | `xxxx.….emqxsl.com` | Pi IP, e.g. `192.168.0.10` |
| `MQTT_PORT` | `8883` | `1883` |
| `USE_TLS` | `1` | `0` |
| `TLS_INSECURE` | `0` (set `1` only to debug certificate problems) | ignored |

`ca_cert.h` holds the EMQX Serverless root CA (DigiCert Global Root G2, valid until 2038). It's a public certificate, identical to `emqxsl-ca.crt` from the EMQX console.

Build from the command line:

```bash
arduino-cli lib install PubSubClient "DHT sensor library" "Adafruit Unified Sensor"
arduino-cli compile --fqbn esp32:esp32:esp32 firmware/lab6_two_way_control
arduino-cli upload  --fqbn esp32:esp32:esp32 -p /dev/ttyUSB0 firmware/lab6_two_way_control
```
