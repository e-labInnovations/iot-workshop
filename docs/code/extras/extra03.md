# Extra 3 code: Dimmer slider (LED brightness over MQTT)
{% raw %}

[← All sketches](../) · [All extras](./) · [Source: `firmware/extras/x03_dimmer`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x03_dimmer/x03_dimmer.ino) · [Next: Extra 4 →](extra04.md)

**What it does:** drag the **Brightness %** slider on your dashboard and the LED on your ESP32 dims or brightens to match, from anywhere. The ESP32 then reports the level it is really at, so every open dashboard (your phone, your friend's laptop) moves its slider too.

**New ideas:** PWM ("fake analog" brightness), sending a **number** over MQTT instead of ON/OFF, a retained *setting*, the dashboard slider.

## How it's connected

<div class="ns-doc" data-story="extra03" data-snoop="0"></div>

## Parts

Nothing extra: the on-board blue LED on GPIO 2 dims fine. An external LED + 220 Ω resistor on GPIO 2 is easier to see.

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](../libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | ESP32 core (built in) | Join the workshop Wi-Fi. |
| `<PubSubClient.h>` | Install: *PubSubClient* by Nick O'Leary | Talk to the MQTT broker. |

`analogWrite()` is built into the ESP32 core: no library.

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |
| PubSubClient | Nick O'Leary | Library Manager: search `PubSubClient`, pick the one *by Nick O'Leary* | 2.8 | [knolleary/pubsubclient](https://github.com/knolleary/pubsubclient) |

<!-- libs:end -->

## How PWM dims an LED

A GPIO pin can only be fully on (3.3 V) or fully off (0 V). To make the LED look half as bright, the ESP32 switches it on and off **1000 times a second** and changes how long each "on" lasts:

```
  25 %   █___█___█___█___   mostly off: dim
  50 %   ██__██__██__██__
 100 %   ████████████████   always on: full brightness
```

Your eye can't follow 1000 flashes a second, so it sees the average: a dimmer LED. That's **PWM** (pulse-width modulation). `analogWrite(pin, value)` does it in hardware: `value` goes from 0 (always off) to 255 (always on).

## What's new compared with Lab 12

| Lab 12 | Extra 3 |
|---|---|
| Message is `ON` / `OFF` | Message is a **number**, `0` to `100` |
| `digitalWrite(LED_PIN, HIGH/LOW)` | `analogWrite(LED_PIN, 0..255)`: PWM |
| Topics `led/set`, `led/state` | Topics `led/level`, `led/level/state` |
| Also sends DHT11 readings | Only the LED |

## The whole sketch

```cpp
// Extra 3: A dashboard slider dims the LED
//
// Broker: broker.emqx.io, port 1883 (public, no password, NOT encrypted)
//   subscribes  ws/<group>/led/level         0 to 100 (%) from the dashboard slider
//   publishes   ws/<group>/led/level/state   the level the LED is really at
//
// Needs:     nothing extra (on-board LED on GPIO 2; an external LED + 220 ohm on GPIO 2 looks better)
// Node-RED:  import nodered-flow.json from this folder (tab "Extra 3: Dimmer")
// Library:   "PubSubClient" by Nick O'Leary

#include <WiFi.h>
#include <PubSubClient.h>

#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
#define TOPIC_LEVEL   "ws/g01/led/level"          // change g01 to your group
#define TOPIC_STATE   "ws/g01/led/level/state"
#define LED_PIN       2

WiFiClient net;
PubSubClient mqtt(net);

// Called when a message arrives on a subscribed topic
void onMessage(char* topic, byte* payload, unsigned int length) {
  String msg = "";
  for (int i = 0; i < length; i++) msg += (char)payload[i];

  int level = constrain(msg.toInt(), 0, 100);     // percent, kept between 0 and 100
  analogWrite(LED_PIN, level * 255 / 100);        // PWM: 0 = off, 255 = full brightness
  Serial.println("Brightness " + String(level) + " %");

  mqtt.publish(TOPIC_STATE, String(level).c_str(), true);   // retained
}

void connectMqtt() {
  while (!mqtt.connected()) {
    Serial.print("MQTT connecting... ");
    String clientId = "esp32-" + String(random(100000));
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("connected");
      mqtt.subscribe(TOPIC_LEVEL);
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
  mqtt.loop();      // must run often: this is where the slider's messages arrive
}
```

## Line by line

### Comments, libraries and settings

```cpp
#include <WiFi.h>
#include <PubSubClient.h>

#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
#define TOPIC_LEVEL   "ws/g01/led/level"          // change g01 to your group
#define TOPIC_STATE   "ws/g01/led/level/state"
#define LED_PIN       2
```

Wi-Fi, two topics (change `g01` in both), and the LED pin. `led/level` carries the **command** (what the slider wants); `led/level/state` carries the **report** (what the LED really does). The same command/report pair as Lab 12's `led/set` and `led/state`.

```cpp
WiFiClient net;
PubSubClient mqtt(net);
```

The connection and the MQTT client, as in [Lab 12](../lab12.md#objects).

### The callback: `onMessage()`

```cpp
void onMessage(char* topic, byte* payload, unsigned int length) {
  String msg = "";
  for (int i = 0; i < length; i++) msg += (char)payload[i];
```

Runs whenever a slider value arrives. The payload is raw bytes without an end marker, so we copy it into a `String` one character at a time, exactly as in [Lab 12](../lab12.md#the-callback-onmessage).

```cpp
  int level = constrain(msg.toInt(), 0, 100);     // percent, kept between 0 and 100
```

- `msg.toInt()` turns the text `"70"` into the number `70`. Text that isn't a number gives `0`.
- `constrain(x, 0, 100)` clamps it: anything below 0 becomes 0, above 100 becomes 100. Anyone can publish to a public broker; this stops a stray `5000` from doing anything odd.

```cpp
  analogWrite(LED_PIN, level * 255 / 100);        // PWM: 0 = off, 255 = full brightness
```

Converts percent to the 0–255 range PWM uses: 100 % → 255, 50 % → 127, 0 % → 0. Multiply **before** dividing: `level / 100 * 255` would be 0 for everything below 100, because whole-number division throws away the fraction. The first call also sets the pin up for PWM (1000 Hz, 8 bits).

```cpp
  Serial.println("Brightness " + String(level) + " %");

  mqtt.publish(TOPIC_STATE, String(level).c_str(), true);   // retained
}
```

Print it, and report the level we actually set (after clamping) back on the state topic, **retained** so a dashboard opened later shows the right position. `.c_str()` turns the `String` into the plain C text `publish()` needs.

### `connectMqtt()`

```cpp
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("connected");
      mqtt.subscribe(TOPIC_LEVEL);
```

As in [Lab 12](../lab12.md#connecting-to-the-broker-connectmqtt): connect with a random id, then subscribe. Because the slider's messages are **retained**, the broker immediately sends the last level after we subscribe: reset the ESP32 and the LED comes back at the brightness you left it at.

### `setup()` and `loop()`

```cpp
  pinMode(LED_PIN, OUTPUT);
  ...
  mqtt.setServer("broker.emqx.io", 1883);
  mqtt.setCallback(onMessage);
```

Same as Lab 12: LED pin, Wi-Fi ([Lab 6](../lab06.md)), broker, and which function to call when a message arrives.

```cpp
void loop() {
  connectMqtt();
  mqtt.loop();      // must run often: this is where the slider's messages arrive
}
```

Nothing else to do: everything happens in the callback.

## The Node-RED side

<div class="flow-draw"></div>

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `comment`, `mqtt in`, `mqtt out` | Nothing to install | 4.1 |
| @flowfuse/node-red-dashboard | `ui-slider`, `ui-text` | ☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard` | 1.38.0 |

<!-- palette:end -->

These nodes are on their own tab, **Extra 3: Dimmer**. Import `nodered-flow.json` from the sketch's folder (see the end of this section).

### The journey of one slide

1. You drag the **Brightness %** slider to 70 and let go.
2. The slider sends `70` to **led/level**, which publishes it on `ws/g01/led/level`, retained.
3. The ESP32 receives it, sets the PWM and publishes `70` on `ws/g01/led/level/state`.
4. **led/level/state** receives it and sends it to two places: the slider (so every open dashboard moves to 70) and the **LED is at** text (`70 %`).

Messages that come *into* the slider only move it; they don't make it send again (*pass through* is off), so there's no loop.

### Node by node

| Node | Type | What it does | Settings |
|---|---|---|---|
| Extra 3) slider -> MQTT -> ESP32 PWM... | comment | A note for people | |
| Brightness | ui-slider | The slider on the dashboard | Label *Brightness %*, 0 to 100, step 5, sends **on release** (`end`), pass through off, group *Extra 3: Dimmer* |
| led/level | mqtt out | Sends the slider value to the ESP32 | Topic `ws/g01/led/level`, QoS 1, **retain on** |
| led/level/state | mqtt in | The ESP32's report | Topic `ws/g01/led/level/state`, QoS 1, UTF-8 string |
| LED is at | ui-text | Shows the real level | Format `{{msg.payload}} %` |

No function node: the slider's number goes straight out, and the report straight in.

**Why send on release?** With *continuous* output, one drag sends dozens of values and the ESP32 (and everyone else on the public broker) gets flooded. *On release* sends exactly one.

### Node-RED flow for this extra

Saved next to the sketch: [`firmware/extras/x03_dimmer/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x03_dimmer/nodered-flow.json). ☰ → **Import** → select the file or paste it → **Import** → **Deploy**. It opens on its own tab and adds an *Extra 3: Dimmer* group to your dashboard page. Its nodes have their own ids and its topics (`led/level`, `led/level/state`) are new, so it works **alongside** the starter flow without clashing. Change `g01` to your group in both MQTT nodes.

```json
[
  {
    "id": "x03_tab",
    "type": "tab",
    "label": "Extra 3: Dimmer",
    "disabled": false,
    "info": "A dashboard slider sets the LED brightness (0 to 100 %). Slider -> ws/g01/led/level (retained) -> ESP32 PWM. The ESP32 answers on ws/g01/led/level/state. Change g01 to your group.",
    "env": []
  },
  {
    "id": "x03_c1",
    "type": "comment",
    "z": "x03_tab",
    "name": "Extra 3) slider -> MQTT -> ESP32 PWM, and the real level back",
    "info": "The slider sends only when you let go (\"end\"), so the ESP32 isn't flooded. The level is retained, so a restarting ESP32 gets it back at once. The state topic moves the slider on every open dashboard.",
    "x": 260,
    "y": 40,
    "wires": []
  },
  {
    "id": "x03_slider",
    "type": "ui-slider",
    "z": "x03_tab",
    "group": "x03_grp",
    "name": "Brightness",
    "label": "Brightness %",
    "tooltip": "",
    "order": 1,
    "width": 0,
    "height": 0,
    "passthru": false,
    "outs": "end",
    "topic": "topic",
    "topicType": "msg",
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
    "x": 140,
    "y": 100,
    "wires": [
      [
        "x03_out"
      ]
    ]
  },
  {
    "id": "x03_out",
    "type": "mqtt out",
    "z": "x03_tab",
    "name": "led/level",
    "topic": "ws/g01/led/level",
    "qos": "1",
    "retain": "true",
    "respTopic": "",
    "contentType": "",
    "userProps": "",
    "correl": "",
    "expiry": "",
    "broker": "ws_broker",
    "x": 380,
    "y": 100,
    "wires": []
  },
  {
    "id": "x03_in",
    "type": "mqtt in",
    "z": "x03_tab",
    "name": "led/level/state",
    "topic": "ws/g01/led/level/state",
    "qos": "1",
    "datatype": "utf8",
    "broker": "ws_broker",
    "nl": false,
    "rap": true,
    "rh": 0,
    "inputs": 0,
    "x": 150,
    "y": 180,
    "wires": [
      [
        "x03_slider",
        "x03_t_level"
      ]
    ]
  },
  {
    "id": "x03_t_level",
    "type": "ui-text",
    "z": "x03_tab",
    "group": "x03_grp",
    "order": 2,
    "width": 0,
    "height": 0,
    "name": "LED is at",
    "label": "LED is at",
    "format": "{{msg.payload}} %",
    "layout": "row-spread",
    "style": false,
    "font": "",
    "fontSize": 16,
    "color": "#334155",
    "wrapText": false,
    "className": "",
    "x": 400,
    "y": 180,
    "wires": []
  },
  {
    "id": "x03_grp",
    "type": "ui-group",
    "name": "Extra 3: Dimmer",
    "page": "ws_ui_page",
    "width": "3",
    "height": "1",
    "order": 13,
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
Brightness 70 %
Brightness 25 %
Brightness 100 %
```

## Try this

- Set the slider to 5 % and 10 %: the steps look much bigger at the dark end. Eyes aren't linear. Try `analogWrite(LED_PIN, level * level * 255 / 10000)` for a smoother feel.
- Breathing LED: in Node-RED, an inject node every 100 ms plus a function that counts 0→100→0, wired to **led/level** (turn retain off for this).
- Combine with Lab 12: one sketch that listens to both `led/set` (ON = 100 %, OFF = 0 %) and `led/level`.
- Night light: in Node-RED, set the level from the light sensor (Extra 4 shows the cloud rule idea).

## If it doesn't work

| What you see | Why |
|---|---|
| LED only fully on or off | Old sketch still running, or `digitalWrite` instead of `analogWrite`. Check `Brightness ... %` on the Serial Monitor. |
| Slider moves, LED doesn't | Topic group id differs between the **led/level** node and the sketch, or the flow isn't deployed. |
| LED changes, slider jumps back | The ESP32 reports a different value: check the clamping, or another board publishes on the same state topic. |
| LED comes on at an old level after reset | That's the retained level working. Set the slider to 0 to change it. |
{% endraw %}
