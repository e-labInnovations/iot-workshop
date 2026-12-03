# Extra 9 code: Friend's button
{% raw %}

[← All sketches](../) · [All extras](./) · [Source: `firmware/extras/x09_friend_button`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x09_friend_button/x09_friend_button.ino) · [Next: Extra 10 →](extra10.md)

**What it does:** pair up with another group. When you press **your** button, **their** LED switches; when they press theirs, yours does. The dashboard has a **Poke my friend** button that does the same from your phone, and a pop-up tells you when your own board was poked.

**New ideas:** topics as **addresses**: publishing to someone else's topic, two devices that never talk directly but only through the broker, a debounced push button, joining text in `#define`s.

## How it's connected

<div class="ns-doc tall" data-story="extra09" data-snoop="0"></div>

## Parts

- Push button between **GPIO 19** and **GND** (no resistor needed: the ESP32's internal pull-up is used).
- LED: the on-board one on GPIO 2.

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](../libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | ESP32 core (built in) | Join the workshop Wi-Fi. Also provides `WiFiClient`. |
| `<PubSubClient.h>` | Install: *PubSubClient* by Nick O'Leary | Speaks MQTT: publish the poke, subscribe to your own. |

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |
| PubSubClient | Nick O'Leary | Library Manager: search `PubSubClient`, pick the one *by Nick O'Leary* | 2.8 | [knolleary/pubsubclient](https://github.com/knolleary/pubsubclient) |

<!-- libs:end -->

## What's new compared with Lab 12

| | Lab 12 | Extra 9 |
|---|---|---|
| Who sends commands | Your dashboard | Your **friend's** button or dashboard |
| Publishes to | Your own topics | Your friend's topic (`ws/g02/poke`) **and** your own (`poke/seen`) |
| Input | Dashboard only | A real push button, read with `digitalRead` |
| LED command | `ON` / `OFF` | Any message = **toggle** (flip) |

Two boards, set up as a pair:

| | Group g01's sketch | Group g02's sketch |
|---|---|---|
| `MY_GROUP` | `"g01"` | `"g02"` |
| `FRIEND` | `"g02"` | `"g01"` |
| Button publishes to | `ws/g02/poke` | `ws/g01/poke` |
| Listens on | `ws/g01/poke` | `ws/g02/poke` |

## The whole sketch

```cpp
// Extra 9: Friend's button
//
// Pair up with another group. Your button switches THEIR LED, their button switches YOURS.
//   publishes   ws/<FRIEND>/poke         "toggle" when you press your button
//   subscribes  ws/<MY_GROUP>/poke       someone poked you: toggle the LED
//   publishes   ws/<MY_GROUP>/poke/seen  your LED's new state, ON or OFF
//
// Needs: push button between GPIO 19 and GND (on-board LED on GPIO 2)
// Node-RED: import nodered-flow.json from this folder
// Library: "PubSubClient" by Nick O'Leary

#include <WiFi.h>
#include <PubSubClient.h>

#define WIFI_SSID   "IoT-Workshop"
#define WIFI_PASS   "change-me"
#define MY_GROUP    "g01"                  // your group
#define FRIEND      "g02"                  // the group you pair up with
#define LED_PIN     2
#define BUTTON_PIN  19

// Text written side by side is joined into one: "ws/" "g01" "/poke" = "ws/g01/poke"
#define TOPIC_POKE_ME      "ws/" MY_GROUP "/poke"
#define TOPIC_SEEN         "ws/" MY_GROUP "/poke/seen"
#define TOPIC_POKE_FRIEND  "ws/" FRIEND "/poke"

WiFiClient net;
PubSubClient mqtt(net);
bool ledOn = false;
bool lastButton = HIGH;                    // HIGH = not pressed (pull-up)
unsigned long lastChange = 0;

// Called when a message arrives on a subscribed topic: someone poked us
void onMessage(char* topic, byte* payload, unsigned int length) {
  ledOn = !ledOn;
  digitalWrite(LED_PIN, ledOn ? HIGH : LOW);
  Serial.println(ledOn ? "Poked! LED ON" : "Poked! LED OFF");
  mqtt.publish(TOPIC_SEEN, ledOn ? "ON" : "OFF");
}

void connectMqtt() {
  while (!mqtt.connected()) {
    Serial.print("MQTT connecting... ");
    String clientId = "esp32-" + String(random(100000));
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("connected");
      mqtt.subscribe(TOPIC_POKE_ME);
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
  pinMode(BUTTON_PIN, INPUT_PULLUP);       // reads LOW while pressed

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
  mqtt.loop();

  bool now = digitalRead(BUTTON_PIN);
  if (now != lastButton && millis() - lastChange > 50) {   // ignore the 50 ms of contact bounce
    lastChange = millis();
    lastButton = now;
    if (now == LOW) {                      // just pressed
      mqtt.publish(TOPIC_POKE_FRIEND, "toggle");
      Serial.println("Poked " FRIEND);
    }
  }
}
```

## Line by line

### Settings

```cpp
#define MY_GROUP    "g01"                  // your group
#define FRIEND      "g02"                  // the group you pair up with
#define LED_PIN     2
#define BUTTON_PIN  19
```

Your group, your friend's group, and the two pins. Agree with the other group: each of you puts *your own* group in `MY_GROUP` and *theirs* in `FRIEND`.

```cpp
#define TOPIC_POKE_ME      "ws/" MY_GROUP "/poke"
#define TOPIC_SEEN         "ws/" MY_GROUP "/poke/seen"
#define TOPIC_POKE_FRIEND  "ws/" FRIEND "/poke"
```

A neat C trick: text in quotes written **side by side** is glued together by the compiler. After `MY_GROUP` is replaced by `"g01"`, the first line reads `"ws/" "g01" "/poke"`, which becomes `"ws/g01/poke"`. So you only change the group in one place.

### Objects and variables

```cpp
WiFiClient net;
PubSubClient mqtt(net);
bool ledOn = false;
bool lastButton = HIGH;                    // HIGH = not pressed (pull-up)
unsigned long lastChange = 0;
```

The MQTT client, the LED's current state (we must remember it to *flip* it), what the button read last time, and when it last changed (for debouncing, below).

### The callback: someone poked us

```cpp
void onMessage(char* topic, byte* payload, unsigned int length) {
  ledOn = !ledOn;
  digitalWrite(LED_PIN, ledOn ? HIGH : LOW);
```

We only subscribe to one topic, so any message here is a poke, whatever it says. `!ledOn` flips true to false and back. `ledOn ? HIGH : LOW` means "if `ledOn`, then `HIGH`, otherwise `LOW`".

```cpp
  Serial.println(ledOn ? "Poked! LED ON" : "Poked! LED OFF");
  mqtt.publish(TOPIC_SEEN, ledOn ? "ON" : "OFF");
}
```

Print it, and report the new state on `ws/g01/poke/seen`, so your dashboard can show it. Publishing from inside the callback is fine with PubSubClient (Lab 12 does it too).

### `connectMqtt()`

```cpp
      mqtt.subscribe(TOPIC_POKE_ME);
```

As in [Lab 12](../lab12.md#connecting-to-the-broker-connectmqtt): connect with a random client ID and, after every (re)connect, subscribe to **your own** poke topic.

### `setup()`

```cpp
  pinMode(LED_PIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT_PULLUP);       // reads LOW while pressed
```

`INPUT_PULLUP` turns on a resistor inside the ESP32 that pulls the pin up to 3.3 V. The button connects the pin to GND when pressed. So: **not pressed = `HIGH`**, **pressed = `LOW`**. It feels backwards, but it means no extra resistor on the breadboard.

The rest joins Wi-Fi ([Lab 6](../lab06.md)) and sets the broker and the callback, as in Lab 12.

### `loop()`: reading the button

```cpp
  connectMqtt();
  mqtt.loop();
```

Reconnect if needed, and let pokes arrive.

```cpp
  bool now = digitalRead(BUTTON_PIN);
  if (now != lastButton && millis() - lastChange > 50) {   // ignore the 50 ms of contact bounce
    lastChange = millis();
    lastButton = now;
```

Read the button. Act only when it **changed** since last time, and only if the last change was more than 50 ms ago. Why? A button's metal contacts **bounce**: one press looks like several very fast presses for a few milliseconds. Without this check, one press could poke your friend three times (on, off, on). This is called **debouncing**.

```cpp
    if (now == LOW) {                      // just pressed
      mqtt.publish(TOPIC_POKE_FRIEND, "toggle");
      Serial.println("Poked " FRIEND);
    }
  }
```

If the change was to `LOW`, the button was just **pressed** (we ignore the release). Publish `toggle` to your friend's topic. `"Poked " FRIEND` uses the same side-by-side text trick: it prints `Poked g02`.

## The Node-RED side

<div class="flow-draw"></div>

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `comment`, `function`, `mqtt in`, `mqtt out` | Nothing to install | 4.1 |
| @flowfuse/node-red-dashboard | `ui-button`, `ui-notification`, `ui-text`, `ui-text-input` | ☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard` | 1.38.0 |

<!-- palette:end -->

### The journey of a dashboard poke

1. You type your friend's group, for example `g02`, in **Friend's group** and press Enter. **remember friend** checks it looks like a group and saves it in flow context. **Last action** shows *Friend: g02*.
2. You press **Poke my friend**. The button sends `toggle`.
3. **address the poke** builds the topic `ws/g02/poke` from the saved group and puts it in `msg.topic`.
4. **friend's poke** (`mqtt out` with **no topic of its own**) publishes to whatever `msg.topic` says. The friend's ESP32 flips its LED.

### The journey of being poked

1. Your friend presses their button (or their dashboard button). Your ESP32 flips its LED and publishes `ON` or `OFF` to `ws/g01/poke/seen`.
2. **poke/seen** receives it. **My LED** shows `ON`/`OFF`, and **who poked?** writes a sentence for **poked toast**, a pop-up on your dashboard.

### Node by node

| Node | Palette type | What it does | Settings |
|---|---|---|---|
| **Friend's group** | `ui-text-input` | Where you type `g02` | Sends on Enter |
| **remember friend** | `function` | Checks and saves the group | Saves `flow.friend` |
| **Poke my friend** | `ui-button` | The dashboard button | Payload `toggle` (string) |
| **address the poke** | `function` | Builds the friend's topic | 2 outputs: to the friend, status |
| **friend's poke** | `mqtt out` | Publishes the poke | **Topic empty**: uses `msg.topic`; QoS 1, retain false |
| **Last action** | `ui-text` | What just happened | |
| **poke/seen** | `mqtt in` | Your board's report | Topic `ws/g01/poke/seen`, output text |
| **My LED** | `ui-text` | Your LED's state | |
| **who poked?** | `function` | Writes the pop-up text | |
| **poked toast** | `ui-notification` | Pop-up, top right, 4 s | |

### The function node "remember friend"

```javascript
const friend = String(msg.payload || "").trim().toLowerCase();
```

What you typed, as text, without spaces at the ends, in small letters (so `G02 ` becomes `g02`).

```javascript
if (!/^g\d+$/.test(friend)) {
    msg.payload = "A group looks like g02";
    return msg;
}
```

A regular expression check: `^g\d+$` means "starts with `g`, then one or more digits, then the end". Anything else gets a hint instead of being saved, so a typo can't send pokes into nowhere.

```javascript
flow.set("friend", friend);
msg.payload = "Friend: " + friend;
return msg;
```

Save it in flow context, where **address the poke** can find it later, and show it.

### The function node "address the poke"

```javascript
const friend = flow.get("friend");
if (!friend) return [null, { payload: "Type your friend's group first, e.g. g02" }];
```

No friend saved yet? Send nothing to MQTT (`null` on output 1) and a hint to **Last action** (output 2).

```javascript
// mqtt out has no topic of its own, so it uses msg.topic
msg.topic = "ws/" + friend + "/poke";
msg.payload = "toggle";
return [msg, { payload: "Poked " + friend + "!" }];
```

Build the address and the message, then send it out of output 1 to MQTT and a confirmation out of output 2. This is the key idea of this extra: **the topic decides who receives the message**, and Node-RED can pick it at run time.

### The function node "who poked?"

```javascript
msg.payload = "Your board was poked! Its LED is now " + msg.payload;
return msg;
```

Turn `ON` into *Your board was poked! Its LED is now ON* for the pop-up. MQTT messages don't say who sent them, so we can only say *that* it was poked.

### Node-RED flow for this extra

Saved next to the sketch: [`firmware/extras/x09_friend_button/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x09_friend_button/nodered-flow.json). It opens on its own tab, **Extra 9: Friend's button**, and adds the card *Extra 9: Friend's button* to your dashboard page. Import it (☰ → **Import** → select the file or paste it → **Import** → **Deploy**). It can sit next to the starter flow: its node ids and topics (`poke`, `poke/seen`) are its own. Change `g01` in **poke/seen** to your group. Needs `@flowfuse/node-red-dashboard`.

```json
[
  {
    "id": "x09_tab",
    "type": "tab",
    "label": "Extra 9: Friend's button",
    "disabled": false,
    "info": "Pair up with another group. 'Poke my friend' sends toggle to ws/<friend>/poke; your board reports on ws/g01/poke/seen. Change g01 to your group in the mqtt in node.",
    "env": []
  },
  {
    "id": "x09_c1",
    "type": "comment",
    "z": "x09_tab",
    "name": "Extra 9) poke your friend's board, see when yours is poked",
    "info": "The friend's group is typed on the dashboard and kept in flow context; the topic is built in 'address the poke'.",
    "x": 270,
    "y": 40,
    "wires": []
  },
  {
    "id": "x09_friend",
    "type": "ui-text-input",
    "z": "x09_tab",
    "group": "x09_grp",
    "name": "Friend's group",
    "label": "Friend's group",
    "order": 1,
    "width": 0,
    "height": 0,
    "topic": "topic",
    "topicType": "msg",
    "mode": "text",
    "tooltip": "e.g. g02",
    "delay": 300,
    "passthru": false,
    "sendOnDelay": false,
    "sendOnBlur": false,
    "sendOnEnter": true,
    "className": "",
    "clearable": true,
    "sendOnClear": false,
    "icon": "",
    "iconPosition": "left",
    "iconInnerPosition": "inside",
    "x": 140,
    "y": 100,
    "wires": [
      [
        "x09_fsave"
      ]
    ]
  },
  {
    "id": "x09_fsave",
    "type": "function",
    "z": "x09_tab",
    "name": "remember friend",
    "func": "// Remember which group is your friend, e.g. \"g02\"\nconst friend = String(msg.payload || \"\").trim().toLowerCase();\nif (!/^g\\d+$/.test(friend)) {\n    msg.payload = \"A group looks like g02\";\n    return msg;\n}\nflow.set(\"friend\", friend);\nmsg.payload = \"Friend: \" + friend;\nreturn msg;",
    "outputs": 1,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "x": 350,
    "y": 100,
    "wires": [
      [
        "x09_t_last"
      ]
    ]
  },
  {
    "id": "x09_btn",
    "type": "ui-button",
    "z": "x09_tab",
    "group": "x09_grp",
    "name": "Poke my friend",
    "label": "Poke my friend",
    "order": 2,
    "width": 0,
    "height": 0,
    "emulateClick": false,
    "tooltip": "",
    "color": "",
    "bgcolor": "",
    "className": "",
    "icon": "hand-pointing-up",
    "iconPosition": "left",
    "payload": "toggle",
    "payloadType": "str",
    "topic": "topic",
    "topicType": "msg",
    "buttonColor": "",
    "textColor": "",
    "iconColor": "",
    "enableClick": true,
    "enablePointerdown": false,
    "pointerdownPayload": "",
    "pointerdownPayloadType": "str",
    "enablePointerup": false,
    "pointerupPayload": "",
    "pointerupPayloadType": "str",
    "x": 140,
    "y": 160,
    "wires": [
      [
        "x09_poke"
      ]
    ]
  },
  {
    "id": "x09_poke",
    "type": "function",
    "z": "x09_tab",
    "name": "address the poke",
    "func": "const friend = flow.get(\"friend\");\nif (!friend) return [null, { payload: \"Type your friend's group first, e.g. g02\" }];\n\n// mqtt out has no topic of its own, so it uses msg.topic\nmsg.topic = \"ws/\" + friend + \"/poke\";\nmsg.payload = \"toggle\";\nreturn [msg, { payload: \"Poked \" + friend + \"!\" }];",
    "outputs": 2,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "x": 350,
    "y": 160,
    "wires": [
      [
        "x09_out"
      ],
      [
        "x09_t_last"
      ]
    ],
    "outputLabels": [
      "to the friend",
      "status"
    ]
  },
  {
    "id": "x09_out",
    "type": "mqtt out",
    "z": "x09_tab",
    "name": "friend's poke",
    "topic": "",
    "qos": "1",
    "retain": "false",
    "respTopic": "",
    "contentType": "",
    "userProps": "",
    "correl": "",
    "expiry": "",
    "broker": "ws_broker",
    "x": 590,
    "y": 140,
    "wires": []
  },
  {
    "id": "x09_t_last",
    "type": "ui-text",
    "z": "x09_tab",
    "group": "x09_grp",
    "order": 3,
    "width": 0,
    "height": 0,
    "name": "Last action",
    "label": "Last action",
    "format": "{{msg.payload}}",
    "layout": "row-spread",
    "style": false,
    "font": "",
    "fontSize": 16,
    "color": "#334155",
    "wrapText": false,
    "className": "",
    "x": 600,
    "y": 180,
    "wires": []
  },
  {
    "id": "x09_seen",
    "type": "mqtt in",
    "z": "x09_tab",
    "name": "poke/seen",
    "topic": "ws/g01/poke/seen",
    "qos": "1",
    "datatype": "utf8",
    "broker": "ws_broker",
    "nl": false,
    "rap": true,
    "rh": 0,
    "inputs": 0,
    "x": 140,
    "y": 260,
    "wires": [
      [
        "x09_t_led",
        "x09_fpoked"
      ]
    ]
  },
  {
    "id": "x09_t_led",
    "type": "ui-text",
    "z": "x09_tab",
    "group": "x09_grp",
    "order": 4,
    "width": 0,
    "height": 0,
    "name": "My LED",
    "label": "My LED",
    "format": "{{msg.payload}}",
    "layout": "row-spread",
    "style": false,
    "font": "",
    "fontSize": 16,
    "color": "#334155",
    "wrapText": false,
    "className": "",
    "x": 350,
    "y": 240,
    "wires": []
  },
  {
    "id": "x09_fpoked",
    "type": "function",
    "z": "x09_tab",
    "name": "who poked?",
    "func": "// Our own board was poked (by the friend's button or the friend's dashboard)\nmsg.payload = \"Your board was poked! Its LED is now \" + msg.payload;\nreturn msg;",
    "outputs": 1,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "x": 360,
    "y": 280,
    "wires": [
      [
        "x09_toast"
      ]
    ]
  },
  {
    "id": "x09_toast",
    "type": "ui-notification",
    "z": "x09_tab",
    "ui": "ws_ui_base",
    "position": "top right",
    "colorDefault": true,
    "color": "#000000",
    "displayTime": "4",
    "showCountdown": true,
    "outputs": 0,
    "allowDismiss": true,
    "dismissText": "Close",
    "allowConfirm": false,
    "confirmText": "Confirm",
    "raw": false,
    "className": "",
    "name": "poked toast",
    "x": 560,
    "y": 280,
    "wires": []
  },
  {
    "id": "x09_grp",
    "type": "ui-group",
    "name": "Extra 9: Friend's button",
    "page": "ws_ui_page",
    "width": "6",
    "height": "1",
    "order": 19,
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
  }
]
```

## On the Serial Monitor (115200 baud)

```
....... Wi-Fi connected
MQTT connecting... connected
Poked g02
Poked! LED ON
Poked! LED OFF
```

`Poked g02` when you press your button; `Poked! LED ...` when your friend presses theirs.

## Try this

- Make a group of three: publish to two friends' topics from one button press.
- Send a **count** instead of `toggle` and blink the LED that many times.
- Combine with [Extra 8](extra08.md): your button sends `HI` to your friend's `morse` topic.
- Long press (held more than 1 s) sends a different message: compare `millis()` at press and release.

## If it doesn't work

| What you see | Why |
|---|---|
| Press the button, nothing prints | Button not between GPIO 19 and GND, or on the wrong breadboard rows (the two legs on the same side are often already connected). |
| `Poked g02` prints but the friend's LED doesn't change | Your `FRIEND` isn't their `MY_GROUP`, or their board isn't connected. |
| One press flips the LED twice | Bounce: make the `50` bigger, e.g. `100`. |
| Dashboard says *Type your friend's group first* | Type the group in **Friend's group** and press **Enter** (Node-RED forgets it on restart). |
| **My LED** never updates | The group in **poke/seen** doesn't match `MY_GROUP`. |
{% endraw %}
