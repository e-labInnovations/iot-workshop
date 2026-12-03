# Extra 11 code: Control the LED from Telegram
{% raw %}

[← All sketches](../) · [All extras](./) · [Source: `firmware/extras/x11_telegram_control`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x11_telegram_control/x11_telegram_control.ino) · [Next: Extra 12 →](extra12.md)

**What it does:** send `/on` to your Telegram bot and the LED on your board lights up; `/off` switches it off. The bot answers with what the ESP32 **really** did (*💡 The LED is ON*), and `/status` tells you the current state at any time.

**The point:** the reply comes from the ESP32's own report, not from Node-RED guessing. If the board is offline, you get no *ON* back: that's how real remote control should behave.

## How it's connected

<div class="ns-doc" data-story="extra11" data-snoop="0"></div>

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
| LED | the on-board LED on GPIO 2 (nothing to wire) |

## The topics

| Topic | Direction | Payload | Who sends it |
|---|---|---|---|
| `ws/g01/led/set` | Node-RED → ESP32 | `ON` or `OFF` | the flow, after `/on` or `/off` |
| `ws/g01/led/state` | ESP32 → Node-RED | `ON` or `OFF` (retained) | the ESP32, after every command |

The same two topics as [Lab 12](../lab12.md), so the dashboard switch and Telegram control the same LED, and each sees the other's changes.

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](../libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | ESP32 core (built in) | Join the workshop Wi-Fi, and provides `WiFiClient`. |
| `<PubSubClient.h>` | Install: *PubSubClient* by Nick O'Leary | Talks MQTT. |

The Telegram part needs **no Arduino library**: the ESP32 only talks MQTT, and Node-RED talks to Telegram.

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |
| PubSubClient | Nick O'Leary | Library Manager: search `PubSubClient`, pick the one *by Nick O'Leary* | 2.8 | [knolleary/pubsubclient](https://github.com/knolleary/pubsubclient) |

<!-- libs:end -->

## What's new compared with Lab 12

| Lab 12 | Extra 11 |
|---|---|
| Subscribes to `led/set`, reports `led/state` | Same |
| Reports the command it received | Reports `digitalRead(LED_PIN)`: the pin's real level |
| Publishes readings every 5 s | No sensors: a pure remote-controlled LED |

## The whole sketch

```cpp
// Extra 11: Control the LED from Telegram
//
// You send /on or /off to your Telegram bot; Node-RED turns that into an MQTT command.
// The ESP32 switches the LED and reports the real state, which the bot sends back to you.
//   subscribes  ws/<group>/led/set     ON / OFF from Node-RED
//   publishes   ws/<group>/led/state   the LED's real state (retained)
//
// Needs: nothing extra, the on-board LED (GPIO 2).
// Node-RED: import nodered-flow.json from this folder (tab "Extra 11: Control from Telegram"),
// plus the palette node-red-contrib-telegrambot and your own bot (see the docs page).
// Libraries: "PubSubClient" by Nick O'Leary

#include <WiFi.h>
#include <PubSubClient.h>

#define WIFI_SSID    "IoT-Workshop"
#define WIFI_PASS    "change-me"
#define TOPIC_SET    "ws/g01/led/set"       // change g01 to your group
#define TOPIC_STATE  "ws/g01/led/state"
#define LED_PIN      2

WiFiClient net;
PubSubClient mqtt(net);

// Called when Node-RED sends ON or OFF
void onMessage(char* topic, byte* payload, unsigned int length) {
  String msg = "";
  for (int i = 0; i < length; i++) msg += (char)payload[i];
  Serial.println("Received " + msg);

  if (msg == "ON") digitalWrite(LED_PIN, HIGH);
  if (msg == "OFF") digitalWrite(LED_PIN, LOW);
  String state = digitalRead(LED_PIN) == HIGH ? "ON" : "OFF";
  mqtt.publish(TOPIC_STATE, state.c_str(), true);   // retained: the last state is kept
}

void connectMqtt() {
  while (!mqtt.connected()) {
    Serial.print("MQTT connecting... ");
    String clientId = "esp32-" + String(random(100000));
    if (mqtt.connect(clientId.c_str())) {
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

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");

  mqtt.setServer("broker.emqx.io", 1883);
  mqtt.setCallback(onMessage);
}

void loop() {
  connectMqtt();
  mqtt.loop();      // must run often: this is where commands arrive
}
```

## Line by line

### Settings and objects

```cpp
#define TOPIC_SET    "ws/g01/led/set"       // change g01 to your group
#define TOPIC_STATE  "ws/g01/led/state"
#define LED_PIN      2
```

The command topic, the report topic and the LED pin.

### `onMessage()`: a command arrives

```cpp
  String msg = "";
  for (int i = 0; i < length; i++) msg += (char)payload[i];
```

PubSubClient hands over raw bytes; this loop turns them into a `String` ([Lab 12](../lab12.md#the-callback-onmessage)).

```cpp
  if (msg == "ON") digitalWrite(LED_PIN, HIGH);
  if (msg == "OFF") digitalWrite(LED_PIN, LOW);
  String state = digitalRead(LED_PIN) == HIGH ? "ON" : "OFF";
  mqtt.publish(TOPIC_STATE, state.c_str(), true);   // retained: the last state is kept
```

Switch the LED, then **read the pin back** and report that. On the ESP32, `digitalRead` on an output pin returns the level it is driving, so the report is what the LED is actually doing. `true` makes it **retained**: anyone who subscribes later (the dashboard, Node-RED after a restart) gets the last state straight away.

### Wi-Fi and MQTT

`WiFi.begin`, the `while` loop that prints dots, `mqtt.setServer("broker.emqx.io", 1883)` and `connectMqtt()` are the same as in [Lab 12](../lab12.md#objects): join the Wi-Fi, then (re)connect to the public broker with a random client id.

`connectMqtt()` also does `mqtt.subscribe(TOPIC_SET)` after every (re)connection, so commands still arrive after a Wi-Fi hiccup.

## The Node-RED side

<div class="flow-draw"></div>

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `comment`, `function`, `mqtt in`, `mqtt out` | Nothing to install | 4.1 |
| node-red-contrib-telegrambot | `telegram command`, `telegram sender` | ☰ → Manage palette → Install → search `node-red-contrib-telegrambot` | 19.0.5 |

<!-- palette:end -->

### The journey of one message

1. You send `/on`. Node-RED's bot config polls Telegram every 300 ms and gets the message.
2. **/on** (`telegram command`) matches it and passes `{ chatId, content }` (plus the original message) to **command -> ON/OFF**.
3. That function remembers your chat id in flow context (`replyTo`) and outputs `ON`.
4. **led/set** (`mqtt out`) publishes `ON` to `ws/g01/led/set`; the broker passes it to the ESP32.
5. The ESP32 switches the LED and publishes `ON` (retained) to `ws/g01/led/state`.
6. **led/state** (`mqtt in`) → **tell the chat** stores the state and, because someone asked, replies *💡 The LED is ON* through **send to Telegram**.
7. `/status` → **status reply** answers from the stored state, without bothering the ESP32.

### Node by node

| Node | Palette type | What it does | Settings |
|---|---|---|---|
| **/on**, **/off** | `telegram command` | Catch the two commands | Command `/on` / `/off`; *strict* off (works in groups too) |
| **command -> ON/OFF** | `function` | Turns the command into `ON`/`OFF`, remembers who asked | |
| **led/set** | `mqtt out` | Sends the command to the ESP32 | Topic `ws/g01/led/set`, QoS 1, retain false |
| **led/state** | `mqtt in` | The ESP32's report | Topic `ws/g01/led/state`, QoS 1, output a string |
| **tell the chat** | `function` | Stores the state; answers whoever asked | |
| **/status** | `telegram command` | Catches `/status` | Command `/status` |
| **status reply** | `function` | Answers with the last reported state | |
| **send to Telegram** | `telegram sender` | Sends `msg.payload` to Telegram | Bot `my_iot_bot`; expects `msg.payload = { chatId, type: "message", content }` |
| **my_iot_bot** | `telegram bot` (config) | Your bot: token, who may use it | Token (a credential: not in the exported JSON), Chat IDs (empty = anyone), Update mode *polling*, every 300 ms |

### The function node: command -> ON/OFF

```javascript
// /on or /off arrived from Telegram: send ON/OFF to the ESP32 over MQTT.
const text = String(msg.originalMessage?.text || "").toLowerCase();   // "/on" or "/off"
const wanted = text.startsWith("/on") ? "ON" : "OFF";
flow.set("replyTo", msg.payload.chatId);   // remember who asked, to answer when the ESP32 reports
return { payload: wanted };
```

| Lines | What they do |
|---|---|
| `msg.originalMessage?.text` | The full text the user typed (`/on`, or `/on@g05_room_bot` in a group). `?.` avoids an error if it's missing. |
| `text.startsWith("/on") ? "ON" : "OFF"` | Both command nodes feed this one function: `/on…` means ON, anything else (`/off`) means OFF. |
| `flow.set("replyTo", msg.payload.chatId)` | Remember **who** asked, so the answer goes back to the right chat when the ESP32 reports. |
| `return { payload: wanted };` | A fresh message with just `ON` or `OFF`, which **led/set** publishes. |

### The function node: tell the chat

```javascript
// The ESP32 reported its real LED state: remember it, and answer whoever asked.
const state = String(msg.payload);           // "ON" or "OFF"
flow.set("ledState", state);
const chatId = flow.get("replyTo");
if (!chatId) return null;                    // nobody asked (e.g. the retained message at start-up)
flow.set("replyTo", null);
return { payload: { chatId: chatId, type: "message", content: state === "ON" ? "💡 The LED is ON" : "🌑 The LED is OFF" } };
```

| Lines | What they do |
|---|---|
| `flow.set("ledState", state)` | Keep the latest real state for `/status`. |
| `if (!chatId) return null;` | Nobody is waiting for an answer. This happens at start-up: the **retained** state arrives as soon as Node-RED subscribes, and nobody asked. |
| `flow.set("replyTo", null)` | Answer once, then forget, so the next report (e.g. from the dashboard switch) doesn't message you. |
| `return { payload: { chatId, type: "message", content: ... } }` | The message for **send to Telegram**: 💡 for ON, 🌑 for OFF. |

### The function node: status reply

```javascript
// /status: answer with the last state the ESP32 reported.
const state = flow.get("ledState");
msg.payload = {
    chatId: msg.payload.chatId,
    type: "message",
    content: state ? "The LED is " + state : "No report from the ESP32 yet. Is it running?"
};
return msg;
```

| Lines | What they do |
|---|---|
| `flow.get("ledState")` | The last state the ESP32 reported (kept by **tell the chat**). |
| `state ? ... : "No report from the ESP32 yet..."` | If nothing has ever been reported, say so instead of guessing. |

**Change `g01` to your group** in the MQTT nodes, and paste your bot token into **my_iot_bot**.

### Node-RED flow for this extra

Saved next to the sketch: [`firmware/extras/x11_telegram_control/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x11_telegram_control/nodered-flow.json). It opens on its own tab, **Extra 11: Control from Telegram**. It reuses the starter flow's broker settings and one shared bot config node (`my_iot_bot`), so Extras 10, 11 and 12 can all run together on one bot. It uses the same `led/set` and `led/state` topics as the starter flow's LED switch, so both control the same LED. The token is **not** in the file: you paste it after importing. ☰ → **Import** → select the file or paste it → **Import** → **Deploy**.

```json
[
  {
    "id": "x11_tab",
    "type": "tab",
    "label": "Extra 11: Control from Telegram",
    "disabled": false,
    "info": "Telegram /on and /off publish ON/OFF to ws/g01/led/set; the ESP32's report on ws/g01/led/state goes back to the chat. /status answers with the last reported state. Needs node-red-contrib-telegrambot and your bot token in the 'my_iot_bot' config node. Change g01 to your group.",
    "env": []
  },
  {
    "id": "x11_c1",
    "type": "comment",
    "z": "x11_tab",
    "name": "Extra 11) /on /off -> LED, the real state comes back to the chat",
    "info": "",
    "x": 290,
    "y": 40,
    "wires": []
  },
  {
    "id": "x11_on",
    "type": "telegram command",
    "z": "x11_tab",
    "name": "/on",
    "command": "/on",
    "description": "Switch the LED on",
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
    "y": 100,
    "wires": [
      [
        "x11_fn_cmd"
      ]
    ]
  },
  {
    "id": "x11_off",
    "type": "telegram command",
    "z": "x11_tab",
    "name": "/off",
    "command": "/off",
    "description": "Switch the LED off",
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
    "y": 160,
    "wires": [
      [
        "x11_fn_cmd"
      ]
    ]
  },
  {
    "id": "x11_fn_cmd",
    "type": "function",
    "z": "x11_tab",
    "name": "command -> ON/OFF",
    "func": "// /on or /off arrived from Telegram: send ON/OFF to the ESP32 over MQTT.\nconst text = String(msg.originalMessage?.text || \"\").toLowerCase();   // \"/on\" or \"/off\"\nconst wanted = text.startsWith(\"/on\") ? \"ON\" : \"OFF\";\nflow.set(\"replyTo\", msg.payload.chatId);   // remember who asked, to answer when the ESP32 reports\nreturn { payload: wanted };\n",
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
    "y": 130,
    "wires": [
      [
        "x11_out"
      ]
    ]
  },
  {
    "id": "x11_out",
    "type": "mqtt out",
    "z": "x11_tab",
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
    "y": 130,
    "wires": []
  },
  {
    "id": "x11_state",
    "type": "mqtt in",
    "z": "x11_tab",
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
    "y": 240,
    "wires": [
      [
        "x11_fn_state"
      ]
    ]
  },
  {
    "id": "x11_fn_state",
    "type": "function",
    "z": "x11_tab",
    "name": "tell the chat",
    "func": "// The ESP32 reported its real LED state: remember it, and answer whoever asked.\nconst state = String(msg.payload);           // \"ON\" or \"OFF\"\nflow.set(\"ledState\", state);\nconst chatId = flow.get(\"replyTo\");\nif (!chatId) return null;                    // nobody asked (e.g. the retained message at start-up)\nflow.set(\"replyTo\", null);\nreturn { payload: { chatId: chatId, type: \"message\", content: state === \"ON\" ? \"💡 The LED is ON\" : \"🌑 The LED is OFF\" } };\n",
    "outputs": 1,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [
      ""
    ],
    "x": 360,
    "y": 240,
    "wires": [
      [
        "x11_send"
      ]
    ]
  },
  {
    "id": "x11_status",
    "type": "telegram command",
    "z": "x11_tab",
    "name": "/status",
    "command": "/status",
    "description": "Is the LED on?",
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
        "x11_fn_status"
      ]
    ]
  },
  {
    "id": "x11_fn_status",
    "type": "function",
    "z": "x11_tab",
    "name": "status reply",
    "func": "// /status: answer with the last state the ESP32 reported.\nconst state = flow.get(\"ledState\");\nmsg.payload = {\n    chatId: msg.payload.chatId,\n    type: \"message\",\n    content: state ? \"The LED is \" + state : \"No report from the ESP32 yet. Is it running?\"\n};\nreturn msg;\n",
    "outputs": 1,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [
      ""
    ],
    "x": 360,
    "y": 300,
    "wires": [
      [
        "x11_send"
      ]
    ]
  },
  {
    "id": "x11_send",
    "type": "telegram sender",
    "z": "x11_tab",
    "name": "send to Telegram",
    "bot": "tg_bot",
    "haserroroutput": false,
    "outputs": 1,
    "x": 620,
    "y": 270,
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
Received ON
Received OFF
```

## Try this

- Use the **dashboard switch** from the starter flow, then send `/status`: Telegram sees the change, because both use the same topics.
- Register the commands so Telegram shows them as a menu: in @BotFather send `/setcommands`, pick your bot, and send `on - Switch the LED on`, `off - Switch the LED off`, `status - Is the LED on?` (one per line).
- Add a timeout: if no `led/state` arrives within 5 s of `/on`, reply *No answer: is the ESP32 online?* (a `trigger` node is perfect for this).
- Lock the bot: put your chat ids in **Chat IDs** of the bot config node, then ask a friend to send `/on`.

## If it doesn't work

| What you see | Why |
|---|---|
| `/on` gets no reply, but the LED switches | **led/state** topic doesn't match the sketch's `TOPIC_STATE` (group number). |
| `/on` gets no reply and the LED doesn't switch | The ESP32 is offline or on another group's topic. Check the Serial Monitor for `Received ON`. |
| A reply arrives for a dashboard click | You removed `flow.set("replyTo", null)`. |
| Log says *Token of my_iot_bot is not set* | Paste the token from BotFather into the **my_iot_bot** config node and Deploy. |
| Log says `409 Conflict: terminated by other getUpdates request` | The same token runs in another Node-RED (a teammate's, or a second tab of yours). Only one may use it. |
| The bot ignores you | Your chat id isn't in **Chat IDs** of the bot config node (leave it empty while testing), or you didn't press **Start** in the chat. |
{% endraw %}
