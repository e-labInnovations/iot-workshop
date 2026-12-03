# Lab 13 code: Secure it (MQTT over TLS + login)

[← All sketches](./) · [Lab 13 steps](../lab-guide.md#lab-13-secure-it-tls-and-a-login-30-min) · [Source: `firmware/lab13_mqtt_tls`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab13_mqtt_tls/lab13_mqtt_tls.ino) · [Next: Lab 14 →](lab14.md)

**What it does:** exactly what [Lab 12](lab12.md) does (sensors up, LED commands down, LED state back), but now:

1. the connection is **encrypted** (TLS), so nobody on the network can read it,
2. the ESP32 **checks the broker's certificate**, so it can't be tricked into talking to a fake broker,
3. it **logs in** with a username and password, so strangers can't publish to your LED.

**New ideas:** TLS, root certificates, `WiFiClientSecure`, port 8883, MQTT username/password.

## How it's connected

<div class="ns-doc" data-story="lab13"></div>

## What changed from Lab 12

Only a handful of lines are new. Everything else is identical, which shows how little code security costs. The sketch marks them with `// NEW`.

| Line | Lab 12 | Lab 13 | Why |
|---|---|---|---|
| include | (none) | `#include <WiFiClientSecure.h>` | The encrypted connection type |
| include | (none) | `#include "ca_cert.h"` | The broker's root certificate |
| setting | `"broker.emqx.io"` | `#define MQTT_HOST "xxxxxxxx...emqxsl.com"` | Your own private broker instead of the public one |
| setting | (none) | `#define MQTT_USER`, `#define MQTT_PASS` | The login you created in EMQX |
| object | `WiFiClient net;` | `WiFiClientSecure net;` | Plain TCP becomes TLS-encrypted TCP |
| connect | `mqtt.connect(clientId)` | `mqtt.connect(clientId, MQTT_USER, MQTT_PASS)` | Send the login |
| setup | (none) | `net.setCACert(EMQX_CA_CERT);` | Check the broker's certificate |
| setup | port `1883` | port `8883` | 8883 is the standard port for MQTT over TLS |

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | ESP32 core (built in) | Join the workshop Wi-Fi. |
| `<WiFiClientSecure.h>` | ESP32 core (built in) | A TCP connection wrapped in TLS: encrypts everything and checks certificates. Same functions as `WiFiClient`, so PubSubClient can use it without knowing the difference. |
| `<PubSubClient.h>` | Install: *PubSubClient* by Nick O'Leary | MQTT: connect, publish, subscribe. |
| `<DHT.h>` | Install: *DHT sensor library* by Adafruit | Reads the DHT11 sensor. |
| `"ca_cert.h"` | A file in this sketch's folder | Holds the root certificate as text. Quotes (not `<>`) mean "look next to the sketch". |

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |
| WiFiClientSecure | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/NetworkClientSecure](https://github.com/espressif/arduino-esp32/tree/master/libraries/NetworkClientSecure) |
| PubSubClient | Nick O'Leary | Library Manager: search `PubSubClient`, pick the one *by Nick O'Leary* | 2.8 | [knolleary/pubsubclient](https://github.com/knolleary/pubsubclient) |
| DHT sensor library | Adafruit | Library Manager: search `DHT sensor library` | 1.4.7 | [adafruit/DHT-sensor-library](https://github.com/adafruit/DHT-sensor-library) |
| Adafruit Unified Sensor | Adafruit | Installed with the DHT library: click **Install all** | 1.1.15 | [adafruit/Adafruit_Sensor](https://github.com/adafruit/Adafruit_Sensor) |
| `ca_cert.h` (in the sketch folder) | this workshop | Nothing to install: it sits next to the `.ino` | - | [firmware/lab13_mqtt_tls/ca_cert.h](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab13_mqtt_tls/ca_cert.h) |

<!-- libs:end -->

## The whole sketch

```cpp
// Lab 13: Lab 12, made secure: TLS encryption + username/password
//
// Broker: your own EMQX Serverless deployment, port 8883 (TLS only)
// Everything that changed from Lab 12 is marked NEW.
//   publishes   ws/<group>/sensors     every 5 s
//   subscribes  ws/<group>/led/set     ON / OFF from the dashboard
//   publishes   ws/<group>/led/state   the LED's real state, so the switch moves
//
// Libraries: "PubSubClient" by Nick O'Leary, "DHT sensor library" by Adafruit

#include <WiFi.h>
#include <WiFiClientSecure.h>   // NEW
#include <PubSubClient.h>
#include <DHT.h>
#include "ca_cert.h"            // NEW: EMQX root certificate

#define WIFI_SSID    "IoT-Workshop"
#define WIFI_PASS    "change-me"
#define MQTT_HOST    "xxxxxxxx.ala.asia-southeast1.emqxsl.com"   // NEW: EMQX Overview page
#define MQTT_USER    "esp32"                                     // NEW: EMQX Authentication
#define MQTT_PASS    "change-me"
#define TOPIC_DATA   "ws/g01/sensors"      // change g01 to your group
#define TOPIC_SET    "ws/g01/led/set"
#define TOPIC_STATE  "ws/g01/led/state"
#define LED_PIN      2

DHT dht(4, DHT11);
WiFiClientSecure net;    // NEW: encrypted connection
PubSubClient mqtt(net);
unsigned long lastSend = 0;

// Called when a message arrives on a subscribed topic
void onMessage(char* topic, byte* payload, unsigned int length) {
  String msg = "";
  for (int i = 0; i < length; i++) msg += (char)payload[i];
  Serial.println("Received " + msg);

  if (msg == "ON") digitalWrite(LED_PIN, HIGH);
  if (msg == "OFF") digitalWrite(LED_PIN, LOW);
  mqtt.publish(TOPIC_STATE, msg.c_str(), true);   // retained: last state is kept
}

void connectMqtt() {
  while (!mqtt.connected()) {
    Serial.print("MQTT connecting... ");
    String clientId = "esp32-" + String(random(100000));
    if (mqtt.connect(clientId.c_str(), MQTT_USER, MQTT_PASS)) {   // NEW: login
      Serial.println("connected");
      mqtt.subscribe(TOPIC_SET);
    } else {
      Serial.print("failed, state ");
      Serial.println(mqtt.state());
      delay(2000);
    }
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

  net.setCACert(EMQX_CA_CERT);       // NEW: check we really talk to our broker
  mqtt.setServer(MQTT_HOST, 8883);    // NEW: TLS port
  mqtt.setCallback(onMessage);
}

void loop() {
  connectMqtt();
  mqtt.loop();      // must run often: this is where messages arrive

  if (millis() - lastSend > 5000) {
    lastSend = millis();
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    if (!isnan(t) && !isnan(h)) {
      String json = "{\"temperature\":" + String(t) + ",\"humidity\":" + String(h) + "}";
      mqtt.publish(TOPIC_DATA, json.c_str());
      Serial.println("Published " + json);
    }
  }
}
```

## The second file: `ca_cert.h`

```cpp
// Root CA for EMQX Serverless (DigiCert Global Root G2, valid until 2038-01-15).
// Same file as "emqxsl-ca.crt" on your deployment's Overview page
// (https://assets.emqx.com/data/emqxsl-ca.crt). Public certificate, safe to commit.
#pragma once

static const char EMQX_CA_CERT[] PROGMEM = R"EOF(
-----BEGIN CERTIFICATE-----
MIIDjjCCAnagAwIBAgIQAzrx5qcRqaC7KGSxHQn65TANBgkqhkiG9w0BAQsFADBh
...
-----END CERTIFICATE-----
)EOF";
```

**What is a root certificate?** When the ESP32 connects, the broker shows a certificate: "I am `xxxxxxxx.emqxsl.com`, and DigiCert vouches for me." A certificate is only worth something if you trust whoever signed it. The **root CA** (Certificate Authority) certificate is the one we decide to trust in advance. Here it is **DigiCert Global Root G2**, the authority that signs EMQX Serverless certificates; it is valid until 15 January 2038. With it, the ESP32 can check the broker's certificate chain and refuse anything not signed by DigiCert, such as an attacker pretending to be your broker.

It's a **public** certificate (everyone gets the same one), so it is safe to put on GitHub. Your password is the secret, not this.

- `#pragma once`: "include this file only once, even if two files ask for it". Prevents "defined twice" errors.
- `static const char EMQX_CA_CERT[]`: a fixed piece of text named `EMQX_CA_CERT`. `const` = never changes; `static` = only visible in this sketch.
- `PROGMEM`: "keep this in flash memory, not RAM". On the ESP32 constant data already lives in flash, so it's mostly a habit carried over from small Arduinos; it does no harm.
- `R"EOF( ... )EOF"`: a raw string, like the web pages in Lab 3. The certificate's many lines are copied in exactly as they are. `EOF` is just the marker word.

## Line by line

The lines that are the same as Lab 12 are explained in detail on the [Lab 12 page](lab12.md); here each gets a short note, and the new lines get the full story.

### Comments and libraries

```cpp
// Lab 13: Lab 12, made secure: TLS encryption + username/password
// ...
```

Summary comment: your own broker, port 8883, the three topics.

```cpp
#include <WiFi.h>
#include <WiFiClientSecure.h>   // NEW
```

Wi-Fi as before, plus **`WiFiClientSecure`**: a connection that does the TLS handshake (agree on encryption keys, check the certificate) and then encrypts every byte in both directions.

```cpp
#include <PubSubClient.h>
#include <DHT.h>
#include "ca_cert.h"            // NEW: EMQX root certificate
```

MQTT and the sensor as before, plus our certificate file. After this line the name `EMQX_CA_CERT` exists in the sketch.

### Settings

```cpp
#define WIFI_SSID    "IoT-Workshop"
#define WIFI_PASS    "change-me"
```

Wi-Fi name and password.

```cpp
#define MQTT_HOST    "xxxxxxxx.ala.asia-southeast1.emqxsl.com"   // NEW: EMQX Overview page
```

The address of **your** EMQX Serverless deployment. Copy it from the deployment's Overview page in the EMQX console. Just the host name: no `mqtts://`, no port. It must match the name in the broker's certificate, which is another thing TLS checks.

```cpp
#define MQTT_USER    "esp32"                                     // NEW: EMQX Authentication
#define MQTT_PASS    "change-me"
```

The username and password you created under **Access Control → Authentication** in EMQX. Over plain MQTT (port 1883) these would travel as readable text; that's why a login only makes sense together with TLS.

```cpp
#define TOPIC_DATA   "ws/g01/sensors"      // change g01 to your group
#define TOPIC_SET    "ws/g01/led/set"
#define TOPIC_STATE  "ws/g01/led/state"
#define LED_PIN      2
```

Same topics and LED as Lab 12. On a private broker no other group can see them, but keeping the same names means the Node-RED flow doesn't change.

### Objects

```cpp
DHT dht(4, DHT11);
```

DHT11 on GPIO 4.

```cpp
WiFiClientSecure net;    // NEW: encrypted connection
```

The one-word change that adds encryption: `WiFiClient` becomes `WiFiClientSecure`.

```cpp
PubSubClient mqtt(net);
unsigned long lastSend = 0;
```

The MQTT client, now sending through the secure connection. PubSubClient itself is unchanged; it just writes bytes, and `net` encrypts them. `lastSend` is the 5-second timer, as in Lab 12.

### The callback: `onMessage()`

```cpp
void onMessage(char* topic, byte* payload, unsigned int length) {
  String msg = "";
  for (int i = 0; i < length; i++) msg += (char)payload[i];
  Serial.println("Received " + msg);

  if (msg == "ON") digitalWrite(LED_PIN, HIGH);
  if (msg == "OFF") digitalWrite(LED_PIN, LOW);
  mqtt.publish(TOPIC_STATE, msg.c_str(), true);   // retained: last state is kept
}
```

Unchanged from Lab 12: build the text from the bytes, switch the LED, publish the real state as a retained message.

### `connectMqtt()`

```cpp
void connectMqtt() {
  while (!mqtt.connected()) {
    Serial.print("MQTT connecting... ");
    String clientId = "esp32-" + String(random(100000));
```

Same as Lab 12: retry until connected, with a random client ID.

```cpp
    if (mqtt.connect(clientId.c_str(), MQTT_USER, MQTT_PASS)) {   // NEW: login
```

The `connect` function has a version that takes a username and password. They are sent inside the MQTT CONNECT packet, which now travels **inside** the encrypted TLS tunnel, so nobody can sniff them.

```cpp
      Serial.println("connected");
      mqtt.subscribe(TOPIC_SET);
    } else {
      Serial.print("failed, state ");
      Serial.println(mqtt.state());
      delay(2000);
    }
  }
}
```

Subscribe after every (re)connect, or print the failure code and retry in 2 s. The codes matter more now, because there are more ways to fail:

| `state` | Meaning | Usual cause |
|---|---|---|
| `-2` | Couldn't connect at all | Wrong `MQTT_HOST`, port, no internet, or the **TLS check failed** (wrong certificate, or the board's clock/cert mismatch) |
| `-4` | Broker didn't answer in time | Slow network |
| `4` | Bad username or password | Typo in `MQTT_USER` / `MQTT_PASS`, or the user wasn't created in EMQX |
| `5` | Not authorised | The user exists but an EMQX rule forbids it |

### `setup()`

```cpp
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
```

Same as Lab 12: Serial, LED pin, sensor, Wi-Fi.

```cpp
  net.setCACert(EMQX_CA_CERT);       // NEW: check we really talk to our broker
```

Give the secure connection the root certificate to trust. From now on the TLS handshake only succeeds if the broker's certificate chain leads back to DigiCert Global Root G2.

Compare with **`setInsecure()`** used in Labs 8 to 10: that also encrypts, but accepts **any** certificate. Encrypted, yes, but you could be talking to an impostor. `setCACert` is the proper way: encrypted **and** verified.

```cpp
  mqtt.setServer(MQTT_HOST, 8883);    // NEW: TLS port
```

Your broker, port **8883**: the standard port for MQTT over TLS (1883 is plain MQTT). EMQX Serverless only accepts TLS connections.

```cpp
  mqtt.setCallback(onMessage);
}
```

Register the callback, as in Lab 12.

### `loop()`

```cpp
void loop() {
  connectMqtt();
  mqtt.loop();      // must run often: this is where messages arrive

  if (millis() - lastSend > 5000) {
    lastSend = millis();
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    if (!isnan(t) && !isnan(h)) {
      String json = "{\"temperature\":" + String(t) + ",\"humidity\":" + String(h) + "}";
      mqtt.publish(TOPIC_DATA, json.c_str());
      Serial.println("Published " + json);
    }
  }
}
```

Identical to Lab 12: stay connected, let `mqtt.loop()` deliver messages, and every 5 s publish a reading. The encryption happens underneath, inside `net`; `loop()` doesn't need to know.

## The Node-RED side

No new nodes. Every MQTT node in the flow shares one config node, **MQTT broker**, so you change only that one and the whole flow moves to your own secure broker. The flow looks exactly like Lab 12's:

![Node-RED flow for Lab 13 (same nodes as Lab 12)](img/nodered-lab12.png)

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `debug`, `comment`, `function`, `mqtt in`, `mqtt out` | Nothing to install | 4.1 |
| @flowfuse/node-red-dashboard | `ui-chart`, `ui-gauge`, `ui-switch`, `ui-text` | ☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard` | 1.38.0 |

<!-- palette:end -->

### Switch the MQTT broker config node

In the starter flow, **MQTT broker** is `broker.emqx.io`, port `1883`, no TLS (Labs 11 and 12). Change it like this ([node-red/README.md](https://github.com/e-labInnovations/iot-workshop/blob/main/node-red/README.md#stage-3-switch-to-your-own-broker)):

1. Double-click any MQTT node (for example **sensors**), then click the **pencil** next to *Server: MQTT broker*.
2. **Connection** tab:
   - **Server**: your deployment address from the EMQX Overview page, like `xxxxxxxx.ala.asia-southeast1.emqxsl.com` (no `mqtts://`).
   - **Port**: `8883`.
   - Tick **Use TLS**. In *TLS Configuration* choose **System CAs** (a `tls-config` node already in the flow).
3. **Security** tab: **Username** `nodered`, **Password**: the one you created for it in EMQX **Access Control → Authentication** ([group setup](../student-setup.md)).
4. **Update**, **Done**, **Deploy**.

Every MQTT node (on the **IoT Workshop** and **AI** tabs) reconnects through the new broker. Under each one the status should turn back to a green **connected**.

| Setting | Labs 11, 12 | Lab 13 | Why |
|---|---|---|---|
| Server | `broker.emqx.io` | your `...emqxsl.com` | your own private broker |
| Port | `1883` | `8883` | the standard port for MQTT over TLS |
| Use TLS | off | on, **System CAs** | encrypted; Node-RED checks the broker's certificate against Node.js's built-in trusted roots (which include the same DigiCert root the ESP32 has in `ca_cert.h`) |
| Username / password | none | `nodered` / yours | EMQX Serverless refuses anonymous clients |

The **System CAs** node (`tls-config`) has no files of its own and **Verify server certificate** ticked: it uses the list of trusted root certificates built into Node.js, which includes DigiCert Global Root G2, so nothing needs uploading.

Use a different username for Node-RED (`nodered`) and the ESP32 (`esp32`). Then EMQX's client list shows who is connected, and you can block one without breaking the other.

If the status stays at *connecting*: check the address has no `mqtts://` or port in it, that TLS is ticked, and the password. If your laptop's network blocks 8883, Node-RED on Render still works: it runs in the cloud, not on your laptop.

### Node-RED flow for just this lab

Saved next to the sketch: [`firmware/lab13_mqtt_tls/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab13_mqtt_tls/nodered-flow.json). It opens on its own tab, **Lab 13: MQTT over TLS**, with the dashboard and broker settings it needs. Import it (☰ → **Import** → select the file or paste it → **Import** → **Deploy**) **instead of** the starter flow, not as well: both use the same URLs and topics. Needs `@flowfuse/node-red-dashboard`. After importing, double-click any MQTT node and edit the broker: your deployment's address, and on the **Security** tab the username and password.

{% raw %}
```json
[
  {
    "id": "lab13_tab",
    "type": "tab",
    "label": "Lab 13: MQTT over TLS",
    "disabled": false,
    "info": "Lab 12's flow, with the broker switched to your EMQX Serverless (8883, TLS, login). Double-click any MQTT node, edit the broker: Server, then Security tab: username and password.",
    "env": []
  },
  {
    "id": "lab13_ws_c1",
    "type": "comment",
    "z": "lab13_tab",
    "name": "Stage 2 + 3) MQTT sensors: ESP32 -> broker -> here",
    "info": "Subscribes to ws/g01/sensors (JSON). The function splits it into one message per reading, with msg.topic as the series name for the chart. Stage 1 (HTTP) feeds the same function, so the dashboard works in every stage.",
    "x": 230,
    "y": 40,
    "wires": []
  },
  {
    "id": "lab13_ws_in_sensors",
    "type": "mqtt in",
    "z": "lab13_tab",
    "name": "sensors",
    "topic": "ws/g01/sensors",
    "qos": "1",
    "datatype": "json",
    "broker": "ws_broker",
    "nl": false,
    "rap": true,
    "rh": 0,
    "inputs": 0,
    "x": 130,
    "y": 100,
    "wires": [
      [
        "lab13_ws_fn_split",
        "lab13_ws_dbg_sensors"
      ]
    ]
  },
  {
    "id": "lab13_ws_dbg_sensors",
    "type": "debug",
    "z": "lab13_tab",
    "name": "raw sensor JSON",
    "active": true,
    "tosidebar": true,
    "console": false,
    "tostatus": false,
    "complete": "payload",
    "targetType": "msg",
    "statusVal": "",
    "statusType": "auto",
    "x": 380,
    "y": 60,
    "wires": []
  },
  {
    "id": "lab13_ws_fn_split",
    "type": "function",
    "z": "lab13_tab",
    "name": "split readings",
    "func": "const d = msg.payload;\n// one output per reading; null means the sensor failed (e.g. DHT not wired)\nconst out = (v, topic) => (v === null || v === undefined) ? null : { payload: v, topic };\nreturn [\n    out(d.temperature, \"Temperature\"),\n    out(d.humidity, \"Humidity\"),\n    out(d.light, \"Light\"),\n    out(d.rssi, \"RSSI\")\n];",
    "outputs": 4,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [
      "temperature",
      "humidity",
      "light",
      "rssi"
    ],
    "x": 370,
    "y": 140,
    "wires": [
      [
        "lab13_ws_g_temp",
        "lab13_ws_chart"
      ],
      [
        "lab13_ws_g_hum",
        "lab13_ws_chart"
      ],
      [
        "lab13_ws_g_light"
      ],
      [
        "lab13_ws_t_rssi"
      ]
    ]
  },
  {
    "id": "lab13_ws_g_temp",
    "type": "ui-gauge",
    "z": "lab13_tab",
    "name": "Temperature",
    "group": "ws_grp_live",
    "order": 1,
    "width": 2,
    "height": 3,
    "gtype": "gauge-half",
    "gstyle": "needle",
    "title": "Temperature",
    "units": "°C",
    "icon": "",
    "prefix": "",
    "suffix": "",
    "segments": [
      {
        "from": "0",
        "color": "#3b82f6"
      },
      {
        "from": "20",
        "color": "#22c55e"
      },
      {
        "from": "32",
        "color": "#f59e0b"
      },
      {
        "from": "40",
        "color": "#ef4444"
      }
    ],
    "min": 0,
    "max": 50,
    "sizeThickness": 16,
    "sizeGap": 4,
    "sizeKeyThickness": 8,
    "styleRounded": true,
    "styleGlow": false,
    "className": "",
    "x": 620,
    "y": 80,
    "wires": []
  },
  {
    "id": "lab13_ws_g_hum",
    "type": "ui-gauge",
    "z": "lab13_tab",
    "name": "Humidity",
    "group": "ws_grp_live",
    "order": 2,
    "width": 2,
    "height": 3,
    "gtype": "gauge-half",
    "gstyle": "needle",
    "title": "Humidity",
    "units": "%",
    "icon": "",
    "prefix": "",
    "suffix": "",
    "segments": [
      {
        "from": "0",
        "color": "#f59e0b"
      },
      {
        "from": "30",
        "color": "#22c55e"
      },
      {
        "from": "70",
        "color": "#3b82f6"
      }
    ],
    "min": 0,
    "max": 100,
    "sizeThickness": 16,
    "sizeGap": 4,
    "sizeKeyThickness": 8,
    "styleRounded": true,
    "styleGlow": false,
    "className": "",
    "x": 620,
    "y": 120,
    "wires": []
  },
  {
    "id": "lab13_ws_g_light",
    "type": "ui-gauge",
    "z": "lab13_tab",
    "name": "Light",
    "group": "ws_grp_live",
    "order": 3,
    "width": 2,
    "height": 3,
    "gtype": "gauge-34",
    "gstyle": "needle",
    "title": "Light",
    "units": "%",
    "icon": "",
    "prefix": "",
    "suffix": "",
    "segments": [
      {
        "from": "0",
        "color": "#334155"
      },
      {
        "from": "30",
        "color": "#a3a3a3"
      },
      {
        "from": "70",
        "color": "#facc15"
      }
    ],
    "min": 0,
    "max": 100,
    "sizeThickness": 16,
    "sizeGap": 4,
    "sizeKeyThickness": 8,
    "styleRounded": true,
    "styleGlow": false,
    "className": "",
    "x": 610,
    "y": 160,
    "wires": []
  },
  {
    "id": "lab13_ws_chart",
    "type": "ui-chart",
    "z": "lab13_tab",
    "group": "ws_grp_hist",
    "name": "history",
    "label": "Temperature & humidity",
    "order": 1,
    "chartType": "line",
    "category": "topic",
    "categoryType": "msg",
    "xAxisLabel": "",
    "xAxisProperty": "",
    "xAxisPropertyType": "timestamp",
    "xAxisType": "time",
    "xAxisFormat": "",
    "xAxisFormatType": "auto",
    "xmin": "",
    "xmax": "",
    "yAxisLabel": "",
    "yAxisProperty": "payload",
    "yAxisPropertyType": "msg",
    "ymin": "",
    "ymax": "",
    "bins": 10,
    "action": "append",
    "stackSeries": false,
    "pointShape": "circle",
    "pointRadius": 3,
    "showLegend": true,
    "removeOlder": 1,
    "removeOlderUnit": "3600",
    "removeOlderPoints": "",
    "colors": [
      "#ef4444",
      "#3b82f6",
      "#22c55e",
      "#f59e0b",
      "#a855f7",
      "#14b8a6",
      "#ec4899",
      "#64748b",
      "#0ea5e9"
    ],
    "textColor": [
      "#666666"
    ],
    "textColorDefault": true,
    "gridColor": [
      "#e5e5e5"
    ],
    "gridColorDefault": true,
    "width": 9,
    "height": 5,
    "className": "",
    "interpolation": "linear",
    "x": 610,
    "y": 200,
    "wires": [
      []
    ]
  },
  {
    "id": "lab13_ws_c2",
    "type": "comment",
    "z": "lab13_tab",
    "name": "MQTT device status + control (two-way)",
    "info": "The switch is 'decoupled': it shows the state the ESP32 REPORTS on led/state, not just what you clicked. Clicking it publishes ON/OFF to led/set.",
    "x": 210,
    "y": 280,
    "wires": []
  },
  {
    "id": "lab13_ws_in_status",
    "type": "mqtt in",
    "z": "lab13_tab",
    "name": "status",
    "topic": "ws/g01/status",
    "qos": "1",
    "datatype": "utf8",
    "broker": "ws_broker",
    "nl": false,
    "rap": true,
    "rh": 0,
    "inputs": 0,
    "x": 130,
    "y": 340,
    "wires": [
      [
        "lab13_ws_t_status"
      ]
    ]
  },
  {
    "id": "lab13_ws_t_status",
    "type": "ui-text",
    "z": "lab13_tab",
    "group": "ws_grp_ctrl",
    "order": 1,
    "width": 0,
    "height": 0,
    "name": "Device",
    "label": "Device",
    "format": "{{msg.payload}}",
    "layout": "row-spread",
    "style": false,
    "font": "",
    "fontSize": 16,
    "color": "#334155",
    "wrapText": false,
    "className": "",
    "x": 360,
    "y": 340,
    "wires": []
  },
  {
    "id": "lab13_ws_t_rssi",
    "type": "ui-text",
    "z": "lab13_tab",
    "group": "ws_grp_ctrl",
    "order": 3,
    "width": 0,
    "height": 0,
    "name": "Wi-Fi RSSI (dBm)",
    "label": "Wi-Fi RSSI (dBm)",
    "format": "{{msg.payload}}",
    "layout": "row-spread",
    "style": false,
    "font": "",
    "fontSize": 16,
    "color": "#334155",
    "wrapText": false,
    "className": "",
    "x": 620,
    "y": 240,
    "wires": []
  },
  {
    "id": "lab13_ws_in_ledstate",
    "type": "mqtt in",
    "z": "lab13_tab",
    "name": "led/state",
    "topic": "ws/g01/led/state",
    "qos": "1",
    "datatype": "utf8",
    "broker": "ws_broker",
    "nl": false,
    "rap": true,
    "rh": 0,
    "inputs": 0,
    "x": 140,
    "y": 400,
    "wires": [
      [
        "lab13_ws_sw_led"
      ]
    ]
  },
  {
    "id": "lab13_ws_sw_led",
    "type": "ui-switch",
    "z": "lab13_tab",
    "name": "LED",
    "label": "LED",
    "group": "ws_grp_ctrl",
    "order": 2,
    "width": 0,
    "height": 0,
    "passthru": false,
    "decouple": true,
    "topic": "topic",
    "topicType": "msg",
    "style": "",
    "className": "",
    "layout": "row-spread",
    "clickableArea": "switch",
    "onvalue": "ON",
    "onvalueType": "str",
    "onicon": "",
    "oncolor": "",
    "offvalue": "OFF",
    "offvalueType": "str",
    "officon": "",
    "offcolor": "",
    "x": 350,
    "y": 400,
    "wires": [
      [
        "lab13_ws_out_ledset"
      ]
    ]
  },
  {
    "id": "lab13_ws_out_ledset",
    "type": "mqtt out",
    "z": "lab13_tab",
    "name": "led/set",
    "topic": "ws/g01/led/set",
    "qos": "1",
    "retain": "false",
    "respTopic": "",
    "contentType": "",
    "userProps": "",
    "correl": "",
    "expiry": "",
    "broker": "ws_broker",
    "x": 540,
    "y": 400,
    "wires": []
  },
  {
    "id": "ws_broker",
    "type": "mqtt-broker",
    "name": "MQTT broker",
    "broker": "xxxxxxxx.ala.asia-southeast1.emqxsl.com",
    "port": "8883",
    "tls": "ws_tls",
    "clientid": "",
    "autoConnect": true,
    "usetls": true,
    "protocolVersion": "4",
    "keepalive": "60",
    "cleansession": true,
    "autoUnsubscribe": true,
    "birthTopic": "",
    "birthQos": "0",
    "birthRetain": "false",
    "birthPayload": "",
    "birthMsg": {},
    "closeTopic": "",
    "closeQos": "0",
    "closeRetain": "false",
    "closePayload": "",
    "closeMsg": {},
    "willTopic": "",
    "willQos": "0",
    "willRetain": "false",
    "willPayload": "",
    "willMsg": {},
    "userProps": "",
    "sessionExpiry": ""
  },
  {
    "id": "ws_grp_ctrl",
    "type": "ui-group",
    "name": "Control",
    "page": "ws_ui_page",
    "width": "3",
    "height": "1",
    "order": 2,
    "showTitle": true,
    "className": "",
    "visible": "true",
    "disabled": "false",
    "groupType": "default"
  },
  {
    "id": "ws_grp_hist",
    "type": "ui-group",
    "name": "History (last hour)",
    "page": "ws_ui_page",
    "width": "9",
    "height": "1",
    "order": 3,
    "showTitle": true,
    "className": "",
    "visible": "true",
    "disabled": "false",
    "groupType": "default"
  },
  {
    "id": "ws_grp_live",
    "type": "ui-group",
    "name": "Live sensors",
    "page": "ws_ui_page",
    "width": "6",
    "height": "1",
    "order": 1,
    "showTitle": true,
    "className": "",
    "visible": "true",
    "disabled": "false",
    "groupType": "default"
  },
  {
    "id": "ws_ui_base",
    "type": "ui-base",
    "name": "IoT Workshop",
    "path": "/dashboard",
    "appIcon": "",
    "includeClientData": true,
    "acceptsClientConfig": [
      "ui-notification",
      "ui-control"
    ],
    "showPathInSidebar": false,
    "headerContent": "page",
    "navigationStyle": "default",
    "titleBarStyle": "default"
  },
  {
    "id": "ws_ui_page",
    "type": "ui-page",
    "name": "My IoT Device",
    "ui": "ws_ui_base",
    "path": "/home",
    "icon": "chip",
    "layout": "grid",
    "theme": "ws_ui_theme",
    "breakpoints": [
      {
        "name": "Default",
        "px": "0",
        "cols": "3"
      },
      {
        "name": "Tablet",
        "px": "576",
        "cols": "6"
      },
      {
        "name": "Small Desktop",
        "px": "768",
        "cols": "9"
      },
      {
        "name": "Desktop",
        "px": "1024",
        "cols": "12"
      }
    ],
    "order": 1,
    "className": "",
    "visible": "true",
    "disabled": "false"
  },
  {
    "id": "ws_ui_theme",
    "type": "ui-theme",
    "name": "Workshop",
    "colors": {
      "surface": "#0f766e",
      "primary": "#0f766e",
      "bgPage": "#f1f5f9",
      "groupBg": "#ffffff",
      "groupOutline": "#e2e8f0"
    },
    "sizes": {
      "density": "default",
      "pagePadding": "12px",
      "groupGap": "12px",
      "groupBorderRadius": "8px",
      "widgetGap": "12px"
    }
  },
  {
    "id": "ws_tls",
    "type": "tls-config",
    "name": "System CAs",
    "cert": "",
    "key": "",
    "ca": "",
    "certname": "",
    "keyname": "",
    "caname": "",
    "servername": "",
    "verifyservercert": true,
    "alpnprotocol": ""
  }
]
```
{% endraw %}

## On the Serial Monitor (115200 baud)

```
....... Wi-Fi connected
MQTT connecting... connected
Published {"temperature":28.40,"humidity":61.00}
Received ON
```

The first connection takes a second or two longer than Lab 12: that's the TLS handshake.

## Try this

- Change one character of `MQTT_PASS` and upload: you get `failed, state 4`. Put it back.
- Replace `net.setCACert(EMQX_CA_CERT);` with `net.setInsecure();`: it still connects. Why is that worse? (It would also connect to a fake broker.)
- Try to subscribe to your topics from `broker.emqx.io` (the public broker of Labs 11 and 12): nothing. Your data now lives only on your private, encrypted broker.

## If it doesn't work

| What you see | Why |
|---|---|
| `failed, state -2` | `MQTT_HOST` wrong (copy it again from the Overview page), port not 8883, or `ca_cert.h` missing or edited. |
| `failed, state 4` | Wrong username or password, or the user isn't in EMQX **Authentication**. |
| `failed, state 5` | EMQX **Authorization** rules block this user or topic. |
| Compile error `ca_cert.h: No such file` | `ca_cert.h` must be in the same folder as the `.ino`. |
| Connects, but the dashboard sees nothing | Node-RED is still pointed at the public broker: update its MQTT broker node to your host, port 8883, TLS on, same login. |
