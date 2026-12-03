# Extra 12 code: Ask your room on Telegram
{% raw %}

[← All sketches](../) · [All extras](./) · [Source: `firmware/extras/x12_telegram_ask`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x12_telegram_ask/x12_telegram_ask.ino)

**What it does:** the ESP32 sends temperature and humidity every 5 seconds. Send `/temp` (or `/room`) to your Telegram bot and it answers straight away: *🌡 28.4 °C 💧 61 % (measured 3 s ago)*. If the reading is more than a minute old, it warns you that the board may be offline.

**The point:** the bot answers from Node-RED's **memory**, so it's instant and works even if the ESP32 is busy. Showing the age of the data is what makes the answer trustworthy.

## How it's connected

<div class="ns-doc" data-story="extra12" data-snoop="0"></div>

## Create your bot (2 minutes)

You need a Telegram bot of your own. One per group is enough, and the same bot works for Extras 10, 11 and 12.

1. In Telegram, open **@BotFather** (the official one, with the blue tick) and send `/newbot`.
2. Give it a **name** (anything, e.g. *Group 5 room*) and a **username** that ends in `bot` (e.g. `g05_room_bot`).
3. BotFather answers with a **token** like `7123456789:AAH...`. That token is the bot's password: **never share it**, never put it in a screenshot, a sketch or GitHub.
4. In Node-RED, install the palette **node-red-contrib-telegrambot** (☰ → Manage palette → Install).
5. Import this extra's flow, double-click any Telegram node, click the pencil next to **Bot** (`my_iot_bot`), paste the token into **Token**, and Deploy.
6. Open your bot in Telegram (search its username) and press **Start**.

**Who can talk to your bot?** Anyone who finds its username. To lock it to your group, put your chat ids (comma separated) in the bot config node's **Chat IDs** field: messages from anyone else are ignored. [Extra 10](extra10.md) shows how to find your chat id with `/start`.

Only one Node-RED may use a bot token at a time (Telegram allows one reader). If you get `409 Conflict` in the log, the same token is running somewhere else.

## Parts

| Part | Wiring |
|---|---|
| DHT11 | DATA → GPIO 4, VCC → 3V3, GND → GND (wired since [Lab 5](../lab05.md)) |

## The topics

| Topic | Direction | Payload | Who sends it |
|---|---|---|---|
| `ws/g01/sensors` | ESP32 → Node-RED | `{"temperature":28.40,"humidity":61.00}` | the ESP32, every 5 s |

