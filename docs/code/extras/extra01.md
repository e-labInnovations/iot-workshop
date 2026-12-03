# Extra 1 code: Button → dashboard notification
{% raw %}

[← All sketches](../) · [All extras](./) · [Source: `firmware/extras/x01_button_notify`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x01_button_notify/x01_button_notify.ino) · [Next: Extra 2 →](extra02.md)

**What it does:** press the push button on your board and, a moment later, a notification pops up on your Node-RED dashboard: *Button pressed! (3)*. The dashboard also counts the presses and shows the time of the last one.

**New ideas:** reading a button with the ESP32's internal pull-up, ignoring contact bounce, an *event* message (something happened) instead of a *state* message (this is how things are), a Node-RED function with three outputs, a dashboard pop-up.

## How it's connected

<div class="ns-doc" data-story="extra01" data-snoop="0"></div>

## Parts

| Part | Wiring |
|---|---|
| Push button | One leg to **GPIO 19**, the other leg to **GND**. No resistor needed. |

Everything else is on the board. See [hardware](../../hardware.md).

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](../libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | ESP32 core (built in) | Join the workshop Wi-Fi. |
| `<PubSubClient.h>` | Install: *PubSubClient* by Nick O'Leary | Talk to the MQTT broker. |

No DHT library this time: this sketch only reads a button.

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |
| PubSubClient | Nick O'Leary | Library Manager: search `PubSubClient`, pick the one *by Nick O'Leary* | 2.8 | [knolleary/pubsubclient](https://github.com/knolleary/pubsubclient) |

<!-- libs:end -->

## What's new compared with Lab 12

| Lab 12 | Extra 1 |
|---|---|
| Publishes readings every 5 s | Publishes **only when something happens** (a press) |
| Subscribes to `led/set` | Subscribes to nothing: it only talks, never listens |
| Reads the DHT11 | Reads a **button** with `digitalRead` |
| `onMessage()` callback | No callback needed |

## The whole sketch

```cpp
// Extra 1: Press the button, get a notification on the dashboard
//
// Broker: broker.emqx.io, port 1883 (public, no password, NOT encrypted)
//   publishes   ws/<group>/button   "pressed", each time you press the button
//
// Needs:     push button between GPIO 19 and GND (no resistor: the ESP32's own pull-up is used)
// Node-RED:  import nodered-flow.json from this folder (tab "Extra 1: Button notification")
// Library:   "PubSubClient" by Nick O'Leary

#include <WiFi.h>
#include <PubSubClient.h>

#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
#define TOPIC_BUTTON  "ws/g01/button"     // change g01 to your group
#define BUTTON_PIN    19

WiFiClient net;
PubSubClient mqtt(net);
int lastState = HIGH;                     // HIGH = not pressed (the pull-up holds the pin high)
unsigned long lastChange = 0;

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
    if (state == LOW) {                                      // LOW = pressed
      mqtt.publish(TOPIC_BUTTON, "pressed");
      Serial.println("Button pressed: published");
    }
  }
}
```

## Line by line

### Comments, libraries and settings

```cpp
#include <WiFi.h>
#include <PubSubClient.h>
```

Wi-Fi and MQTT, exactly as in [Lab 12](../lab12.md#comments-and-libraries).

```cpp
#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
#define TOPIC_BUTTON  "ws/g01/button"     // change g01 to your group
#define BUTTON_PIN    19
```

Your Wi-Fi, the topic the presses go to, and the pin the button is on. Change `g01` to your group, or your presses will pop up on group 1's dashboard.

### Objects and variables

```cpp
WiFiClient net;
PubSubClient mqtt(net);
```

The network connection and the MQTT client that uses it. Same as [Lab 12](../lab12.md#objects).

```cpp
int lastState = HIGH;                     // HIGH = not pressed (the pull-up holds the pin high)
```

What the button pin read last time. We start with `HIGH` because that is what an **un-pressed** button reads (see `INPUT_PULLUP` below). We compare every new reading with this one to notice a **change**.

```cpp
unsigned long lastChange = 0;
```

When the pin last changed, in milliseconds since power-on (`millis()`). Used to ignore bounce.

### `connectMqtt()`

```cpp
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
```

Keeps trying until the broker accepts us, with a random client id. This is [Lab 11's](../lab11.md) version: there is **no** `subscribe()` because this sketch never listens.

### `setup()`

```cpp
  Serial.begin(115200);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
```

`INPUT_PULLUP` makes GPIO 19 an input **and** connects a resistor (about 45 kΩ) inside the chip from the pin to 3.3 V. So:

| Button | The pin is connected to | `digitalRead` gives |
|---|---|---|
| not pressed | 3.3 V, through the internal resistor | `HIGH` |
| pressed | GND, directly through the button | `LOW` |

That's why the button needs no resistor on the breadboard, and why **pressed = `LOW`**, which surprises everyone the first time. Without the pull-up, an un-pressed pin is connected to nothing ("floating") and reads random values.

```cpp
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");

  mqtt.setServer("broker.emqx.io", 1883);
```

Join the Wi-Fi ([explained in Lab 6](../lab06.md)) and set the public broker ([Lab 11](../lab11.md)).

### `loop()`

```cpp
  connectMqtt();
  mqtt.loop();
```

Reconnect if needed, and let the MQTT client do its housekeeping (keep-alive pings). `loop()` has no `delay()`, so it runs thousands of times a second: fast enough never to miss a press.

```cpp
  int state = digitalRead(BUTTON_PIN);
```

Read the button right now: `HIGH` (up) or `LOW` (pressed).

```cpp
  if (state != lastState && millis() - lastChange > 50) {   // ignore the 50 ms of contact bounce
```

Two conditions, both must be true (`&&`):

1. `state != lastState`: the pin **changed** since last time. We react to the change, not to "is pressed", otherwise holding the button would send hundreds of messages.
2. `millis() - lastChange > 50`: at least 50 ms since the last change. When metal contacts close they **bounce**: for a few milliseconds the pin flips `LOW HIGH LOW HIGH LOW`. Without this check one press could count as five.

```cpp
    lastChange = millis();
    lastState = state;
```

Remember when and to what it changed.

```cpp
    if (state == LOW) {                                      // LOW = pressed
      mqtt.publish(TOPIC_BUTTON, "pressed");
      Serial.println("Button pressed: published");
    }
```

A change to `LOW` means the button just went **down**: publish `pressed`. A change to `HIGH` (released) is ignored. The message is **not retained**: a press is a moment, not a state, so a dashboard that opens later should not see an old press.

## The Node-RED side

<div class="flow-draw"></div>

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `debug`, `comment`, `function`, `mqtt in` | Nothing to install | 4.1 |
| @flowfuse/node-red-dashboard | `ui-notification`, `ui-text` | ☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard` | 1.38.0 |

<!-- palette:end -->

These nodes are on their own tab, **Extra 1: Button notification**. Import `nodered-flow.json` from the sketch's folder (see the end of this section).

### The journey of one press

1. You press the button. The ESP32 publishes `pressed` on `ws/g01/button`.
2. The broker passes it to everyone subscribed: here, the **button** node in Node-RED.
3. **count presses** adds one to a counter and makes three messages, one per output.
4. Output 1 goes to the **pop-up** node: a notification appears on every open dashboard for 3 seconds.
5. Outputs 2 and 3 update the **Presses** and **Last press** texts in the *Extra 1: Button* group.
6. The **button** debug node shows the raw message in the Debug sidebar.

### Node by node

| Node | Type | What it does | Settings |
|---|---|---|---|
| Extra 1) ESP32 button -> MQTT -> dashboard pop-up | comment | A note for people | |
| button | mqtt in | Receives the presses | Topic `ws/g01/button`, QoS 1, output: UTF-8 string, broker `broker.emqx.io:1883` |
| count presses | function | Counts, and splits into three messages | 3 outputs: pop-up, count, time |
| button | debug | Shows each message in the Debug sidebar | `msg.payload` |
| pop-up | ui-notification | The dashboard pop-up | Top right, 3 s, with countdown and **Close** |
| Presses | ui-text | Number of presses | Group *Extra 1: Button* |
| Last press | ui-text | Time of the last press | Group *Extra 1: Button* |

### `count presses`

```javascript
// count the presses (kept in flow context, so it survives until Node-RED restarts)
const count = (flow.get("presses") || 0) + 1;
flow.set("presses", count);
const time = new Date().toLocaleTimeString();

return [
    { payload: "Button pressed! (" + count + ")" },   // 1: the pop-up
    { payload: count },                              // 2: "Presses" text
    { payload: time }                                // 3: "Last press" text
];
```

- `flow.get("presses")` reads a value stored in this **tab's** memory (flow context). The first time it doesn't exist yet and gives `undefined`, so `|| 0` turns that into 0. Add 1: this press's number.
- `flow.set("presses", count)` stores the new total for the next press. A normal variable would be forgotten as soon as the function ends.
- `new Date().toLocaleTimeString()` is the current time as text, like `9:14:10 PM`.
- `return [ a, b, c ]`: a function with **3 outputs** returns an array; message 1 leaves output 1, message 2 output 2, and so on. Each message is a new object with just a `payload`.

### Node-RED flow for this extra

Saved next to the sketch: [`firmware/extras/x01_button_notify/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x01_button_notify/nodered-flow.json). ☰ → **Import** → select the file or paste it → **Import** → **Deploy**. It opens on its own tab and adds an *Extra 1: Button* group to your dashboard page. Its nodes have their own ids, so it works **alongside** the starter flow, but note: the starter flow's *button toast* also listens on `ws/g01/button`, so you get **two** pop-ups per press if both are deployed. Disable one of them, or enjoy the double toast. Change `g01` to your group in the **button** node.

```json
[
  {
    "id": "x01_tab",
    "type": "tab",
    "label": "Extra 1: Button notification",
    "disabled": false,
    "info": "Press the button on the ESP32 (GPIO 19) and a notification pops up on the dashboard. Topic ws/g01/button: change g01 to your group.",
    "env": []
  },
  {
    "id": "x01_c1",
    "type": "comment",
    "z": "x01_tab",
    "name": "Extra 1) ESP32 button -> MQTT -> dashboard pop-up",
    "info": "The ESP32 publishes \"pressed\" on ws/g01/button. The function counts presses and makes three messages: the pop-up text, the count and the time.",
    "x": 240,
    "y": 40,
    "wires": []
  },
  {
    "id": "x01_in",
    "type": "mqtt in",
    "z": "x01_tab",
    "name": "button",
    "topic": "ws/g01/button",
    "qos": "1",
    "datatype": "utf8",
    "broker": "ws_broker",
    "nl": false,
    "rap": true,
    "rh": 0,
    "inputs": 0,
    "x": 120,
    "y": 100,
    "wires": [
      [
        "x01_fn",
        "x01_dbg"
      ]
    ]
  },
  {
    "id": "x01_fn",
    "type": "function",
    "z": "x01_tab",
    "name": "count presses",
    "func": "// count the presses (kept in flow context, so it survives until Node-RED restarts)\nconst count = (flow.get(\"presses\") || 0) + 1;\nflow.set(\"presses\", count);\nconst time = new Date().toLocaleTimeString();\n\nreturn [\n    { payload: \"Button pressed! (\" + count + \")\" },   // 1: the pop-up\n    { payload: count },                              // 2: \"Presses\" text\n    { payload: time }                                // 3: \"Last press\" text\n];",
    "outputs": 3,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [
      "pop-up",
      "count",
      "time"
    ],
    "x": 320,
    "y": 100,
    "wires": [
      [
        "x01_toast"
      ],
      [
        "x01_t_count"
      ],
      [
        "x01_t_time"
      ]
    ]
  },
  {
    "id": "x01_dbg",
    "type": "debug",
    "z": "x01_tab",
    "name": "button",
    "active": true,
    "tosidebar": true,
    "console": false,
    "tostatus": false,
    "complete": "payload",
    "targetType": "msg",
    "statusVal": "",
    "statusType": "auto",
    "x": 300,
    "y": 160,
    "wires": []
  },
  {
    "id": "x01_toast",
    "type": "ui-notification",
    "z": "x01_tab",
    "ui": "ws_ui_base",
    "position": "top right",
    "colorDefault": true,
    "color": "#000000",
    "displayTime": "3",
    "showCountdown": true,
    "outputs": 0,
    "allowDismiss": true,
    "dismissText": "Close",
    "allowConfirm": false,
    "confirmText": "Confirm",
    "raw": false,
    "className": "",
    "name": "pop-up",
    "x": 540,
    "y": 60,
    "wires": []
  },
  {
    "id": "x01_t_count",
    "type": "ui-text",
    "z": "x01_tab",
    "group": "x01_grp",
    "order": 1,
    "width": 0,
    "height": 0,
    "name": "Presses",
    "label": "Presses",
    "format": "{{msg.payload}}",
    "layout": "row-spread",
    "style": false,
    "font": "",
    "fontSize": 16,
    "color": "#334155",
    "wrapText": false,
    "className": "",
    "x": 540,
    "y": 100,
    "wires": []
  },
  {
    "id": "x01_t_time",
    "type": "ui-text",
    "z": "x01_tab",
    "group": "x01_grp",
    "order": 2,
    "width": 0,
    "height": 0,
    "name": "Last press",
    "label": "Last press",
    "format": "{{msg.payload}}",
    "layout": "row-spread",
    "style": false,
    "font": "",
    "fontSize": 16,
    "color": "#334155",
    "wrapText": false,
    "className": "",
    "x": 550,
    "y": 140,
    "wires": []
  },
  {
    "id": "x01_grp",
    "type": "ui-group",
    "name": "Extra 1: Button",
    "page": "ws_ui_page",
    "width": "3",
    "height": "1",
    "order": 11,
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
Button pressed: published
Button pressed: published
```

## Try this

- Hold the button down: only **one** message. Release: nothing. Now remove `&& millis() - lastChange > 50` and press quickly a few times: watch the count jump by more than one (bounce).
- Publish on **release** too: add an `else` that publishes `released`, and show it in Node-RED.
- Long press: measure how long the button was held (`millis()` at press and release) and publish `long` if it was more than 1 s. In Node-RED, send `long` to Lab 12's `led/set` as `ON`.
- Doorbell: in Node-RED, also send the press to a Telegram or e-mail node.

## If it doesn't work

| What you see | Why |
|---|---|
| `Button pressed` prints by itself, again and again | The button is not on GPIO 19 and GND, or `INPUT_PULLUP` is missing: the pin is floating. |
| Nothing prints when you press | The button is turned 90° on the breadboard: its two legs are already connected inside. Turn it, or use the diagonal legs. |
| Prints, but no pop-up | The topic in the sketch and in the **button** node differ (group id), or the flow isn't deployed. Check the Debug sidebar. |
| Two pop-ups per press | The starter flow's *button toast* listens to the same topic. See above. |
| `failed, state -2` | No internet on that Wi-Fi, or the broker is blocked. |
{% endraw %}
