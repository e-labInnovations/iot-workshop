# Lab 9 code: Control the LED by asking

[← All sketches](./) · [Lab 9 steps](../lab-guide.md#lab-9-control-the-led-by-asking-20-min) · [Source: `firmware/lab09_http_led_poll`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab09_http_led_poll/lab09_http_led_poll.ino) · [Next: Lab 10 →](lab10.md)

**What it does:** every 5 seconds, asks Node-RED "should the LED be on?" with an **HTTPS GET** request, and switches the LED to match the answer (`ON` or `OFF`). Flip the dashboard switch and count: the LED reacts up to 5 seconds later.

**New ideas:** HTTP GET, reading the reply with `getString()`, **polling**, and why the cloud can't simply call the ESP32.

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `<WiFi.h>` | ESP32 core (built in) | Joins the workshop Wi-Fi. |
| `<WiFiClientSecure.h>` | ESP32 core | The TLS-encrypted connection Render requires for `https://`. |
| `<HTTPClient.h>` | ESP32 core | Builds the GET request and reads the reply. |

No sensor library: this lab only drives the LED.

## Why polling?

Your ESP32 sits behind the Wi-Fi router. The router gives it a private address like `192.168.1.37` and shares **one** public internet address among every device in the room. This is called **NAT**. A message *from* the ESP32 to Render works, and Render's reply comes back along the same connection. But Render can't start a new connection *to* the ESP32: it doesn't know its address, and the router would block it anyway.

So the ESP32 has to keep asking: "anything for me?" That is **polling**. It is simple, but slow (up to 5 s late) and wasteful (most answers are "nothing changed"). [Lab 10](lab10.md) fixes this with one connection that stays open.

## The whole sketch

```cpp
// Lab 9: Control the LED from the Node-RED dashboard over HTTP (polling)
//
// Every 5 s the ESP32 asks:  GET https://<your-app>.onrender.com/api/led
// Node-RED answers ON or OFF.
//
// Node-RED can't send to the ESP32 by itself (it's behind your Wi-Fi router),
// so the ESP32 has to keep asking. Flip the dashboard switch and count the seconds.

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>

#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
#define NODE_RED_URL  "https://your-app.onrender.com"   // no / at the end
#define LED_PIN       2

WiFiClientSecure client;

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  client.setInsecure();

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");
}

void loop() {
  HTTPClient http;
  http.begin(client, String(NODE_RED_URL) + "/api/led");
  int code = http.GET();
  String answer = http.getString();
  http.end();

  Serial.print("HTTP ");
  Serial.print(code);
  Serial.print("  LED should be: ");
  Serial.println(answer);

  if (answer == "ON") digitalWrite(LED_PIN, HIGH);
  if (answer == "OFF") digitalWrite(LED_PIN, LOW);

  delay(5000);
}
```

## Line by line

### Libraries and settings

```cpp
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
```

The same network libraries as [Lab 8](lab08.md), without the DHT.

```cpp
#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
#define NODE_RED_URL  "https://your-app.onrender.com"   // no / at the end
#define LED_PIN       2
```

Wi-Fi details, your Render address (no `/` at the end), and the on-board LED pin from [Lab 1](lab01.md).

```cpp
WiFiClientSecure client;
```

One encrypted connection object, reused for every request.

### `setup()`

```cpp
void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
```

Start the Serial Monitor and make GPIO 2 an output, as in Lab 1.

```cpp
  client.setInsecure();
```

Encrypt, but don't check Render's certificate. See [Lab 8](lab08.md#setup) for what that trades away; [Lab 13](lab13.md) does the real check.

```cpp
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");
}
```

Join the Wi-Fi and wait, printing dots. Explained line by line in [Lab 6](lab06.md).

### `loop()`: ask Node-RED

```cpp
void loop() {
  HTTPClient http;
  http.begin(client, String(NODE_RED_URL) + "/api/led");
```

A fresh request object, pointed at `https://your-app.onrender.com/api/led`. In Node-RED, an *http in* node listens for GET on `/api/led` and replies with the switch's last position.

```cpp
  int code = http.GET();
```

Sends a **GET** request. GET means "give me something" (POST in Lab 8 meant "here is something"). There is no body, just the path. It returns the status code: `200` OK, `404` path not found, `502`/`503` Render waking up, negative when the ESP32 got no HTTP answer at all.

```cpp
  String answer = http.getString();
```

Reads the **body** of the reply as text. Node-RED sends just `ON` or `OFF`.

```cpp
  http.end();
```

Closes the connection and frees memory. We've already copied the answer into `answer`, so it's safe to close now.

```cpp
  Serial.print("HTTP ");
  Serial.print(code);
  Serial.print("  LED should be: ");
  Serial.println(answer);
```

Prints one line like `HTTP 200  LED should be: ON`.

### Act on the answer

```cpp
  if (answer == "ON") digitalWrite(LED_PIN, HIGH);
  if (answer == "OFF") digitalWrite(LED_PIN, LOW);
```

Compares the text. `==` works on Arduino `String`s. If the answer is anything else (an error page, empty text), neither line runs and the LED stays as it was. That's a safe default.

A one-line `if` doesn't need `{ }`: the single statement after it is what runs.

```cpp
  delay(5000);
}
```

Wait 5 s, then ask again. That 5 s is the worst-case delay you see when you flip the switch. Smaller is faster but sends many more requests.

## On the Serial Monitor (115200 baud)

```
....... Wi-Fi connected
HTTP 200  LED should be: OFF
HTTP 200  LED should be: OFF
HTTP 200  LED should be: ON
```

## Try this

- Change `delay(5000)` to `delay(1000)`. Faster reaction, but count how many requests that is per hour (3600). With 15 groups, that is a lot of work for a free server doing nothing useful.
- Time it: flip the switch and count how long the LED takes. Then try it again in Lab 10.

## If it doesn't work

| What you see | Why |
|---|---|
| `HTTP 404` and an empty answer | The starter flow isn't deployed, or the URL path is wrong. |
| `HTTP 502` / `503` | Render is waking up. Wait a minute. |
| `HTTP -1` | Wrong `NODE_RED_URL`, or no internet on that Wi-Fi. |
| Code 200 but LED never changes | The answer isn't exactly `ON`/`OFF` (check the Serial Monitor), or the LED is on another pin. |
| Stuck on dots after many resets | Some routers refuse rapid reconnects. Unplug the board for 10 s. |
