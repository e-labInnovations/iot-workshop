# Lab 2 code: Scan the air

[← All sketches](./) · [Lab 2 steps](../lab-guide.md#lab-2-scan-the-air-10-min) · [Source: `firmware/lab02_wifi_scan`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab02_wifi_scan/lab02_wifi_scan.ino) · [Next: Lab 3 →](lab03.md)

**What it does:** every 5 seconds, lists all the Wi-Fi networks the ESP32 can hear, with the signal strength of each one.

**New ideas:** the Wi-Fi radio, `#include`, Wi-Fi modes, signal strength (RSSI), `for` loops.

## How it's connected

<div class="ns-doc tall" data-story="lab02" data-snoop="0"></div>

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | Built into the ESP32 Arduino core (nothing to install) | The ESP32 has a Wi-Fi radio inside the chip. This library is the remote control for it: turn it on, scan, join a network, make a hotspot. Here we only use the scan part. |

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |

Nothing to install from the Library Manager.

<!-- libs:end -->

## The whole sketch

```cpp
// Lab 2: List the Wi-Fi networks around you

#include <WiFi.h>

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
}

void loop() {
  Serial.println("Scanning...");
  int count = WiFi.scanNetworks();

  for (int i = 0; i < count; i++) {
    Serial.print(WiFi.SSID(i));
    Serial.print("   ");
    Serial.print(WiFi.RSSI(i));   // signal: -30 great ... -90 very weak
    Serial.println(" dBm");
  }

  Serial.println();
  delay(5000);
}
```

## Line by line

### The library

```cpp
// Lab 2: List the Wi-Fi networks around you

#include <WiFi.h>
```

A comment, then `#include <WiFi.h>`: "copy in the Wi-Fi library so this sketch can use it". After this line, an object called `WiFi` is available everywhere in the sketch. The angle brackets `< >` mean "an installed library", not a file in this folder.

### `setup()`: runs once

```cpp
void setup() {
  Serial.begin(115200);
```

Start the Serial Monitor link at 115200 baud, exactly as in [Lab 1](lab01.md#setup-runs-once).

```cpp
  WiFi.mode(WIFI_STA);
}
```

Switches the radio on in **station mode** (`STA`). The ESP32's radio can work in three ways:

| Mode | Meaning | Used in |
|---|---|---|
| `WIFI_STA` | **Station**: behaves like a phone or laptop, it can scan and join a network | Labs 2, 6, 8 onward |
| `WIFI_AP` | **Access point**: behaves like a router, makes its own Wi-Fi | Labs 3, 4 |
| `WIFI_AP_STA` | Both at the same time | Lab 7 |

Scanning is something a station does, so we pick `WIFI_STA`. We don't join anything yet; the radio just listens.

### `loop()`: scan, print, wait

```cpp
void loop() {
  Serial.println("Scanning...");
```

Print a line so you can see when each scan starts.

```cpp
  int count = WiFi.scanNetworks();
```

The radio hops through all Wi-Fi channels and listens for routers announcing themselves (they send a small "beacon" message about 10 times a second). This takes about 2 to 3 seconds, and the sketch waits here until it's done. The result is the **number of networks found**, stored in the whole-number variable `count`. The library also remembers the details of each network so we can ask for them next. If the scan fails, `count` is a negative number, so the loop below simply doesn't run.

```cpp
  for (int i = 0; i < count; i++) {
```

A `for` loop: run the block below with `i` = 0, then 1, then 2 ... up to `count - 1`. One pass per network found. Networks are numbered from 0, like most lists in C++.

```cpp
    Serial.print(WiFi.SSID(i));
```

`SSID` is the network's name, the one you see in your phone's Wi-Fi list. `WiFi.SSID(i)` gives the name of network number `i`. `print` (without `ln`) keeps the cursor on the same line. Hidden networks show an empty name.

```cpp
    Serial.print("   ");
```

A few spaces between the name and the number.

```cpp
    Serial.print(WiFi.RSSI(i));   // signal: -30 great ... -90 very weak
```

**RSSI** (Received Signal Strength Indicator) is how strong that network's signal is here, in **dBm**. It is always negative: closer to zero is stronger.

| RSSI | Signal |
|---|---|
| -30 to -50 | Excellent (very close to the router) |
| -50 to -67 | Good, everything works |
| -67 to -80 | Weak, may drop |
| -80 to -90 | Barely usable |

```cpp
    Serial.println(" dBm");
  }
```

Print the unit and end the line. The `}` closes the `for` loop: go back and do the next network.

```cpp
  Serial.println();
  delay(5000);
}
```

An empty line to separate one scan from the next, then wait 5 seconds and start `loop()` again.

## On the Serial Monitor (115200 baud)

```
Scanning...
IoT-Workshop   -48 dBm
College-WiFi   -71 dBm
Redmi Note 12   -63 dBm

Scanning...
...
```

Your list will be different. Each scan can show slightly different numbers: radio signals bounce around and change all the time.

## Try this

- Walk around the room with the board (on a laptop) and watch the RSSI of the workshop Wi-Fi change.
- Turn on your phone's hotspot. How long until it appears? Cover the ESP32 with your hand: does the number drop?
- Print the channel too: add `Serial.print("  ch "); Serial.print(WiFi.channel(i));` before the `println`.

## If it doesn't work

| What you see | Why |
|---|---|
| `Scanning...` and then nothing listed | No networks in range, or the scan failed. Check the board has a proper antenna area (not covered by metal). |
| The workshop Wi-Fi is missing | It may be a 5 GHz-only network. The ESP32 only hears **2.4 GHz** Wi-Fi. |
| Board keeps restarting while scanning | Weak USB power. Try another port or cable. |
