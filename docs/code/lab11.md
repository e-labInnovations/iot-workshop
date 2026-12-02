# Lab 11 code: Publish over MQTT

[← All sketches](./) · [Lab 11 steps](../lab-guide.md#lab-11-publish-over-mqtt-25-min) · [Source: `firmware/lab11_mqtt_publish`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab11_mqtt_publish/lab11_mqtt_publish.ino) · [Next: Lab 12 →](lab12.md)

**What it does:** every 5 seconds, **publishes** the temperature and humidity to the public MQTT broker `broker.emqx.io` on the topic `ws/g01/sensors`. Node-RED (and anyone else) **subscribed** to that topic receives it.

**New ideas:** MQTT, broker, topic, publish, client ID, reconnecting, `c_str()`.

## MQTT in one minute

In Labs 8 to 10 the ESP32 talked **directly** to Node-RED. MQTT puts a post office in the middle, the **broker**:

```
ESP32 ──publish "ws/g01/sensors"──▶ broker.emqx.io ──▶ everyone subscribed to "ws/g01/sensors"
```

- A **topic** is like an address on a letter: `ws/g01/sensors`. The `/` builds levels, like folders.
- **Publish** = send a message to a topic. **Subscribe** = "send me everything on this topic".
- The ESP32 doesn't know who listens, and Node-RED doesn't know who sends. They only both know the broker. Add a phone app or a second dashboard later and the ESP32 code doesn't change.
- Both sides connect **out** to the broker, so the router's NAT is no problem ([Lab 9](lab09.md#why-polling)).

`broker.emqx.io` is a free, **public** broker run by EMQ: no account, no password, and port **1883** is **not encrypted**. Anyone in the world can subscribe to `ws/#` and read your data. That is fine for a temperature reading, and it's exactly what [Lab 13](lab13.md) fixes.

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | ESP32 core (built in) | Joins the Wi-Fi. Also provides `WiFiClient`, a plain (unencrypted) TCP connection. |
| `<PubSubClient.h>` | Install: *PubSubClient* by Nick O'Leary | Speaks the **MQTT** protocol: connect to a broker, publish, subscribe, keep-alive pings. It needs a network connection to talk through, so we give it a `WiFiClient`. |
| `<DHT.h>` | Install: *DHT sensor library* by Adafruit | Reads the DHT11, as in [Lab 8](lab08.md). |

Same pattern as Lab 8: a connection object (`WiFiClient`) plus a protocol library on top (`PubSubClient`, where Lab 8 used `HTTPClient`).

## The whole sketch

```cpp
// Lab 11: Publish sensor readings over MQTT
//
// Broker: broker.emqx.io, port 1883 (public, no password, NOT encrypted)
// Topic:  ws/<group>/sensors
//
// Libraries: "PubSubClient" by Nick O'Leary, "DHT sensor library" by Adafruit

#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

#define WIFI_SSID  "IoT-Workshop"
#define WIFI_PASS  "change-me"
#define TOPIC      "ws/g01/sensors"      // change g01 to your group

DHT dht(4, DHT11);
WiFiClient net;
PubSubClient mqtt(net);

void connectMqtt() {
  while (!mqtt.connected()) {
    Serial.print("MQTT connecting... ");
    String clientId = "esp32-" + String(random(100000));
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("connected");
    } else {
      Serial.print("failed, state ");
      Serial.println(mqtt.state());
      delay(2000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  dht.begin();

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");

  mqtt.setServer("broker.emqx.io", 1883);
}

void loop() {
  connectMqtt();
  mqtt.loop();

  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (!isnan(t) && !isnan(h)) {
    String json = "{\"temperature\":" + String(t) + ",\"humidity\":" + String(h) + "}";
    mqtt.publish(TOPIC, json.c_str());
    Serial.println("Published " + json);
  }

  delay(5000);
}
```

## Line by line

### Libraries and settings

```cpp
#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>
```

Wi-Fi, MQTT, sensor.

```cpp
#define WIFI_SSID  "IoT-Workshop"
#define WIFI_PASS  "change-me"
```

Workshop Wi-Fi details.

```cpp
#define TOPIC      "ws/g01/sensors"      // change g01 to your group
```

The topic we publish to. **Change `g01` to your group** (`g05` for group 5). Everyone shares one public broker, so if two groups use the same topic their readings get mixed on each other's dashboards.

### Global objects

```cpp
DHT dht(4, DHT11);
```

The DHT11 on GPIO 4.

```cpp
WiFiClient net;
```

A plain TCP connection: the "tube" MQTT will travel through. Plain, because port 1883 is unencrypted. (Lab 13 swaps this one line for `WiFiClientSecure`.)

```cpp
PubSubClient mqtt(net);
```

The MQTT client, told to use `net` for its connection.

### `connectMqtt()`: connect, and keep trying

```cpp
void connectMqtt() {
  while (!mqtt.connected()) {
```

Our own helper function. `!` means "not": **while we are not connected**, keep trying. If we are already connected, the loop body never runs and the function returns immediately. That makes it safe to call at the start of every `loop()`.

```cpp
    Serial.print("MQTT connecting... ");
```

Progress message.

```cpp
    String clientId = "esp32-" + String(random(100000));
```

Every client connected to a broker needs a **unique client ID**. If two clients use the same ID, the broker kicks the older one off, and the two boards end up kicking each other off in a loop. Hundreds of people use this public broker, so we make a random one, like `esp32-48213`. `random(100000)` gives a number from 0 to 99999 (on the ESP32 it comes from the hardware random generator).

```cpp
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("connected");
```

Tries to connect and returns `true` on success.

`.c_str()` turns the Arduino `String` into a plain C string (`const char*`), which is what PubSubClient wants. Many libraries only accept that form.

```cpp
    } else {
      Serial.print("failed, state ");
      Serial.println(mqtt.state());
      delay(2000);
    }
  }
}
```

If it failed, print the reason code from `mqtt.state()`, wait 2 s and go round the `while` again:

| State | Name in the library | Usually means |
|---|---|---|
| `-4` | `MQTT_CONNECTION_TIMEOUT` | The broker stopped answering. |
| `-3` | `MQTT_CONNECTION_LOST` | The connection broke. |
| `-2` | `MQTT_CONNECT_FAILED` | Couldn't reach the broker at all: wrong address/port, no internet, a firewall blocking 1883, or (Lab 13) TLS failure. |
| `-1` | `MQTT_DISCONNECTED` | Not connected yet. |
| `0` | `MQTT_CONNECTED` | All good. |
| `1` | `MQTT_CONNECT_BAD_PROTOCOL` | Broker doesn't speak this MQTT version. |
| `2` | `MQTT_CONNECT_BAD_CLIENT_ID` | Client ID rejected. |
| `3` | `MQTT_CONNECT_UNAVAILABLE` | Broker is busy or down. |
| `4` | `MQTT_CONNECT_BAD_CREDENTIALS` | Wrong username/password (Lab 13). |
| `5` | `MQTT_CONNECT_UNAUTHORIZED` | User not allowed (Lab 13). |

### `setup()`

```cpp
void setup() {
  Serial.begin(115200);
  dht.begin();
```

Serial Monitor and sensor.

```cpp
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");
```

Join the Wi-Fi and wait. See [Lab 6](lab06.md).

```cpp
  mqtt.setServer("broker.emqx.io", 1883);
}
```

Which broker to use: host name and port. **1883** is the standard port for unencrypted MQTT (8883 is the encrypted one). This only stores the setting; the connection happens in `connectMqtt()`.

### `loop()`

```cpp
void loop() {
  connectMqtt();
```

Make sure we're connected. Normally returns at once; after a Wi-Fi hiccup or broker restart, it reconnects.

```cpp
  mqtt.loop();
```

Gives PubSubClient its turn: send the keep-alive "ping" that tells the broker we're still here (every 15 s by default), and read anything incoming. This lab only publishes, but without regular `mqtt.loop()` calls the broker would eventually drop us. (Lab 12 needs it far more, to receive messages.)

```cpp
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (!isnan(t) && !isnan(h)) {
```

Read the sensor and only continue if both values are real numbers ([Lab 8](lab08.md) explains `isnan`).

```cpp
    String json = "{\"temperature\":" + String(t) + ",\"humidity\":" + String(h) + "}";
```

The same JSON as Labs 8 and 10. MQTT doesn't care what the message contains; we use JSON so Node-RED can read it easily.

```cpp
    mqtt.publish(TOPIC, json.c_str());
```

Sends the message to the topic. Again `.c_str()` because PubSubClient wants a plain C string. PubSubClient's default maximum packet size is 256 bytes, plenty for this short message.

```cpp
    Serial.println("Published " + json);
  }

  delay(5000);
}
```

Print it, then wait 5 s. A `delay` is acceptable here because we only send. In Lab 12 we also receive, so it switches to the `millis()` timer from [Lab 10](lab10.md).

## On the Serial Monitor (115200 baud)

```
....... Wi-Fi connected
MQTT connecting... connected
Published {"temperature":28.40,"humidity":61.00}
Published {"temperature":28.40,"humidity":60.00}
```

## Try this

- Open an MQTT client on your phone or the live MQTT slide, connect to `broker.emqx.io`, subscribe to `ws/g01/sensors` (your group): your readings appear.
- Subscribe to `ws/#` (`#` = everything below `ws/`): you see **every group's** data. Nothing stopped you. That's the problem Lab 13 solves.
- Add a second topic: `mqtt.publish("ws/g01/uptime", String(millis() / 1000).c_str());`

## If it doesn't work

| What you see | Why |
|---|---|
| `failed, state -2` over and over | Can't reach the broker: no internet on this Wi-Fi, or the network blocks port 1883 (some college networks do). Try a phone hotspot. |
| Connected, but Node-RED shows nothing | Topic mismatch: check `g01` is your group, the same in the sketch and in Node-RED. Topics are case-sensitive. |
| Another group's numbers on your dashboard | Both groups use the same topic. |
| Connects, drops, connects again | Another board is using the same client ID (unlikely with the random one), or Wi-Fi signal is weak. |
