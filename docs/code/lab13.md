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

Exactly the same nodes as [Lab 12](lab12.md#the-node-red-side); only the **MQTT broker** settings change, to your own EMQX Serverless with TLS and a login. Import it from [`firmware/lab13_mqtt_tls/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab13_mqtt_tls/nodered-flow.json).

<div class="flow-draw"></div>

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `debug`, `comment`, `change`, `mqtt in`, `mqtt out` | Nothing to install | 4.1 |
| @flowfuse/node-red-dashboard | `ui-gauge`, `ui-switch` | ☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard` | 1.38.0 |

<!-- palette:end -->

### The message's journey

1. You tap the **LED** switch: it sends `ON` to **led/set**, which publishes it on `ws/g01/led/set`.
2. The broker passes it to the ESP32 (it subscribed to that topic). The ESP32 switches the LED on.
3. The ESP32 publishes the real state `ON` on `ws/g01/led/state`, retained.
4. **led/state** receives it and moves the switch to ON. Now the dashboard shows what the LED really did.
5. Meanwhile readings keep arriving on `ws/g01/sensors` and update the two gauges, exactly as in Lab 11.

### Node by node

| Node | Type | What it does | Settings |
|---|---|---|---|
| **sensors** | `mqtt in` | Subscribes to the ESP32's readings | Topic `ws/g01/sensors`, QoS 1, Output: **a parsed JSON object**, broker `MQTT broker` |
| **what arrived** | `debug` | Shows each message in the Debug sidebar (the bug icon) | `msg.payload` |
| **temperature** | `change` | Keeps only the temperature | Set `msg.payload` to `msg.payload.temperature` |
| **humidity** | `change` | Keeps only the humidity | Set `msg.payload` to `msg.payload.humidity` |
| **Temperature** | `ui-gauge` | Half gauge on the dashboard | 0 to 50 °C, colours change at 20, 32, 40 |
| **Humidity** | `ui-gauge` | Half gauge on the dashboard | 0 to 100 % |
| **LED** | `ui-switch` | The switch on the dashboard | On value `ON`, off value `OFF` (text), **Decouple: on**, passthrough off |
| **led/set** | `mqtt out` | Publishes your switch flip to the ESP32 | Topic `ws/g01/led/set`, QoS 1, retain off |
| **led/state** | `mqtt in` | Hears the ESP32's real LED state | Topic `ws/g01/led/state`, QoS 1, Output: a UTF-8 string |

**Why two change nodes?** A gauge shows one number, but the message holds two: `{"temperature":28.4,"humidity":61}`. Each **change** node copies one part over the whole payload ("set `msg.payload` to `msg.payload.temperature`"), so the gauge after it receives just `28.4`. The wire from **sensors** goes to both change nodes, so each gets its own copy of the message.

**Why does the switch wait?** With **Decouple** on, tapping the switch only *sends* `ON` to **led/set**; the switch itself moves when the answer comes back on **led/state**. So if the ESP32 is off, the switch won't pretend the LED is on. **Passthrough** is off, so a message arriving from **led/state** moves the switch without being sent out again (no loop).

**Retained:** the ESP32 publishes `led/state` as *retained*, so after a Deploy or a page reload the broker hands Node-RED the last state straight away and the switch is correct immediately.

**Change `g01` to your group** in every **mqtt** node: double-click it, edit **Topic** (for example `ws/g05/sensors`), **Done**, then **Deploy**. It must match the topic in your sketch exactly.

### Switch the MQTT broker config node

This lab's flow already has **Port** `8883` and **Use TLS** set; you only fill in your own address and login. In the starter flow (or the Lab 12 flow) you change all of it like this ([node-red/README.md](https://github.com/e-labInnovations/iot-workshop/blob/main/node-red/README.md#stage-3-switch-to-your-own-broker)):

1. Double-click any MQTT node (for example **sensors**), then click the **pencil** next to *Server: MQTT broker*.
2. **Connection** tab:
   - **Server**: your deployment address from the EMQX Overview page, like `xxxxxxxx.ala.asia-southeast1.emqxsl.com` (no `mqtts://`).
   - **Port**: `8883`.
   - Tick **Use TLS**. In *TLS Configuration* choose **System CAs** (a `tls-config` node already in the flow).
3. **Security** tab: **Username** `nodered`, **Password**: the one you created for it in EMQX **Access Control → Authentication** ([group setup](../student-setup.md)).
4. **Update**, **Done**, **Deploy**.

Every MQTT node using that broker reconnects through the new broker. Under each one the status should turn back to a green **connected**.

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

Saved next to the sketch: [`firmware/lab13_mqtt_tls/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab13_mqtt_tls/nodered-flow.json). It opens on its own tab, **Lab 13: MQTT over TLS**, with the broker and dashboard settings it needs. Import it (☰ → **Import** → select the file or paste it → **Import** → **Deploy**) **instead of** the starter flow, not as well: both use the same topics. Needs `@flowfuse/node-red-dashboard`.

```json
[
  {
    "id": "lab13_tab",
    "type": "tab",
    "label": "Lab 13: MQTT over TLS",
    "disabled": false,
    "info": "Readings arrive on ws/g01/sensors. The switch publishes ON/OFF to ws/g01/led/set; the ESP32 reports the real state on ws/g01/led/state (retained), which moves the switch. Change g01 to your group. The broker is your EMQX Serverless on 8883 with TLS: fill in its address, then the username and password on the Security tab.",
    "env": []
  },
  {
    "id": "lab13_c1",
    "type": "comment",
    "z": "lab13_tab",
    "name": "Lab 13) readings in, LED commands out, real LED state back",
    "info": "The switch only moves when the ESP32 confirms on led/state (Decouple is on), so it always shows the real LED.",
    "x": 260,
    "y": 40,
    "wires": []
  },
  {
    "id": "lab13_in",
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
    "y": 120,
    "wires": [
      [
        "lab13_dbg",
        "lab13_pick_t",
        "lab13_pick_h"
      ]
    ]
  },
  {
    "id": "lab13_dbg",
    "type": "debug",
    "z": "lab13_tab",
    "name": "what arrived",
    "active": true,
    "tosidebar": true,
    "console": false,
    "tostatus": false,
    "complete": "payload",
    "targetType": "msg",
    "statusVal": "",
    "statusType": "auto",
    "x": 360,
    "y": 60,
    "wires": []
  },
  {
    "id": "lab13_pick_t",
    "type": "change",
    "z": "lab13_tab",
    "name": "temperature",
    "rules": [
      {
        "t": "set",
        "p": "payload",
        "pt": "msg",
        "to": "payload.temperature",
        "tot": "msg"
      }
    ],
    "action": "",
    "property": "",
    "from": "",
    "to": "",
    "reg": false,
    "x": 360,
    "y": 120,
    "wires": [
      [
        "lab13_g_t"
      ]
    ]
  },
  {
    "id": "lab13_pick_h",
    "type": "change",
    "z": "lab13_tab",
    "name": "humidity",
    "rules": [
      {
        "t": "set",
        "p": "payload",
        "pt": "msg",
        "to": "payload.humidity",
        "tot": "msg"
      }
    ],
    "action": "",
    "property": "",
    "from": "",
    "to": "",
    "reg": false,
    "x": 360,
    "y": 180,
    "wires": [
      [
        "lab13_g_h"
      ]
    ]
  },
  {
    "id": "lab13_g_t",
    "type": "ui-gauge",
    "z": "lab13_tab",
    "name": "Temperature",
    "group": "lab13_grp",
    "order": 1,
    "width": 3,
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
    "x": 580,
    "y": 120,
    "wires": []
  },
  {
    "id": "lab13_g_h",
    "type": "ui-gauge",
    "z": "lab13_tab",
    "name": "Humidity",
    "group": "lab13_grp",
    "order": 2,
    "width": 3,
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
    "x": 580,
    "y": 180,
    "wires": []
  },
  {
    "id": "lab13_sw",
    "type": "ui-switch",
    "z": "lab13_tab",
    "name": "LED",
    "label": "LED",
    "group": "lab13_grp",
    "order": 3,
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
    "x": 360,
    "y": 260,
    "wires": [
      [
        "lab13_set"
      ]
    ]
  },
  {
    "id": "lab13_state",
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
    "x": 130,
    "y": 260,
    "wires": [
      [
        "lab13_sw"
      ]
    ]
  },
  {
    "id": "lab13_set",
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
    "x": 580,
    "y": 260,
    "wires": []
  },
  {
    "id": "lab13_grp",
    "type": "ui-group",
    "name": "Lab 13: MQTT control",
    "page": "ws_ui_page",
    "width": "6",
    "height": "1",
    "order": 5,
    "showTitle": true,
    "className": "",
    "visible": "true",
    "disabled": "false",
    "groupType": "default"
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
    "titleBarStyle": "default",
    "allowInstall": true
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