The same topic as Labs 11–12, so the starter flow's gauges keep working.

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](../libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | ESP32 core (built in) | Join the workshop Wi-Fi, and provides `WiFiClient`. |
| `<PubSubClient.h>` | Install: *PubSubClient* by Nick O'Leary | Talks MQTT. |
| `<DHT.h>` | Install: *DHT sensor library* by Adafruit | Reads the DHT11. |

The Telegram part needs **no Arduino library**: the ESP32 only talks MQTT, and Node-RED talks to Telegram.

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |
| PubSubClient | Nick O'Leary | Library Manager: search `PubSubClient`, pick the one *by Nick O'Leary* | 2.8 | [knolleary/pubsubclient](https://github.com/knolleary/pubsubclient) |
| DHT sensor library | Adafruit | Library Manager: search `DHT sensor library` | 1.4.7 | [adafruit/DHT-sensor-library](https://github.com/adafruit/DHT-sensor-library) |
| Adafruit Unified Sensor | Adafruit | Installed with the DHT library: click **Install all** | 1.1.15 | [adafruit/Adafruit_Sensor](https://github.com/adafruit/Adafruit_Sensor) |

<!-- libs:end -->

## What's new compared with Lab 12

| Lab 12 | Extra 12 |
|---|---|
| Publishes readings every 5 s | Same |
| Subscribes to `led/set` | Subscribes to nothing: a pure sensor |

## The whole sketch

```cpp
// Extra 12: Ask your room on Telegram
//
// The ESP32 sends readings every 5 s. Node-RED remembers the latest one, and when you send
// /temp to your Telegram bot it answers with the temperature, humidity and how old they are.
//   publishes   ws/<group>/sensors   {"temperature":..,"humidity":..} every 5 s
//
// Needs: DHT11 DATA -> GPIO 4, VCC -> 3V3, GND -> GND.
// Node-RED: import nodered-flow.json from this folder (tab "Extra 12: Ask your room"),
// plus the palette node-red-contrib-telegrambot and your own bot (see the docs page).
// Libraries: "PubSubClient" by Nick O'Leary, "DHT sensor library" by Adafruit

#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

#define WIFI_SSID   "IoT-Workshop"
#define WIFI_PASS   "change-me"
#define TOPIC_DATA  "ws/g01/sensors"       // change g01 to your group

DHT dht(4, DHT11);
WiFiClient net;
PubSubClient mqtt(net);
unsigned long lastSend = 0;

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

## Line by line

### Settings and objects

```cpp
#define TOPIC_DATA  "ws/g01/sensors"       // change g01 to your group

DHT dht(4, DHT11);
```

One topic, and the DHT11 on GPIO 4 ([Lab 5](../lab05.md)).

### Wi-Fi and MQTT

`WiFi.begin`, the `while` loop that prints dots, `mqtt.setServer("broker.emqx.io", 1883)` and `connectMqtt()` are the same as in [Lab 12](../lab12.md#objects): join the Wi-Fi, then (re)connect to the public broker with a random client id.

### Readings every 5 seconds

```cpp
  if (millis() - lastSend > 5000) {
    lastSend = millis();
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    if (!isnan(t) && !isnan(h)) {
      String json = "{\"temperature\":" + String(t) + ",\"humidity\":" + String(h) + "}";
      mqtt.publish(TOPIC_DATA, json.c_str());
```

The non-blocking 5-second timer from [Lab 10](../lab10.md): read the DHT11, skip failed readings (`isnan`), build the JSON text and publish it. `mqtt.loop()` keeps running in between, so the connection stays alive.

## The Node-RED side

<div class="flow-draw"></div>

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `comment`, `function`, `mqtt in` | Nothing to install | 4.1 |
| node-red-contrib-telegrambot | `telegram command`, `telegram sender` | ☰ → Manage palette → Install → search `node-red-contrib-telegrambot` | 19.0.5 |

<!-- palette:end -->

### The journey of one message

1. Every 5 s the ESP32 publishes a reading to `ws/g01/sensors`.
2. **sensors** (`mqtt in`, parsed JSON) → **remember reading** stores `{ t, h, at }` in flow context and sends nothing.
3. You send `/temp`. **/temp** (`telegram command`) passes your chat id to **answer**.
4. **answer** reads the stored reading, works out how old it is and builds the reply.
5. **send to Telegram** sends it to the same chat. Nothing went to the ESP32: the answer came from memory.

### Node by node

| Node | Palette type | What it does | Settings |
|---|---|---|---|
| **sensors** | `mqtt in` | Readings | Topic `ws/g01/sensors`, QoS 1, output **parsed JSON** |
| **remember reading** | `function` | Keeps the latest reading and its time | |
| **/temp**, **/room** | `telegram command` | Catch the two commands | Command `/temp` / `/room` |
| **answer** | `function` | Builds the reply from memory | |
| **send to Telegram** | `telegram sender` | Sends `msg.payload` to Telegram | Bot `my_iot_bot`; expects `msg.payload = { chatId, type: "message", content }` |
| **my_iot_bot** | `telegram bot` (config) | Your bot: token, who may use it | Token (a credential: not in the exported JSON), Chat IDs (empty = anyone), Update mode *polling*, every 300 ms |

### The function node: remember reading

```javascript
// Keep the latest reading and the time it arrived.
const t = Number(msg.payload.temperature), h = Number(msg.payload.humidity);
if (isNaN(t) || isNaN(h)) return null;
flow.set("last", { t: t, h: h, at: Date.now() });
return null;                                  // nothing to send: just remember
```

| Lines | What they do |
|---|---|
| `Number(msg.payload.temperature)`, `Number(msg.payload.humidity)` | Read both values from the parsed JSON. |
| `if (isNaN(t) \|\| isNaN(h)) return null;` | Ignore anything that isn't a complete reading. |
| `flow.set("last", { t, h, at: Date.now() })` | Store the values **and the time** (milliseconds since 1970). The time is what lets **answer** say how old it is. |
| `return null;` | Nothing to send: this node only remembers. |

### The function node: answer

```javascript
// /temp or /room: answer with the latest reading and how old it is.
const r = flow.get("last");
let text;
if (!r) {
    text = "No reading yet. Is the ESP32 running?";
} else {
    const age = Math.round((Date.now() - r.at) / 1000);              // seconds
    const ago = age < 60 ? age + " s ago" : Math.round(age / 60) + " min ago";
    text = `🌡 ${r.t.toFixed(1)} °C   💧 ${r.h.toFixed(0)} %\n(measured ${ago})`;
    if (age > 60) text += "\n⚠️ That's old: the ESP32 may be offline.";
}
msg.payload = { chatId: msg.payload.chatId, type: "message", content: text };
return msg;
```

| Lines | What they do |
|---|---|
| `flow.get("last")` | The reading stored by **remember reading**. |
| `if (!r) text = "No reading yet..."` | Right after a Deploy, nothing has arrived yet. |
| `Math.round((Date.now() - r.at) / 1000)` | Age in seconds: now minus when it arrived. |
| `age < 60 ? age + " s ago" : ... + " min ago"` | Seconds for fresh readings, minutes for old ones. |
| `` `🌡 ${r.t.toFixed(1)} °C   💧 ${r.h.toFixed(0)} %` `` | One decimal for temperature, none for humidity (the DHT11 isn't more precise than that). `\n` starts a new line in Telegram. |
| `if (age > 60) text += ...` | Readings come every 5 s, so a minute without one means the ESP32 is probably offline. |

**Change `g01` to your group** in the MQTT nodes, and paste your bot token into **my_iot_bot**.

### Node-RED flow for this extra

Saved next to the sketch: [`firmware/extras/x12_telegram_ask/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x12_telegram_ask/nodered-flow.json). It opens on its own tab, **Extra 12: Ask your room**. It reuses the starter flow's broker settings and one shared bot config node (`my_iot_bot`), so Extras 10, 11 and 12 can all run together on one bot. It reads the same `sensors` topic as the starter flow's gauges, so those keep working. The token is **not** in the file: you paste it after importing. ☰ → **Import** → select the file or paste it → **Import** → **Deploy**.

```json
[
  {
    "id": "x12_tab",
    "type": "tab",
    "label": "Extra 12: Ask your room",
    "disabled": false,
    "info": "Readings from ws/g01/sensors are kept in flow context; /temp or /room in Telegram answers with the latest one and its age. Needs node-red-contrib-telegrambot and your bot token in the 'my_iot_bot' config node. Change g01 to your group.",
    "env": []
  },
  {
    "id": "x12_c1",
    "type": "comment",
    "z": "x12_tab",
    "name": "Extra 12) /temp or /room -> the latest reading",
    "info": "",
    "x": 230,
    "y": 40,
    "wires": []
  },
  {
    "id": "x12_in",
    "type": "mqtt in",
    "z": "x12_tab",
    "name": "sensors",
    "topic": "ws/g01/sensors",
    "qos": "1",
    "datatype": "json",
    "broker": "ws_broker",
    "nl": false,
    "rap": true,
    "rh": 0,
    "inputs": 0,
    "x": 140,
    "y": 100,
    "wires": [
      [
        "x12_fn_keep"
      ]
    ]
  },
  {
    "id": "x12_fn_keep",
    "type": "function",
    "z": "x12_tab",
    "name": "remember reading",
    "func": "// Keep the latest reading and the time it arrived.\nconst t = Number(msg.payload.temperature), h = Number(msg.payload.humidity);\nif (isNaN(t) || isNaN(h)) return null;\nflow.set(\"last\", { t: t, h: h, at: Date.now() });\nreturn null;                                  // nothing to send: just remember\n",
    "outputs": 1,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [
      ""
    ],
    "x": 370,
    "y": 100,
    "wires": [
      []
    ]
  },
  {
    "id": "x12_temp",
    "type": "telegram command",
    "z": "x12_tab",
    "name": "/temp",
    "command": "/temp",
    "description": "Room temperature and humidity",
    "registercommand": false,
    "language": "",
    "scope": "default",
    "bot": "tg_bot",
    "strict": false,
    "hasresponse": false,
    "useregex": false,
    "removeregexcommand": false,
    "outputs": 1,
    "x": 120,
    "y": 180,
    "wires": [
      [
        "x12_fn_answer"
      ]
    ]
  },
  {
    "id": "x12_room",
    "type": "telegram command",
    "z": "x12_tab",
    "name": "/room",
    "command": "/room",
    "description": "Same as /temp",
    "registercommand": false,
    "language": "",
    "scope": "default",
    "bot": "tg_bot",
    "strict": false,
    "hasresponse": false,
    "useregex": false,
    "removeregexcommand": false,
    "outputs": 1,
    "x": 120,
    "y": 240,
    "wires": [
      [
        "x12_fn_answer"
      ]
    ]
  },
  {
    "id": "x12_fn_answer",
    "type": "function",
    "z": "x12_tab",
    "name": "answer",
    "func": "// /temp or /room: answer with the latest reading and how old it is.\nconst r = flow.get(\"last\");\nlet text;\nif (!r) {\n    text = \"No reading yet. Is the ESP32 running?\";\n} else {\n    const age = Math.round((Date.now() - r.at) / 1000);              // seconds\n    const ago = age < 60 ? age + \" s ago\" : Math.round(age / 60) + \" min ago\";\n    text = `🌡 ${r.t.toFixed(1)} °C   💧 ${r.h.toFixed(0)} %\\n(measured ${ago})`;\n    if (age > 60) text += \"\\n⚠️ That's old: the ESP32 may be offline.\";\n}\nmsg.payload = { chatId: msg.payload.chatId, type: \"message\", content: text };\nreturn msg;\n",
    "outputs": 1,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [
      ""
    ],
    "x": 350,
    "y": 210,
    "wires": [
      [
        "x12_send"
      ]
    ]
  },
  {
    "id": "x12_send",
    "type": "telegram sender",
    "z": "x12_tab",
    "name": "send to Telegram",
    "bot": "tg_bot",
    "haserroroutput": false,
    "outputs": 1,
    "x": 590,
    "y": 210,
    "wires": [
      []
    ]
  },
  {
    "id": "tg_bot",
    "type": "telegram bot",
    "botname": "my_iot_bot",
    "usernames": "",
    "chatids": "",
    "baseapiurl": "",
    "testenvironment": false,
    "updatemode": "polling",
    "addressfamily": "",
    "pollinterval": "300",
    "usesocks": false,
    "sockshost": "",
    "socksprotocol": "socks5",
    "socksport": "6667",
    "socksusername": "anonymous",
    "sockspassword": "",
    "bothost": "",
    "botpath": "",
    "localbothost": "0.0.0.0",
    "localbotport": "8443",
    "publicbotport": "8443",
    "privatekey": "",
    "certificate": "",
    "useselfsignedcertificate": false,
    "sslterminated": false,
    "verboselogging": false
  },
  {
    "id": "ws_broker",
    "type": "mqtt-broker",
    "name": "MQTT broker",
    "broker": "broker.emqx.io",
    "port": "1883",
    "tls": "",
    "clientid": "",
    "autoConnect": true,
    "usetls": false,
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
  }
]
```

## On the Serial Monitor (115200 baud)

```
....... Wi-Fi connected
MQTT connecting... connected
Published {"temperature":28.40,"humidity":61.00}
Published {"temperature":28.50,"humidity":61.00}
```

## Try this

- Unplug the ESP32, wait a minute and send `/temp`: see the *That's old* warning.
- Add `/max`: keep the highest temperature of the day in flow context and report it.
- Combine with [Extra 10](extra10.md): `/limit 30` changes the alert limit. The command node puts the text after the command in `msg.payload.content`.
- Reply with a **chart**: Node-RED can make an image of the last hour and send it with `type: "photo"`.

## If it doesn't work

| What you see | Why |
|---|---|
| *No reading yet* every time | The **sensors** topic doesn't match your group, or the ESP32 isn't publishing (check the Serial Monitor). |
| The reading is always *old* | The ESP32 stopped publishing: DHT11 wiring, or Wi-Fi. |
| Log says *Token of my_iot_bot is not set* | Paste the token from BotFather into the **my_iot_bot** config node and Deploy. |
| Log says `409 Conflict: terminated by other getUpdates request` | The same token runs in another Node-RED (a teammate's, or a second tab of yours). Only one may use it. |
| The bot ignores you | Your chat id isn't in **Chat IDs** of the bot config node (leave it empty while testing), or you didn't press **Start** in the chat. |
{% endraw %}
