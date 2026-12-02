# Lab 13 code: Secure it (MQTT over TLS + login)

[← All sketches](./) · [Lab 13 steps](../lab-guide.md#lab-13-secure-it-tls-and-a-login-30-min) · [Source: `firmware/lab13_mqtt_tls`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab13_mqtt_tls/lab13_mqtt_tls.ino) · [Next: Lab 14 →](lab14.md)

**What it does:** exactly what [Lab 12](lab12.md) does (sensors up, LED commands down, LED state back), but now:

1. the connection is **encrypted** (TLS), so nobody on the network can read it,
2. the ESP32 **checks the broker's certificate**, so it can't be tricked into talking to a fake broker,
3. it **logs in** with a username and password, so strangers can't publish to your LED.

**New ideas:** TLS, root certificates, `WiFiClientSecure`, port 8883, MQTT username/password.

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
