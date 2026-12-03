# Extra 10 code: Telegram alert
{% raw %}

[← All sketches](../) · [All extras](./) · [Source: `firmware/extras/x10_telegram_alert`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x10_telegram_alert/x10_telegram_alert.ino) · [Next: Extra 11 →](extra11.md)

**What it does:** press the button on your board and your phone gets a Telegram message: *🔔 Someone pressed the button at 10:42*. The ESP32 also sends temperature readings; when the room goes over 32 °C you get *🔥 Too hot: 33.1 °C*, once, and *✅ Back to normal* when it cools down.

**The point:** the ESP32 knows nothing about Telegram. It only publishes MQTT, as in Lab 12. Node-RED is the bridge to the outside world: changing *where* the alert goes (Telegram, email, a dashboard) never needs new firmware.

## How it's connected

<div class="ns-doc" data-story="extra10" data-snoop="0"></div>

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
| Push button | between GPIO 19 and GND (no resistor: the ESP32's own pull-up is used, as in [Extra 1](extra01.md)) |
| DHT11 | DATA → GPIO 4, VCC → 3V3, GND → GND (wired since [Lab 5](../lab05.md)) |

## The topics

| Topic | Direction | Payload | Who sends it |
|---|---|---|---|
| `ws/g01/button` | ESP32 → Node-RED | `pressed` | the ESP32, on each press |
| `ws/g01/sensors` | ESP32 → Node-RED | `{"temperature":28.40,"humidity":61.00}` | the ESP32, every 5 s |

Same topics as [Extra 1](extra01.md) and Labs 11–12, so the starter flow's gauges and the button pop-up keep working too.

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

| Lab 12 | Extra 10 |
|---|---|
| Subscribes to `led/set` | Subscribes to nothing: this ESP32 only reports |
| — | Reads the button on GPIO 19 with `INPUT_PULLUP` and a 50 ms debounce (from [Extra 1](extra01.md)) |
| Publishes readings every 5 s | Same |

## The whole sketch

```cpp
// Extra 10: Telegram alert
//
// The ESP32 sends button presses and readings; Node-RED turns them into Telegram messages
// on your phone: one for every button press, and one when the room gets too hot.
//   publishes   ws/<group>/button    "pressed", each time you press the button
//   publishes   ws/<group>/sensors   {"temperature":..,"humidity":..} every 5 s
//
// Needs: push button between GPIO 19 and GND. DHT11 DATA -> GPIO 4, VCC -> 3V3, GND -> GND.
// Node-RED: import nodered-flow.json from this folder (tab "Extra 10: Telegram alert"),
// plus the palette node-red-contrib-telegrambot and your own bot (see the docs page).
// Libraries: "PubSubClient" by Nick O'Leary, "DHT sensor library" by Adafruit

#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
#define TOPIC_BUTTON  "ws/g01/button"      // change g01 to your group
#define TOPIC_DATA    "ws/g01/sensors"
#define BUTTON_PIN    19

DHT dht(4, DHT11);
WiFiClient net;
PubSubClient mqtt(net);
int lastState = HIGH;                      // HIGH = not pressed (the pull-up holds the pin high)
unsigned long lastChange = 0;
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
  pinMode(BUTTON_PIN, INPUT_PULLUP);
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

  int state = digitalRead(BUTTON_PIN);
  if (state != lastState && millis() - lastChange > 50) {   // ignore the 50 ms of contact bounce
    lastChange = millis();
    lastState = state;
    if (state == LOW) {                                      // LOW = just pressed
      mqtt.publish(TOPIC_BUTTON, "pressed");
      Serial.println("Button pressed");
    }
  }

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
#define TOPIC_BUTTON  "ws/g01/button"      // change g01 to your group
#define TOPIC_DATA    "ws/g01/sensors"
#define BUTTON_PIN    19
```

Two topics to publish on, and the button pin. Change `g01` to your group in both topics, and in the flow.

```cpp
int lastState = HIGH;                      // HIGH = not pressed (the pull-up holds the pin high)
unsigned long lastChange = 0;
unsigned long lastSend = 0;
```

`lastState` and `lastChange` remember the button for the debounce; `lastSend` is the 5-second timer for readings.

### Wi-Fi and MQTT

`WiFi.begin`, the `while` loop that prints dots, `mqtt.setServer("broker.emqx.io", 1883)` and `connectMqtt()` are the same as in [Lab 12](../lab12.md#objects): join the Wi-Fi, then (re)connect to the public broker with a random client id.

### The button

```cpp
  int state = digitalRead(BUTTON_PIN);
  if (state != lastState && millis() - lastChange > 50) {   // ignore the 50 ms of contact bounce
    lastChange = millis();
    lastState = state;
    if (state == LOW) {                                      // LOW = just pressed
      mqtt.publish(TOPIC_BUTTON, "pressed");
```

Exactly [Extra 1](extra01.md): a change of the pin counts only if the last change was more than 50 ms ago (a button's metal contacts bounce for a few milliseconds). `LOW` means pressed, because the button connects the pin to GND. One press, one message.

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

1. You press the button. The ESP32 publishes `pressed` to `ws/g01/button`.
2. **button** (`mqtt in`) receives it and passes it to **button message**.
3. **button message** reads `TELEGRAM_CHAT_ID` from the tab's environment variables and builds `{ chatId, type: "message", content: "🔔 Someone pressed the button at 10:42" }`.
4. **send to Telegram** hands it to your bot; Telegram delivers it to your phone in about a second.
5. Meanwhile every reading goes **sensors** → **too hot? (once)**. Only a *crossing* of `ALERT_LIMIT` makes it send a message.
6. `/start` in the chat → **/start** (`telegram command`) → **show my chat id** replies with your chat id, so you can fill in `TELEGRAM_CHAT_ID`.

### Node by node

| Node | Palette type | What it does | Settings |
|---|---|---|---|
| **button** | `mqtt in` | Button presses | Topic `ws/g01/button`, QoS 1, output auto |
| **button message** | `function` | Builds the Telegram message | Uses env `TELEGRAM_CHAT_ID` |
| **sensors** | `mqtt in` | Readings | Topic `ws/g01/sensors`, QoS 1, output **parsed JSON** |
| **too hot? (once)** | `function` | Alerts once per crossing of the limit | Uses env `ALERT_LIMIT` (default 32) and `TELEGRAM_CHAT_ID` |
| **/start** | `telegram command` | Catches `/start` in the chat | Command `/start` |
| **show my chat id** | `function` | Replies with the chat id (and logs it to the Debug sidebar) | |
| **send to Telegram** | `telegram sender` | Sends `msg.payload` to Telegram | Bot `my_iot_bot`; expects `msg.payload = { chatId, type: "message", content }` |
| **my_iot_bot** | `telegram bot` (config) | Your bot: token, who may use it | Token (a credential: not in the exported JSON), Chat IDs (empty = anyone), Update mode *polling*, every 300 ms |

### The function node: button message

```javascript
// A button press arrived: turn it into a Telegram message.
// The telegram sender node wants msg.payload = { chatId, type, content }.
const chatId = env.get("TELEGRAM_CHAT_ID");      // set on the tab (double-click the tab)
if (!chatId) {
    node.warn("Set TELEGRAM_CHAT_ID on this tab first (send /start to your bot to see it)");
    return null;
}
const time = new Date().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" });
msg.payload = { chatId: chatId, type: "message", content: "🔔 Someone pressed the button at " + time };
return msg;
```

| Lines | What they do |
|---|---|
| `env.get("TELEGRAM_CHAT_ID")` | Reads the chat id you set on the tab: double-click the tab **Extra 10: Telegram alert**, *Environment variables*. Keeping it there means the code never changes. |
| `if (!chatId) { node.warn(...); return null; }` | No chat id yet: write a warning in the Debug sidebar and send nothing, instead of failing silently. |
| `toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })` | The time in India. Render runs in UTC, so without the time zone the message would be 5½ hours off. |
| `msg.payload = { chatId, type: "message", content }` | The shape the **telegram sender** node expects: *who* (`chatId`), *what kind* (`message` = text), *what* (`content`). |

### The function node: too hot? (once)

```javascript
// A reading arrived: send a message only when the temperature crosses the limit.
const limit = Number(env.get("ALERT_LIMIT")) || 32;   // °C, set on the tab
const t = Number(msg.payload.temperature);            // {"temperature":28.4,...} -> 28.4
if (isNaN(t)) return null;                            // not a reading: ignore it

const isHot = t > limit;
const wasHot = context.get("hot") || false;           // what we said last time
context.set("hot", isHot);
if (isHot === wasHot) return null;                    // no crossing: stay quiet

const chatId = env.get("TELEGRAM_CHAT_ID");
if (!chatId) {
    node.warn("Set TELEGRAM_CHAT_ID on this tab first (send /start to your bot to see it)");
    return null;
}
const text = isHot
    ? `🔥 Too hot: ${t.toFixed(1)} °C (limit ${limit} °C)`
    : `✅ Back to normal: ${t.toFixed(1)} °C`;
msg.payload = { chatId: chatId, type: "message", content: text };
return msg;
```

| Lines | What they do |
|---|---|
| `Number(env.get("ALERT_LIMIT")) \|\| 32` | The limit from the tab's environment variables, or 32 °C if it's empty. |
| `Number(msg.payload.temperature)`, `if (isNaN(t)) return null;` | Read the temperature from the parsed JSON; ignore anything that isn't a reading. |
| `const isHot = t > limit;` / `context.get("hot")` | Is it hot **now**, and was it hot **last time**? `context` is this node's own memory between messages. |
| `if (isHot === wasHot) return null;` | No crossing, no message. Without this line you'd get a message every 5 seconds. |
| `` isHot ? `🔥 Too hot: ...` : `✅ Back to normal: ...` `` | One message for going over, another for coming back. `t.toFixed(1)` rounds to one decimal. |

### The function node: show my chat id

```javascript
// /start: reply with this chat's id, so you can put it in TELEGRAM_CHAT_ID.
const id = msg.payload.chatId;
node.warn("Telegram chat id: " + id);              // also shown in the Debug sidebar
msg.payload = {
    chatId: id,
    type: "message",
    content: "Hi! Your chat id is " + id + ". Put it in TELEGRAM_CHAT_ID on the Extra 10 tab to get alerts."
};
return msg;
```

| Lines | What they do |
|---|---|
| `msg.payload.chatId` | The **telegram command** node puts the sender's chat id in `msg.payload.chatId`. |
| `node.warn("Telegram chat id: " + id)` | Also shows it in Node-RED's **Debug** sidebar, handy if the reply doesn't arrive. |
| `msg.payload = { chatId: id, type: "message", content: ... }` | Replies in the same chat. |

**Change `g01` to your group** in the MQTT nodes, and paste your bot token into **my_iot_bot**.

### Node-RED flow for this extra

Saved next to the sketch: [`firmware/extras/x10_telegram_alert/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x10_telegram_alert/nodered-flow.json). It opens on its own tab, **Extra 10: Telegram alert**. It reuses the starter flow's broker settings and one shared bot config node (`my_iot_bot`), so Extras 10, 11 and 12 can all run together on one bot. It reads the same `button` and `sensors` topics as the starter flow and Extra 1, so those keep working. The token is **not** in the file: you paste it after importing. ☰ → **Import** → select the file or paste it → **Import** → **Deploy**.

```json
[
  {
    "id": "x10_tab",
    "type": "tab",
    "label": "Extra 10: Telegram alert",
    "disabled": false,
    "info": "Button presses (ws/g01/button) and too-hot readings (ws/g01/sensors) become Telegram messages. Needs the palette node-red-contrib-telegrambot and your bot token in the 'my_iot_bot' config node. Set TELEGRAM_CHAT_ID (send /start to your bot to see it) and ALERT_LIMIT on this tab. Change g01 to your group.",
    "env": [
      {
        "name": "TELEGRAM_CHAT_ID",
        "value": "",
        "type": "str"
      },
      {
        "name": "ALERT_LIMIT",
        "value": "32",
        "type": "num"
      }
    ]
  },
  {
    "id": "x10_c1",
    "type": "comment",
    "z": "x10_tab",
    "name": "Extra 10) Button press or too hot -> Telegram message",
    "info": "",
    "x": 260,
    "y": 40,
    "wires": []
  },
  {
    "id": "x10_btn",
    "type": "mqtt in",
    "z": "x10_tab",
    "name": "button",
    "topic": "ws/g01/button",
    "qos": "1",
    "datatype": "auto-detect",
    "broker": "ws_broker",
    "nl": false,
    "rap": true,
    "rh": 0,
    "inputs": 0,
    "x": 140,
    "y": 100,
    "wires": [
      [
        "x10_fn_btn"
      ]
    ]
  },
  {
    "id": "x10_fn_btn",
    "type": "function",
    "z": "x10_tab",
    "name": "button message",
    "func": "// A button press arrived: turn it into a Telegram message.\n// The telegram sender node wants msg.payload = { chatId, type, content }.\nconst chatId = env.get(\"TELEGRAM_CHAT_ID\");      // set on the tab (double-click the tab)\nif (!chatId) {\n    node.warn(\"Set TELEGRAM_CHAT_ID on this tab first (send /start to your bot to see it)\");\n    return null;\n}\nconst time = new Date().toLocaleTimeString(\"en-IN\", { timeZone: \"Asia/Kolkata\" });\nmsg.payload = { chatId: chatId, type: \"message\", content: \"🔔 Someone pressed the button at \" + time };\nreturn msg;\n",
    "outputs": 1,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [
      ""
    ],
    "x": 380,
    "y": 100,
    "wires": [
      [
        "x10_send"
      ]
    ]
  },
  {
    "id": "x10_in",
    "type": "mqtt in",
    "z": "x10_tab",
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
    "y": 160,
    "wires": [
      [
        "x10_fn_hot"
      ]
    ]
  },
  {
    "id": "x10_fn_hot",
    "type": "function",
    "z": "x10_tab",
    "name": "too hot? (once)",
    "func": "// A reading arrived: send a message only when the temperature crosses the limit.\nconst limit = Number(env.get(\"ALERT_LIMIT\")) || 32;   // °C, set on the tab\nconst t = Number(msg.payload.temperature);            // {\"temperature\":28.4,...} -> 28.4\nif (isNaN(t)) return null;                            // not a reading: ignore it\n\nconst isHot = t > limit;\nconst wasHot = context.get(\"hot\") || false;           // what we said last time\ncontext.set(\"hot\", isHot);\nif (isHot === wasHot) return null;                    // no crossing: stay quiet\n\nconst chatId = env.get(\"TELEGRAM_CHAT_ID\");\nif (!chatId) {\n    node.warn(\"Set TELEGRAM_CHAT_ID on this tab first (send /start to your bot to see it)\");\n    return null;\n}\nconst text = isHot\n    ? `🔥 Too hot: ${t.toFixed(1)} °C (limit ${limit} °C)`\n    : `✅ Back to normal: ${t.toFixed(1)} °C`;\nmsg.payload = { chatId: chatId, type: \"message\", content: text };\nreturn msg;\n",
    "outputs": 1,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [
      ""
    ],
    "x": 380,
    "y": 160,
    "wires": [
      [
        "x10_send"
      ]
    ]
  },
  {
    "id": "x10_send",
    "type": "telegram sender",
    "z": "x10_tab",
    "name": "send to Telegram",
    "bot": "tg_bot",
    "haserroroutput": false,
    "outputs": 1,
    "x": 660,
    "y": 160,
    "wires": [
      []
    ]
  },
  {
    "id": "x10_c2",
    "type": "comment",
    "z": "x10_tab",
    "name": "Send /start to your bot to find your chat id",
    "info": "",
    "x": 250,
    "y": 240,
    "wires": []
  },
  {
    "id": "x10_start",
    "type": "telegram command",
    "z": "x10_tab",
    "name": "/start",
    "command": "/start",
    "description": "Show my chat id",
    "registercommand": false,
    "language": "",
    "scope": "default",
    "bot": "tg_bot",
    "strict": false,
    "hasresponse": false,
    "useregex": false,
    "removeregexcommand": false,
    "outputs": 1,
    "x": 130,
    "y": 300,
    "wires": [
      [
        "x10_fn_start"
      ]
    ]
  },
  {
    "id": "x10_fn_start",
    "type": "function",
    "z": "x10_tab",
    "name": "show my chat id",
    "func": "// /start: reply with this chat's id, so you can put it in TELEGRAM_CHAT_ID.\nconst id = msg.payload.chatId;\nnode.warn(\"Telegram chat id: \" + id);              // also shown in the Debug sidebar\nmsg.payload = {\n    chatId: id,\n    type: \"message\",\n    content: \"Hi! Your chat id is \" + id + \". Put it in TELEGRAM_CHAT_ID on the Extra 10 tab to get alerts.\"\n};\nreturn msg;\n",
    "outputs": 1,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [
      ""
    ],
    "x": 380,
    "y": 300,
    "wires": [
      [
        "x10_send"
      ]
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
Published {"temperature":30.80,"humidity":58.00}
Button pressed
Published {"temperature":33.10,"humidity":60.00}
```

## Try this

- **Find your chat id another way:** after messaging the bot, open `https://api.telegram.org/bot<TOKEN>/getUpdates` in a browser (your token instead of `<TOKEN>`): look for `"chat":{"id":...}`. Don't share that page either: it contains your token.
- Change `ALERT_LIMIT` on the tab to 1 °C above the room temperature, Deploy, and warm the sensor with your fingers.
- Send the alert to a **group chat**: add the bot to a Telegram group, send `/start` there, and use that (negative) chat id. The whole team gets the alerts.
- Add a **photo** or a **location**: the sender node also accepts `type: "photo"` and `type: "location"` (see the palette's help in the Node-RED sidebar).

## If it doesn't work

| What you see | Why |
|---|---|
| `Set TELEGRAM_CHAT_ID on this tab first` in the Debug sidebar | Send `/start` to the bot, copy the number, put it in the tab's `TELEGRAM_CHAT_ID`, Deploy. |
| Button presses publish but no message | The **button** topic doesn't match your group, or the chat id is wrong (a typo, or a different chat). |
| A message every 5 s | You removed the `if (isHot === wasHot)` line. |
| Log says *Token of my_iot_bot is not set* | Paste the token from BotFather into the **my_iot_bot** config node and Deploy. |
| Log says `409 Conflict: terminated by other getUpdates request` | The same token runs in another Node-RED (a teammate's, or a second tab of yours). Only one may use it. |
| The bot ignores you | Your chat id isn't in **Chat IDs** of the bot config node (leave it empty while testing), or you didn't press **Start** in the chat. |
{% endraw %}
