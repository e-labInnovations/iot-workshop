# Extra 4 code: Night light in the cloud
{% raw %}

[← All sketches](../) · [All extras](./) · [Source: `firmware/extras/x04_night_light`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x04_night_light/x04_night_light.ino) · [Next: Extra 5 →](extra05.md)

**What it does:** the ESP32 measures the light and sends it to the broker every 2 seconds. It never decides anything itself. **Node-RED** compares the light with a slider on the dashboard ("dark below 30 %") and sends `ON` or `OFF` back. Cover the light sensor with your hand and the LED turns on; take your hand away and it turns off.

**The point:** the rule lives **in the cloud**. Change the slider on your phone and the night light behaves differently, without touching the ESP32 or uploading anything. Real smart-home systems work like this.

## How it's connected

<div class="ns-doc" data-story="extra04" data-snoop="0"></div>

## Parts

| Part | Wiring |
|---|---|
| LDR + 10 kΩ resistor | LDR from 3V3 to GPIO 34, 10 kΩ from GPIO 34 to GND ([hardware](../../hardware.md#wiring)) |
| LED | the on-board LED on GPIO 2 (nothing to wire) |

## The topics

| Topic | Direction | Payload | Who sends it |
|---|---|---|---|
| `ws/g01/light` | ESP32 → Node-RED | `0` to `100` (light in %) | the ESP32, every 2 s |
| `ws/g01/led/set` | Node-RED → ESP32 | `ON` or `OFF` | the rule in Node-RED, only when the decision changes |
| `ws/g01/led/state` | ESP32 → Node-RED | `ON` or `OFF` | the ESP32, after it really switched the LED |

`led/set` and `led/state` are the same topics as [Lab 12](../lab12.md). So if the starter flow is also running, its **LED** switch on the dashboard moves along with the night light.

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](../libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | ESP32 core (built in) | Join the workshop Wi-Fi, and provides `WiFiClient`. |
| `<PubSubClient.h>` | Install: *PubSubClient* by Nick O'Leary | Talks MQTT: connect, publish, subscribe. |

No DHT library this time: `analogRead` is built in.

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |
| PubSubClient | Nick O'Leary | Library Manager: search `PubSubClient`, pick the one *by Nick O'Leary* | 2.8 | [knolleary/pubsubclient](https://github.com/knolleary/pubsubclient) |

<!-- libs:end -->

## What's new compared with Lab 12

| Lab 12 | Extra 4 |
|---|---|
| Reads the DHT11, publishes JSON to `sensors` every 5 s | Reads the **LDR** with `analogRead`, publishes a plain number to `light` every **2 s** |
| `#include <DHT.h>`, `DHT dht(4, DHT11);`, `dht.begin();` | gone |
| The dashboard **switch** sends `ON`/`OFF` | a **rule** in Node-RED sends `ON`/`OFF` |

Everything else (Wi-Fi, `connectMqtt()`, `onMessage()`, `led/state`) is the same as Lab 12.

## The whole sketch

```cpp
// Extra 4: Night light in the cloud
//
// The ESP32 only measures and obeys. Node-RED decides.
//   publishes   ws/<group>/light     light level 0..100 % every 2 s
//   subscribes  ws/<group>/led/set   ON / OFF from Node-RED's rule
//   publishes   ws/<group>/led/state the LED's real state
//
// Needs: LDR from 3V3 to GPIO 34, 10 kΩ from GPIO 34 to GND. LED: on-board (GPIO 2).
// Node-RED: import nodered-flow.json from this folder (tab "Extra 4: Night light in the cloud").
// Library: "PubSubClient" by Nick O'Leary

#include <WiFi.h>
#include <PubSubClient.h>

#define WIFI_SSID    "IoT-Workshop"
#define WIFI_PASS    "change-me"
#define TOPIC_LIGHT  "ws/g01/light"        // change g01 to your group
#define TOPIC_SET    "ws/g01/led/set"
#define TOPIC_STATE  "ws/g01/led/state"
#define LDR_PIN      34
#define LED_PIN      2

WiFiClient net;
PubSubClient mqtt(net);
unsigned long lastSend = 0;

// Called when Node-RED sends ON or OFF
void onMessage(char* topic, byte* payload, unsigned int length) {
  String msg = "";
  for (int i = 0; i < length; i++) msg += (char)payload[i];
  Serial.println("Node-RED says " + msg);

  if (msg == "ON") digitalWrite(LED_PIN, HIGH);
  if (msg == "OFF") digitalWrite(LED_PIN, LOW);
  mqtt.publish(TOPIC_STATE, msg.c_str(), true);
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
  mqtt.loop();

  if (millis() - lastSend > 2000) {
    lastSend = millis();
    int light = analogRead(LDR_PIN) * 100 / 4095;   // 0 = dark, 100 = bright
    mqtt.publish(TOPIC_LIGHT, String(light).c_str());
    Serial.println("Light " + String(light) + " %");
  }
}
```

## Line by line

### Settings

```cpp
#define TOPIC_LIGHT  "ws/g01/light"        // change g01 to your group
#define TOPIC_SET    "ws/g01/led/set"
#define TOPIC_STATE  "ws/g01/led/state"
#define LDR_PIN      34
#define LED_PIN      2
```

Three topics, and two pins. `LDR_PIN` is **GPIO 34**: one of the pins with an analog-to-digital converter (ADC) that keeps working while Wi-Fi is on. Change `g01` to your group in all three topics. `WIFI_SSID` and `WIFI_PASS` are the workshop Wi-Fi, as in [Lab 6](../lab06.md).

### Objects

```cpp
WiFiClient net;
PubSubClient mqtt(net);
unsigned long lastSend = 0;
```

A plain TCP connection, the MQTT client that uses it, and the time of the last reading (for the 2-second timer). Same as [Lab 12](../lab12.md#objects), minus the DHT object.

### `onMessage()`: Node-RED has decided

```cpp
void onMessage(char* topic, byte* payload, unsigned int length) {
  String msg = "";
  for (int i = 0; i < length; i++) msg += (char)payload[i];
  Serial.println("Node-RED says " + msg);

  if (msg == "ON") digitalWrite(LED_PIN, HIGH);
  if (msg == "OFF") digitalWrite(LED_PIN, LOW);
  mqtt.publish(TOPIC_STATE, msg.c_str(), true);
}
```

Exactly Lab 12's callback, explained [there](../lab12.md#the-callback-onmessage): build the text from the bytes, switch the LED, report the real state back with the **retain** flag. The only difference is who sends the command: a rule instead of your finger on a switch. The ESP32 can't tell the difference, and doesn't need to.

### `connectMqtt()` and `setup()`

Connect to `broker.emqx.io:1883` with a random client ID and subscribe to `led/set`; join Wi-Fi; register `onMessage`. Unchanged from [Lab 12](../lab12.md#connecting-to-the-broker-connectmqtt), except there's no `dht.begin()`.

### `loop()`: measure, send

```cpp
void loop() {
  connectMqtt();
  mqtt.loop();
```

Reconnect if the connection dropped, then let PubSubClient receive messages. `mqtt.loop()` must run often, so there is no `delay()` in `loop()`.

```cpp
  if (millis() - lastSend > 2000) {
    lastSend = millis();
```

The non-blocking timer from Lab 12, now every **2000 ms**. A night light should react within a couple of seconds.

```cpp
    int light = analogRead(LDR_PIN) * 100 / 4095;   // 0 = dark, 100 = bright
```

`analogRead` gives **0 to 4095** (the ESP32's ADC has 12 bits). Multiplying by 100 and dividing by 4095 turns it into a **percentage**, which is easier to reason about on the dashboard ("dark below 30 %"). The multiplication comes first on purpose: `analogRead(...) / 4095` alone would be 0 for every reading except full brightness, because whole-number division throws away the fraction.

With the LDR on the 3V3 side and the resistor to GND, **more light = higher number**. Some LDR modules are wired the other way round; then dark gives a high number and you'd flip the rule in Node-RED.

```cpp
    mqtt.publish(TOPIC_LIGHT, String(light).c_str());
    Serial.println("Light " + String(light) + " %");
```

Send the number as text, for example `42`. No JSON needed for a single value. Node-RED turns `"42"` back into the number 42.

## The Node-RED side

<div class="flow-draw"></div>

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `inject`, `comment`, `function`, `mqtt in`, `mqtt out` | Nothing to install | 4.1 |
| @flowfuse/node-red-dashboard | `ui-slider`, `ui-text` | ☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard` | 1.38.0 |

<!-- palette:end -->

### The journey of one reading

1. The ESP32 publishes `12` to `ws/g01/light` (your hand covers the sensor).
2. **light** (`mqtt in`) receives it and passes it to the function **dark? -> LED**.
3. The function compares 12 with the slider's value, 30: 12 < 30, so the LED should be `ON`.
4. Last time it decided `OFF`, so this is a **change**: output 1 sends `ON` to **led/set**, which publishes it to `ws/g01/led/set`.
5. The ESP32 switches the LED on and reports `ON` on `ws/g01/led/state`; **led/state** shows it on the dashboard.
6. Every reading also updates the **Rule** text on the dashboard (output 2), so you can watch the numbers.

Two seconds later the next reading, `11`, gives `ON` again. That's no change, so nothing is sent to the ESP32: only the text updates.

### Node by node

| Node | Palette type | What it does | Settings |
|---|---|---|---|
| **start at 30 %** | `inject` | Sets the starting threshold when you deploy | Once, after 1 s; payload `30` (number), topic `threshold` |
| **dark below %** | `ui-slider` | The threshold on the dashboard | 0 to 100, step 5, topic `threshold`; sends when you **release** the slider; pass through off |
| **light** | `mqtt in` | The ESP32's light readings | Topic `ws/g01/light`, QoS 1, output text |
| **dark? -> LED** | `function` | The rule (code below) | 2 outputs: `ON/OFF to led/set`, `status` |
| **led/set** | `mqtt out` | Sends the decision to the ESP32 | Topic `ws/g01/led/set`, QoS 1, retain false |
| **Rule** | `ui-text` | Shows "light 12 %, dark below 30 %: LED ON" | Group *Extra 4: Night light* |
| **led/state** → **LED (from the ESP32)** | `mqtt in` → `ui-text` | What the LED really is | Topic `ws/g01/led/state` |

The inject node also feeds the slider, so the slider shows 30 when the dashboard opens instead of 0.

### The function node: dark? -> LED

```javascript
// Two kinds of message arrive here: the slider (topic "threshold") and light readings.
if (msg.topic === "threshold") {
    flow.set("threshold", Number(msg.payload));   // remember the slider position
    return null;                                  // nothing to send yet
}

const light = Number(msg.payload);                // "42" from the ESP32 -> 42
const threshold = flow.get("threshold") ?? 30;    // 30 % until the slider is moved
const want = light < threshold ? "ON" : "OFF";    // the whole rule: dark -> light on

const status = { payload: `light ${light} %, dark below ${threshold} %: LED ${want}` };

if (want === flow.get("last")) return [null, status];   // no change: don't repeat ON, ON, ON...
flow.set("last", want);
return [{ payload: want }, status];               // output 1 -> led/set, output 2 -> dashboard
```

| Lines | What they do |
|---|---|
| `if (msg.topic === "threshold")` | Two kinds of message arrive at this node. The slider (and the start-up inject) sends topic `threshold`; MQTT messages have the topic `ws/g01/light`. The topic tells them apart. |
| `flow.set("threshold", Number(msg.payload))` | **Flow context** is a small memory shared by all nodes on this tab. It keeps the threshold between messages. `Number(...)` makes sure it's a number, not text. |
| `return null;` | Returning `null` means "send nothing". A slider move only changes the setting; the next light reading uses it. |
| `const light = Number(msg.payload);` | The reading arrives as the text `"42"`; `Number` makes it `42` so `<` compares numbers. |
| `flow.get("threshold") ?? 30` | Read the setting back. `??` means "if there's nothing stored yet, use 30". |
| `light < threshold ? "ON" : "OFF"` | The whole rule, in one line: dark → on, otherwise off. `a ? b : c` means "if a then b else c". |
| `const status = ...` | A line of text for the dashboard. The backticks `` ` `` make a *template string*: `${light}` is replaced by the value. |
| `if (want === flow.get("last")) return [null, status];` | If the decision is the same as last time, send **nothing** to output 1 and only the status to output 2. Without this, the ESP32 would get `ON, ON, ON...` every 2 seconds. |
| `flow.set("last", want);` | Remember this decision for next time. |
| `return [{ payload: want }, status];` | A function with 2 outputs returns an **array**: the first item goes out of output 1 (to **led/set**), the second out of output 2 (to **Rule**). |

**Change `g01` to your group** in all three MQTT nodes (**light**, **led/set**, **led/state**): double-click each, edit the topic, **Deploy**.

### Node-RED flow for this extra

Saved next to the sketch: [`firmware/extras/x04_night_light/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x04_night_light/nodered-flow.json). It opens on its own tab, **Extra 4: Night light in the cloud**, and adds the card *Extra 4: Night light* to your dashboard page. It reuses the starter flow's broker and dashboard settings, so you can import it next to the starter flow (when Node-RED says some nodes already exist, keep the existing ones). It shares `ws/g01/led/set` and `ws/g01/led/state` with the starter flow's **LED** switch. ☰ → **Import** → select the file or paste it → **Import** → **Deploy**.

```json
[
  {
    "id": "x04_tab",
    "type": "tab",
    "label": "Extra 4: Night light in the cloud",
    "disabled": false,
    "info": "The ESP32 sends its light level to ws/g01/light. This flow decides: below the slider's value, it publishes ON to ws/g01/led/set, otherwise OFF. Change g01 to your group in every MQTT node.",
    "env": []
  },
  {
    "id": "x04_c1",
    "type": "comment",
    "z": "x04_tab",
    "name": "Extra 4) ESP32 sends light %, Node-RED decides the LED",
    "info": "",
    "x": 260,
    "y": 40,
    "wires": []
  },
  {
    "id": "x04_def",
    "type": "inject",
    "z": "x04_tab",
    "name": "start at 30 %",
    "props": [
      {
        "p": "payload"
      },
      {
        "p": "topic",
        "vt": "str"
      }
    ],
    "repeat": "",
    "crontab": "",
    "once": true,
    "onceDelay": "1",
    "topic": "threshold",
    "payload": "30",
    "payloadType": "num",
    "x": 140,
    "y": 100,
    "wires": [
      [
        "x04_sl",
        "x04_fn"
      ]
    ]
  },
  {
    "id": "x04_sl",
    "type": "ui-slider",
    "z": "x04_tab",
    "group": "x04_grp",
    "name": "dark below %",
    "label": "Dark below %",
    "tooltip": "",
    "order": 1,
    "width": 0,
    "height": 0,
    "passthru": false,
    "outs": "end",
    "topic": "threshold",
    "topicType": "str",
    "thumbLabel": true,
    "showTicks": "always",
    "min": 0,
    "max": 100,
    "step": 5,
    "className": "",
    "iconPrepend": "",
    "iconAppend": "",
    "color": "",
    "colorTrack": "",
    "colorThumb": "",
    "showTextField": false,
    "x": 340,
    "y": 100,
    "wires": [
      [
        "x04_fn"
      ]
    ]
  },
  {
    "id": "x04_in",
    "type": "mqtt in",
    "z": "x04_tab",
    "name": "light",
    "topic": "ws/g01/light",
    "qos": "1",
    "datatype": "utf8",
    "broker": "ws_broker",
    "nl": false,
    "rap": true,
    "rh": 0,
    "inputs": 0,
    "x": 130,
    "y": 160,
    "wires": [
      [
        "x04_fn"
      ]
    ]
  },
  {
    "id": "x04_fn",
    "type": "function",
    "z": "x04_tab",
    "name": "dark? -> LED",
    "func": "// Two kinds of message arrive here: the slider (topic \"threshold\") and light readings.\nif (msg.topic === \"threshold\") {\n    flow.set(\"threshold\", Number(msg.payload));   // remember the slider position\n    return null;                                  // nothing to send yet\n}\n\nconst light = Number(msg.payload);                // \"42\" from the ESP32 -> 42\nconst threshold = flow.get(\"threshold\") ?? 30;    // 30 % until the slider is moved\nconst want = light < threshold ? \"ON\" : \"OFF\";    // the whole rule: dark -> light on\n\nconst status = { payload: `light ${light} %, dark below ${threshold} %: LED ${want}` };\n\nif (want === flow.get(\"last\")) return [null, status];   // no change: don't repeat ON, ON, ON...\nflow.set(\"last\", want);\nreturn [{ payload: want }, status];               // output 1 -> led/set, output 2 -> dashboard\n",
    "outputs": 2,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [
      "ON/OFF to led/set",
      "status"
    ],
    "x": 560,
    "y": 140,
    "wires": [
      [
        "x04_out"
      ],
      [
        "x04_txt"
      ]
    ]
  },
  {
    "id": "x04_out",
    "type": "mqtt out",
    "z": "x04_tab",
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
    "x": 780,
    "y": 120,
    "wires": []
  },
  {
    "id": "x04_txt",
    "type": "ui-text",
    "z": "x04_tab",
    "group": "x04_grp",
    "order": 2,
    "width": 0,
    "height": 0,
    "name": "Rule",
    "label": "Rule",
    "format": "{{msg.payload}}",
    "layout": "row-spread",
    "style": false,
    "font": "",
    "fontSize": 16,
    "color": "#334155",
    "wrapText": true,
    "className": "",
    "x": 770,
    "y": 160,
    "wires": []
  },
  {
    "id": "x04_state",
    "type": "mqtt in",
    "z": "x04_tab",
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
        "x04_txt2"
      ]
    ]
  },
  {
    "id": "x04_txt2",
    "type": "ui-text",
    "z": "x04_tab",
    "group": "x04_grp",
    "order": 3,
    "width": 0,
    "height": 0,
    "name": "LED (from the ESP32)",
    "label": "LED (from the ESP32)",
    "format": "{{msg.payload}}",
    "layout": "row-spread",
    "style": false,
    "font": "",
    "fontSize": 16,
    "color": "#334155",
    "wrapText": true,
    "className": "",
    "x": 380,
    "y": 240,
    "wires": []
  },
  {
    "id": "x04_grp",
    "type": "ui-group",
    "name": "Extra 4: Night light",
    "page": "ws_ui_page",
    "width": "4",
    "height": "1",
    "order": 14,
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
Light 63 %
Light 62 %
Light 11 %
Node-RED says ON
Light 10 %
Light 58 %
Node-RED says OFF
```

## Try this

- Move the slider to 70 % while the room is normal: the LED turns on with no hand over the sensor. You changed the device's behaviour from your phone.
- Make it a **real** night light: only turn on between 18:00 and 06:00 (combine with [Extra 6](extra06.md)'s clock code).
- Add **hysteresis**: turn on below 30 % but off only above 40 %. Near the edge the LED stops flickering. (Hint: compare with `threshold` when the LED is off, with `threshold + 10` when it's on.)
- Turn it around: what would change if the rule lived on the ESP32 instead? (Faster, works without internet, but changing it needs a new upload.)

## If it doesn't work

| What you see | Why |
|---|---|
| `Light 0 %` all the time | The LDR isn't on GPIO 34, or the 10 kΩ resistor is missing. Check the wiring. |
| `Light 100 %` all the time | LDR and resistor swapped, or the module powered from 5 V. Use 3V3. |
| Dark gives a **high** number | Your LDR module is wired the other way round. In the function, swap `"ON"` and `"OFF"`. |
| Light readings print but no `Node-RED says` | The topic in the **light** node doesn't match `TOPIC_LIGHT` (check the group), or the flow isn't deployed. |
| The **Rule** text changes but the LED doesn't | `led/set` topic or group differs between the flow and the sketch. |
| The LED flickers on and off | The light is right at the threshold. Move the slider, or add the hysteresis from *Try this*. |
{% endraw %}
