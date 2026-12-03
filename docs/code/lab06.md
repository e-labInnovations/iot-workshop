# Lab 6 code: Join the workshop Wi-Fi

[← All sketches](./) · [Lab 6 steps](../lab-guide.md#lab-6-join-the-workshop-wi-fi-10-min) · [Source: `firmware/lab06_station`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab06_station/lab06_station.ino) · [Next: Lab 7 →](lab07.md)

**What it does:** the ESP32 joins an existing Wi-Fi network (the workshop router), prints the IP address the router gave it, then prints the signal strength every 2 seconds.

**New ideas:** station mode, connecting and waiting with `while`, IP addresses given by the router, the connection status.

## How it's connected

<div class="ns-doc" data-story="lab06" data-snoop="0"></div>

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | Built into the ESP32 core | This time we use the part that **joins** a network, like a phone does. Joining a router is the first step to reaching the internet, which every lab from 7 onwards needs. |

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |

Nothing to install from the Library Manager.

<!-- libs:end -->

## The whole sketch

```cpp
// Lab 6: Join an existing Wi-Fi network (station mode)

#include <WiFi.h>

#define WIFI_SSID  "IoT-Workshop"
#define WIFI_PASS  "change-me"

void setup() {
  Serial.begin(115200);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  Serial.print("Connecting");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println();
  Serial.print("Connected! IP address: ");
  Serial.println(WiFi.localIP());
}

void loop() {
  Serial.print("Signal: ");
  Serial.print(WiFi.RSSI());
  Serial.println(" dBm");
  delay(2000);
}
```

## Hotspot vs station

| | Lab 3 and 4 (access point) | Lab 6 (station) |
|---|---|---|
| Who is the router? | The ESP32 | The workshop router |
| ESP32's address | Always `192.168.4.1` | Whatever the router gives it, e.g. `192.168.1.37` |
| Internet? | No | Yes, through the router |

## Line by line

### Library and settings

```cpp
// Lab 6: Join an existing Wi-Fi network (station mode)

#include <WiFi.h>
```

The Wi-Fi library ([Lab 2](lab02.md#the-library)).

```cpp
#define WIFI_SSID  "IoT-Workshop"
#define WIFI_PASS  "change-me"
```

The name and password of the network to join. **Change these** to the real workshop Wi-Fi (written on the board in the room). They are case-sensitive: `iot-workshop` is not `IoT-Workshop`. The network must be **2.4 GHz**; the ESP32 can't use 5 GHz.

### `setup()`: connect

```cpp
void setup() {
  Serial.begin(115200);
```

Serial Monitor at 115200 ([Lab 1](lab01.md#setup-runs-once)).

```cpp
  WiFi.mode(WIFI_STA);
```

Station mode: behave like a phone, not a router (the modes table is in [Lab 2](lab02.md#setup-runs-once)).

```cpp
  WiFi.begin(WIFI_SSID, WIFI_PASS);
```

Start joining the network. This line **does not wait**: it starts the process in the background and returns at once. Joining takes a few seconds: find the router, check the password, then ask the router for an IP address (DHCP).

```cpp
  Serial.print("Connecting");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
```

So we wait ourselves. `WiFi.status()` reports how the connection is going. `WL_CONNECTED` means "joined and got an IP address". `!=` means "is not equal to". So: **as long as we are not connected**, wait half a second and print a dot. Each dot is half a second of waiting; you usually see 2 to 10 of them.

If the name or password is wrong, this loop never ends and the dots go on forever. That is the most common Lab 6 problem.

```cpp
  Serial.println();
  Serial.print("Connected! IP address: ");
  Serial.println(WiFi.localIP());
}
```

End the line of dots, then print the board's **IP address** on this network. `localIP()` is the address the router just gave the ESP32. Every device on a network has a different one, like house numbers on a street. Other devices on the same Wi-Fi use it to reach the ESP32 (you'll do this in [Lab 7](lab07.md)).

### `loop()`: report the signal

```cpp
void loop() {
  Serial.print("Signal: ");
  Serial.print(WiFi.RSSI());
  Serial.println(" dBm");
  delay(2000);
}
```

`WiFi.RSSI()` with no number in the brackets gives the signal strength of **the network we're connected to** (in Lab 2, `RSSI(i)` was for scan result `i`). Same scale: -30 excellent, -90 barely there. Print it, wait 2 seconds, repeat.

## On the Serial Monitor (115200 baud)

```
Connecting......
Connected! IP address: 192.168.1.37
Signal: -52 dBm
Signal: -51 dBm
Signal: -54 dBm
```

Your IP address will be different. Write it down: it's how other devices find your board.

## Try this

- Press **EN** (reset) a few times. Do you get the same IP every time? (Usually yes: routers remember devices for a while.)
- Join your phone's hotspot instead (change `WIFI_SSID` and `WIFI_PASS`). What kind of IP do you get now?
- Print the router's address too: `Serial.println(WiFi.gatewayIP());`

## If it doesn't work

| What you see | Why |
|---|---|
| Dots forever | Wrong name or password (check capitals and spaces), or the network is 5 GHz only. |
| Dots forever, settings are right | Too many devices on the router, or the board is too far. Move closer, press EN. |
| Connects, IP starts with `169.254` | The router didn't give an address. Reset the board. |
