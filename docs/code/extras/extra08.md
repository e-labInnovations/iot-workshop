# Extra 8 code: Morse messenger
{% raw %}

[← All sketches](../) · [All extras](./) · [Source: `firmware/extras/x08_morse`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x08_morse/x08_morse.ino) · [Next: Extra 9 →](extra09.md)

**What it does:** type a word on the dashboard, for example `SOS`. Node-RED sends it to the ESP32 over MQTT, and the ESP32 blinks it on its LED in **Morse code**: `... --- ...`. When it has finished, it tells the dashboard *Done: SOS*.

**New ideas:** sending **text** (not just ON/OFF) to a device, a lookup table (an array of strings), a "wait" that keeps MQTT alive, doing slow work in `loop()` instead of in the callback.

## How it's connected

<div class="ns-doc" data-story="extra08" data-snoop="0"></div>

## Parts

None to wire: the on-board LED on GPIO 2. An external LED on GPIO 2 is easier to read from across the room.

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](../libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | ESP32 core (built in) | Join the workshop Wi-Fi. Also provides `WiFiClient`. |
| `<PubSubClient.h>` | Install: *PubSubClient* by Nick O'Leary | Speaks MQTT: subscribe to the message, publish "done". |

No DHT library: this extra doesn't use the sensor.

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |
| PubSubClient | Nick O'Leary | Library Manager: search `PubSubClient`, pick the one *by Nick O'Leary* | 2.8 | [knolleary/pubsubclient](https://github.com/knolleary/pubsubclient) |

<!-- libs:end -->

## What's new compared with Lab 12

| | Lab 12 | Extra 8 |
|---|---|---|
| Command | `ON` / `OFF` | Any short text |
| Callback | Switches the LED right away | Only **saves** the text |
| `loop()` | Publishes readings every 5 s | Blinks the saved text, then publishes `done` |
| Waiting | `millis()` timer | `pause()`: waits while still running `mqtt.loop()` |

| Topic | Direction | Payload |
|---|---|---|
| `ws/g01/morse` | Node-RED → broker → ESP32 | The text, e.g. `SOS 1` |
| `ws/g01/morse/done` | ESP32 → broker → Node-RED | The same text, after blinking it |

## Morse code in one minute

Every letter is a short pattern of **dots** (short blinks) and **dashes** (long blinks). `E` is `.`, `T` is `-`, `S` is `...`, `O` is `---`. The timing is what makes it readable:

| Thing | Length | In this sketch |
|---|---|---|
| Dot | 1 unit | 200 ms |
| Dash | 3 units | 600 ms |
| Gap inside a letter | 1 unit | 200 ms |
| Gap between letters | 3 units | 600 ms |
| Gap between words | 7 units | 1400 ms |

## The whole sketch

```cpp
// Extra 8: Morse messenger
//
// Type a message on the dashboard: the ESP32 blinks it in Morse code on its LED.
//   subscribes  ws/<group>/morse        the text to blink (letters, digits, spaces)
//   publishes   ws/<group>/morse/done   the same text, when it has finished blinking
//
// Needs: nothing to wire (on-board LED on GPIO 2)
// Node-RED: import nodered-flow.json from this folder
// Library: "PubSubClient" by Nick O'Leary

#include <WiFi.h>
#include <PubSubClient.h>

#define WIFI_SSID    "IoT-Workshop"
#define WIFI_PASS    "change-me"
#define TOPIC_MORSE  "ws/g01/morse"        // change g01 to your group
#define TOPIC_DONE   "ws/g01/morse/done"
#define LED_PIN      2
#define DOT          200                   // ms; a dash is 3 dots long

// Morse code for A to Z and 0 to 9: "." is a short blink, "-" a long one
const char* LETTERS[26] = {
  ".-", "-...", "-.-.", "-..", ".", "..-.", "--.", "....", "..", ".---", "-.-", ".-..", "--",
  "-.", "---", ".--.", "--.-", ".-.", "...", "-", "..-", "...-", ".--", "-..-", "-.--", "--.."
};
const char* DIGITS[10] = {
  "-----", ".----", "..---", "...--", "....-", ".....", "-....", "--...", "---..", "----."
};

WiFiClient net;
PubSubClient mqtt(net);
String message = "";                       // the next text to blink ("" = nothing to do)

// Called when a message arrives on a subscribed topic
void onMessage(char* topic, byte* payload, unsigned int length) {
  message = "";
  for (int i = 0; i < length && i < 30; i++) message += (char)payload[i];
  Serial.println("Received " + message);
}

// Wait, but keep MQTT alive (a long message takes many seconds to blink)
void pause(int ms) {
  unsigned long start = millis();
  while (millis() - start < ms) {
    mqtt.loop();
    delay(1);
  }
}

// Blink one letter, e.g. ".-" for A
void blinkCode(const char* code) {
  for (int i = 0; code[i] != '\0'; i++) {
    digitalWrite(LED_PIN, HIGH);
    if (code[i] == '.') pause(DOT);
    else pause(DOT * 3);
    digitalWrite(LED_PIN, LOW);
    pause(DOT);                            // gap between blinks of one letter
  }
  pause(DOT * 2);                          // gap between letters: 3 dots in total
}

void sendMorse(String text) {
  text.toUpperCase();
  for (int i = 0; i < text.length(); i++) {
    char c = text[i];
    Serial.print(c);
    if (c >= 'A' && c <= 'Z') blinkCode(LETTERS[c - 'A']);
    if (c >= '0' && c <= '9') blinkCode(DIGITS[c - '0']);
    if (c == ' ') pause(DOT * 4);          // gap between words: 7 dots in total
  }
  Serial.println();
}

void connectMqtt() {
  while (!mqtt.connected()) {
    Serial.print("MQTT connecting... ");
    String clientId = "esp32-" + String(random(100000));
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("connected");
      mqtt.subscribe(TOPIC_MORSE);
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

  if (message != "") {
    String text = message;                 // take it, so a new message can arrive while we blink
    message = "";
    sendMorse(text);
    mqtt.publish(TOPIC_DONE, text.c_str());
  }
}
```

## Line by line

### Settings

```cpp
#define TOPIC_MORSE  "ws/g01/morse"        // change g01 to your group
#define TOPIC_DONE   "ws/g01/morse/done"
#define LED_PIN      2
#define DOT          200                   // ms; a dash is 3 dots long
```

The two topics, the LED pin, and the length of one **unit**. Everything else is a multiple of `DOT`, so changing this one number makes the whole message faster or slower.

### The Morse table

```cpp
const char* LETTERS[26] = {
  ".-", "-...", "-.-.", "-..", ".", "..-.", "--.", "....", "..", ".---", "-.-", ".-..", "--",
  "-.", "---", ".--.", "--.-", ".-.", "...", "-", "..-", "...-", ".--", "-..-", "-.--", "--.."
};
```

An **array** of 26 pieces of text, one per letter, in alphabet order: `LETTERS[0]` is A (`.-`), `LETTERS[1]` is B (`-...`), up to `LETTERS[25]` for Z. `const char*` is plain C text ([Code explained](../index.md#the-building-blocks-you-will-meet)); `const` because the table never changes.

```cpp
const char* DIGITS[10] = {
  "-----", ".----", "..---", "...--", "....-", ".....", "-....", "--...", "---..", "----."
};
```

The same for 0 to 9: `DIGITS[0]` is 0, `DIGITS[7]` is 7.

### Objects and the message box

```cpp
WiFiClient net;
PubSubClient mqtt(net);
String message = "";                       // the next text to blink ("" = nothing to do)
```

The MQTT client, and a **message box**: the callback puts the text here, and `loop()` takes it out and blinks it. Empty text means "nothing to do".

### The callback: `onMessage()`

```cpp
void onMessage(char* topic, byte* payload, unsigned int length) {
  message = "";
  for (int i = 0; i < length && i < 30; i++) message += (char)payload[i];
  Serial.println("Received " + message);
}
```

Copy the bytes into `message`, as in [Lab 12](../lab12.md#the-callback-onmessage), but at most 30 characters. That's all: **no blinking here**. Blinking takes seconds, and the callback runs *inside* `mqtt.loop()`. Doing slow work in a callback is a classic mistake; the short "save it and leave" style keeps the library happy.

### `pause()`: waiting without going deaf

```cpp
void pause(int ms) {
  unsigned long start = millis();
  while (millis() - start < ms) {
    mqtt.loop();
    delay(1);
  }
}
```

Like `delay(ms)`, but it keeps calling `mqtt.loop()` while it waits. A 20-letter message takes over 30 seconds to blink. With plain `delay`, the library couldn't answer the broker's keep-alive pings, and the broker would drop the connection after about 15 seconds. `delay(1)` gives the Wi-Fi a moment between checks.

### `blinkCode()`: one letter

```cpp
void blinkCode(const char* code) {
  for (int i = 0; code[i] != '\0'; i++) {
```

Walk through the letter's pattern, e.g. `.-`, one symbol at a time. C text ends with a hidden `'\0'` character, so "until `'\0'`" means "until the end".

```cpp
    digitalWrite(LED_PIN, HIGH);
    if (code[i] == '.') pause(DOT);
    else pause(DOT * 3);
    digitalWrite(LED_PIN, LOW);
    pause(DOT);                            // gap between blinks of one letter
  }
```

LED on, wait 1 unit for a dot or 3 for a dash, LED off, then a 1-unit gap.

```cpp
  pause(DOT * 2);                          // gap between letters: 3 dots in total
}
```

After the letter, wait 2 more units. With the 1-unit gap after the last blink, that's the 3-unit gap between letters.

### `sendMorse()`: the whole text

```cpp
void sendMorse(String text) {
  text.toUpperCase();
  for (int i = 0; i < text.length(); i++) {
    char c = text[i];
    Serial.print(c);
```

Make the text upper case (the table only has A to Z), then go through it one character at a time, printing each one as it's blinked.

```cpp
    if (c >= 'A' && c <= 'Z') blinkCode(LETTERS[c - 'A']);
```

Characters are numbers inside the computer, and A to Z are in order. So `c - 'A'` is 0 for A, 1 for B, 18 for S: exactly the position in `LETTERS`.

```cpp
    if (c >= '0' && c <= '9') blinkCode(DIGITS[c - '0']);
    if (c == ' ') pause(DOT * 4);          // gap between words: 7 dots in total
  }
  Serial.println();
}
```

The same trick for digits. A space adds 4 more units of darkness; with the 3 after the previous letter, that's the 7-unit gap between words. Anything else (like `!`) is skipped.

### `connectMqtt()` and `setup()`

```cpp
      mqtt.subscribe(TOPIC_MORSE);
```

The same as [Lab 12](../lab12.md#connecting-to-the-broker-connectmqtt), subscribing to `ws/g01/morse` after every (re)connect. `setup()` sets the LED pin as an output, joins Wi-Fi ([Lab 6](../lab06.md)), and points the client at `broker.emqx.io:1883` with `onMessage` as the callback.

### `loop()`

```cpp
  connectMqtt();
  mqtt.loop();
```

Reconnect if needed, and let messages arrive.

```cpp
  if (message != "") {
    String text = message;                 // take it, so a new message can arrive while we blink
    message = "";
    sendMorse(text);
    mqtt.publish(TOPIC_DONE, text.c_str());
  }
```

If the box has text: take it out and empty the box **before** blinking. While blinking, `pause()` keeps running `mqtt.loop()`, so a new message can land in the box; it will be blinked next time round instead of being lost. When finished, publish the text on `morse/done` so the dashboard knows.

## The Node-RED side

<div class="flow-draw"></div>

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `comment`, `function`, `mqtt in`, `mqtt out` | Nothing to install | 4.1 |
| @flowfuse/node-red-dashboard | `ui-text`, `ui-text-input` | ☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard` | 1.38.0 |

<!-- palette:end -->

### The journey of one message

1. You type `sos 1!` in **Message to blink** and press Enter.
2. **check message** cleans it up to `SOS 1` (upper case, only letters, digits and spaces, at most 20 characters) and sends three messages:
   - `SOS 1` to **morse**, which publishes it to `ws/g01/morse`;
   - `Sending SOS 1...` to **Status**;
   - `... --- ... / .----` to **Morse code**, so you can follow the blinks.
3. The ESP32 blinks it, then publishes `SOS 1` to `ws/g01/morse/done`.
4. **morse/done** receives it, **show done** turns it into `Done: SOS 1`, and **Status** shows that.

### Node by node

| Node | Palette type | What it does | Settings |
|---|---|---|---|
| **Message to blink** | `ui-text-input` | A text box on the dashboard | Sends when you press Enter (not on every key), clear button on |
| **check message** | `function` | Cleans the text, makes the Morse preview | 3 outputs: to ESP32, status, morse code |
| **morse** | `mqtt out` | Publishes the text | Topic `ws/g01/morse`, QoS 1, retain false |
| **Status**, **Morse code** | `ui-text` | One line each on the card | Group *Extra 8: Morse messenger* |
| **morse/done** | `mqtt in` | Hears when the ESP32 has finished | Topic `ws/g01/morse/done`, QoS 1, output text |
| **show done** | `function` | Writes `Done: ...` | |

Why not retained? A retained `morse` message would be blinked again every time the ESP32 reconnects.

### The function node "check message"

```javascript
const text = String(msg.payload || "").toUpperCase().replace(/[^A-Z0-9 ]/g, "").trim().slice(0, 20);
```

One line, read left to right: take the payload as text (empty if missing), make it upper case, **remove** everything that isn't a letter, digit or space (`/[^A-Z0-9 ]/g` is a *regular expression*: "any character not in this list, everywhere"), trim spaces at both ends, keep at most 20 characters.

```javascript
if (!text) return [null, { payload: "Type letters, digits or spaces" }, null];
```

Nothing left (for example you typed `###`)? Send nothing to the ESP32 (`null` on output 1), a hint to **Status** (output 2), nothing to **Morse code**.

```javascript
const CODE = {
    A: ".-", B: "-...", ...
    0: "-----", 1: ".----", ...
};
```

The same table as the sketch, written as a JavaScript **object**: look up `CODE["S"]` and you get `...`.

```javascript
const morse = text.split("").map(c => c === " " ? "/" : CODE[c]).join(" ");
```

`split("")` breaks `SOS 1` into single characters; `map` swaps each for its code (a space becomes `/`, the usual way to write a word gap); `join(" ")` glues them back with spaces: `... --- ... / .----`.

```javascript
return [
    { payload: text },                         // to the ESP32
    { payload: "Sending " + text + "..." },    // status on the dashboard
    { payload: morse }                         // the code itself
];
```

Three outputs, three messages.

### The function node "show done"

```javascript
msg.payload = "Done: " + msg.payload;
return msg;
```

Add `Done: ` in front of the text the ESP32 sent back. It goes to the same **Status** line, replacing *Sending...*.

### Node-RED flow for this extra

Saved next to the sketch: [`firmware/extras/x08_morse/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/extras/x08_morse/nodered-flow.json). It opens on its own tab, **Extra 8: Morse messenger**, and adds the card *Extra 8: Morse messenger* to your dashboard page. Import it (☰ → **Import** → select the file or paste it → **Import** → **Deploy**). It can sit next to the starter flow: its node ids and topics (`morse`, `morse/done`) are its own. Change `g01` in both MQTT nodes to your group. Needs `@flowfuse/node-red-dashboard`.

```json
[
  {
    "id": "x08_tab",
    "type": "tab",
    "label": "Extra 8: Morse messenger",
    "disabled": false,
    "info": "Type a message on the dashboard; the ESP32 blinks it in Morse code. Topics ws/g01/morse and ws/g01/morse/done: change g01 to your group.",
    "env": []
  },
  {
    "id": "x08_c1",
    "type": "comment",
    "z": "x08_tab",
    "name": "Extra 8) dashboard text -> ws/g01/morse -> LED blinks it",
    "info": "The ESP32 publishes the text again on ws/g01/morse/done when it has finished.",
    "x": 260,
    "y": 40,
    "wires": []
  },
  {
    "id": "x08_txt",
    "type": "ui-text-input",
    "z": "x08_tab",
    "group": "x08_grp",
    "name": "Message to blink",
    "label": "Message to blink",
    "order": 1,
    "width": 0,
    "height": 0,
    "topic": "topic",
    "topicType": "msg",
    "mode": "text",
    "tooltip": "Letters, digits and spaces, up to 20",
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
    "x": 150,
    "y": 100,
    "wires": [
      [
        "x08_check"
      ]
    ]
  },
  {
    "id": "x08_check",
    "type": "function",
    "z": "x08_tab",
    "name": "check message",
    "func": "// Only letters, digits and spaces can be blinked. Keep it short: a letter takes up to 3 s.\nconst text = String(msg.payload || \"\").toUpperCase().replace(/[^A-Z0-9 ]/g, \"\").trim().slice(0, 20);\nif (!text) return [null, { payload: \"Type letters, digits or spaces\" }, null];\n\n// show the dots and dashes on the dashboard too\nconst CODE = {\n    A: \".-\", B: \"-...\", C: \"-.-.\", D: \"-..\", E: \".\", F: \"..-.\", G: \"--.\", H: \"....\", I: \"..\",\n    J: \".---\", K: \"-.-\", L: \".-..\", M: \"--\", N: \"-.\", O: \"---\", P: \".--.\", Q: \"--.-\", R: \".-.\",\n    S: \"...\", T: \"-\", U: \"..-\", V: \"...-\", W: \".--\", X: \"-..-\", Y: \"-.--\", Z: \"--..\",\n    0: \"-----\", 1: \".----\", 2: \"..---\", 3: \"...--\", 4: \"....-\",\n    5: \".....\", 6: \"-....\", 7: \"--...\", 8: \"---..\", 9: \"----.\"\n};\nconst morse = text.split(\"\").map(c => c === \" \" ? \"/\" : CODE[c]).join(\" \");\n\nreturn [\n    { payload: text },                         // to the ESP32\n    { payload: \"Sending \" + text + \"...\" },    // status on the dashboard\n    { payload: morse }                         // the code itself\n];",
    "outputs": 3,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "x": 360,
    "y": 100,
    "wires": [
      [
        "x08_out"
      ],
      [
        "x08_status"
      ],
      [
        "x08_code"
      ]
    ],
    "outputLabels": [
      "to ESP32",
      "status",
      "morse code"
    ]
  },
  {
    "id": "x08_out",
    "type": "mqtt out",
    "z": "x08_tab",
    "name": "morse",
    "topic": "ws/g01/morse",
    "qos": "1",
    "retain": "false",
    "respTopic": "",
    "contentType": "",
    "userProps": "",
    "correl": "",
    "expiry": "",
    "broker": "ws_broker",
    "x": 590,
    "y": 60,
    "wires": []
  },
  {
    "id": "x08_status",
    "type": "ui-text",
    "z": "x08_tab",
    "group": "x08_grp",
    "order": 2,
    "width": 0,
    "height": 0,
    "name": "Status",
    "label": "Status",
    "format": "{{msg.payload}}",
    "layout": "row-spread",
    "style": false,
    "font": "",
    "fontSize": 16,
    "color": "#334155",
    "wrapText": false,
    "className": "",
    "x": 590,
    "y": 100,
    "wires": []
  },
  {
    "id": "x08_code",
    "type": "ui-text",
    "z": "x08_tab",
    "group": "x08_grp",
    "order": 3,
    "width": 0,
    "height": 0,
    "name": "Morse code",
    "label": "Morse code",
    "format": "{{msg.payload}}",
    "layout": "row-spread",
    "style": false,
    "font": "",
    "fontSize": 16,
    "color": "#334155",
    "wrapText": false,
    "className": "",
    "x": 600,
    "y": 140,
    "wires": []
  },
  {
    "id": "x08_done",
    "type": "mqtt in",
    "z": "x08_tab",
    "name": "morse/done",
    "topic": "ws/g01/morse/done",
    "qos": "1",
    "datatype": "utf8",
    "broker": "ws_broker",
    "nl": false,
    "rap": true,
    "rh": 0,
    "inputs": 0,
    "x": 150,
    "y": 200,
    "wires": [
      [
        "x08_fdone"
      ]
    ]
  },
  {
    "id": "x08_fdone",
    "type": "function",
    "z": "x08_tab",
    "name": "show done",
    "func": "// The ESP32 sends the text back on morse/done when it has finished blinking\nmsg.payload = \"Done: \" + msg.payload;\nreturn msg;",
    "outputs": 1,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "x": 370,
    "y": 200,
    "wires": [
      [
        "x08_status"
      ]
    ]
  },
  {
    "id": "x08_grp",
    "type": "ui-group",
    "name": "Extra 8: Morse messenger",
    "page": "ws_ui_page",
    "width": "6",
    "height": "1",
    "order": 18,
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
Received SOS 1
SOS 1
```

The second line appears one letter at a time, as each letter is blinked.

## Try this

- Change `DOT` to `100`: twice as fast. Can your partner still read it?
- Send `SOS` to another group's topic from MQTTX or the live MQTT slide.
- Add a buzzer (or a second LED) on another pin and beep along with the blinks.
- Put a `ui-text` on the dashboard that shows each letter as it's blinked: publish it from `sendMorse()` on a new topic.

## If it doesn't work

| What you see | Why |
|---|---|
| Status says *Sending...* and nothing blinks | The group in **morse** doesn't match `TOPIC_MORSE`, or the ESP32 isn't connected. |
| It blinks but Status never says *Done* | The group in **morse/done** doesn't match `TOPIC_DONE`. |
| *Type letters, digits or spaces* | Only A to Z, 0 to 9 and spaces can be blinked. |
| A long message stops halfway, then `MQTT connecting...` | Something replaced `pause()` with `delay()`: the broker dropped the silent client. |
| Two messages sent quickly, only the second blinks | The second arrived before the first started; the box holds one message. Wait for *Done* between messages. |
{% endraw %}
