# Demo code: ESP32-CAM live stream to Node-RED

[← All sketches](./) · [Source: `firmware/ai_cam_stream`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/ai_cam_stream/ai_cam_stream.ino) · [Node-RED flow: `camera-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/node-red/camera-flow.json)

> **Demo, not a lab.** This sketch is for the instructors' camera + AI demo (and for groups that get an ESP32-CAM on Day 2). It compiles, but hasn't been tested on a real ESP32-CAM yet.

**What it does:** takes JPEG pictures with the ESP32-CAM's camera, about 5 a second, and sends each one over a secure WebSocket (`wss://`) to Node-RED. The **Camera (AI demo)** tab in Node-RED shows the live picture on the dashboard, can draw boxes around objects (an AI model running in your browser), and can ask a vision AI questions about the picture.

**New ideas:** the camera driver, PSRAM, JPEG frames, sending **binary** data over a WebSocket.

Builds on [Lab 10](lab10.md): same WebSocket client and `beginSSL`, but sending pictures instead of sensor readings. Based on [ESP32-CAM live stream using WebSocket](https://elabins.com/blog/esp32-cam-live-stream-using-websocket), moved to `wss://` because Render only serves HTTPS.

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](libraries.md).

| `#include` | Comes from | Why we need it |
|---|---|---|
| `"esp_camera.h"` | ESP32 core (built in, the *esp32-camera* driver) | Starts the camera and hands us pictures. Quotes instead of `<>` is just this header's usual style; it's found either way. |
| `<WiFi.h>` | ESP32 core (built in) | Join the Wi-Fi. |
| `<WebSocketsClient.h>` | Install: *WebSockets* by Markus Sattler (same as Labs 4 and 10) | Open a WebSocket to Node-RED and send frames. |

<!-- libs:start -->

### Libraries to install

| Library | Author | How to install | Tested version | GitHub |
|---|---|---|---|---|
| esp32-camera | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [espressif/esp32-camera](https://github.com/espressif/esp32-camera) |
| WiFi | Built into ESP32 Arduino core (Espressif) | Nothing to install (comes with esp32 core 3.3.7) | core 3.3.7 | [arduino-esp32/WiFi](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFi) |
| WebSockets | Markus Sattler | Library Manager: search `WebSockets`, pick the one *by Markus Sattler* | 2.7.2 | [Links2004/arduinoWebSockets](https://github.com/Links2004/arduinoWebSockets) |

<!-- libs:end -->

## Before you upload

- **Board:** Tools → Board → esp32 → **AI Thinker ESP32-CAM**. This board setting also enables the module's PSRAM (extra memory), which the sketch needs.
- **No USB port on the module:** use a USB-serial adapter (TX→U0R, RX→U0T, GND→GND, 5V→5V), or the small *ESP32-CAM-MB* programmer board.
- **Upload mode:** connect **GPIO 0 to GND**, press reset, upload. Then **remove** the GPIO 0 wire and press reset again to run the sketch.
- **Power:** a good 5 V supply. The camera and Wi-Fi together draw bursts of current; a weak USB port or thin cable causes "Brownout detector was triggered" resets or camera init errors.

## The whole sketch

```cpp
// AI demo: ESP32-CAM live stream to Node-RED over a secure WebSocket
//
// Sends JPEG frames to wss://<your-app>.onrender.com/cam, about 5 per second.
// Node-RED's "Camera (AI demo)" tab (node-red/camera-flow.json) shows them on the
// dashboard, finds objects in the browser, and can ask a vision AI about them.
// Based on https://elabins.com/blog/esp32-cam-live-stream-using-websocket, moved to
// wss:// because Render only serves HTTPS.
//
// Board: Tools -> Board -> esp32 -> "AI Thinker ESP32-CAM". Upload with a USB-serial
// adapter (GPIO 0 to GND while uploading). Power it from a good 5 V supply.
// Library: "WebSockets" by Markus Sattler (same as Labs 4 and 10).

#include "esp_camera.h"
#include <WiFi.h>
#include <WebSocketsClient.h>

#define WIFI_SSID      "IoT-Workshop"
#define WIFI_PASS      "change-me"
#define NODE_RED_HOST  "your-app.onrender.com"   // no https://, no /

// AI Thinker ESP32-CAM pins
#define PWDN_GPIO_NUM  32
#define RESET_GPIO_NUM -1
#define XCLK_GPIO_NUM  0
#define SIOD_GPIO_NUM  26
#define SIOC_GPIO_NUM  27
#define Y9_GPIO_NUM    35
#define Y8_GPIO_NUM    34
#define Y7_GPIO_NUM    39
#define Y6_GPIO_NUM    36
#define Y5_GPIO_NUM    21
#define Y4_GPIO_NUM    19
#define Y3_GPIO_NUM    18
#define Y2_GPIO_NUM    5
#define VSYNC_GPIO_NUM 25
#define HREF_GPIO_NUM  23
#define PCLK_GPIO_NUM  22

WebSocketsClient webSocket;
bool connected = false;

void onWebSocket(WStype_t type, uint8_t* payload, size_t length) {
  if (type == WStype_CONNECTED) { connected = true; Serial.println("Connected to Node-RED"); }
  if (type == WStype_DISCONNECTED) { connected = false; Serial.println("Disconnected"); }
}

void setup() {
  Serial.begin(115200);

  camera_config_t config = {};
  config.ledc_channel = LEDC_CHANNEL_0;
  config.ledc_timer = LEDC_TIMER_0;
  config.pin_d0 = Y2_GPIO_NUM;
  config.pin_d1 = Y3_GPIO_NUM;
  config.pin_d2 = Y4_GPIO_NUM;
  config.pin_d3 = Y5_GPIO_NUM;
  config.pin_d4 = Y6_GPIO_NUM;
  config.pin_d5 = Y7_GPIO_NUM;
  config.pin_d6 = Y8_GPIO_NUM;
  config.pin_d7 = Y9_GPIO_NUM;
  config.pin_xclk = XCLK_GPIO_NUM;
  config.pin_pclk = PCLK_GPIO_NUM;
  config.pin_vsync = VSYNC_GPIO_NUM;
  config.pin_href = HREF_GPIO_NUM;
  config.pin_sccb_sda = SIOD_GPIO_NUM;
  config.pin_sccb_scl = SIOC_GPIO_NUM;
  config.pin_pwdn = PWDN_GPIO_NUM;
  config.pin_reset = RESET_GPIO_NUM;
  config.xclk_freq_hz = 20000000;
  config.pixel_format = PIXFORMAT_JPEG;
  config.frame_size = FRAMESIZE_VGA;     // 640x480: enough for the AI, small enough for Wi-Fi
  config.jpeg_quality = 14;              // 10 = better picture, 20 = smaller frames
  config.fb_count = 2;
  config.fb_location = CAMERA_FB_IN_PSRAM;
  config.grab_mode = CAMERA_GRAB_LATEST;

  if (esp_camera_init(&config) != ESP_OK) {
    Serial.println("Camera init failed: check the board type and the power supply");
    while (true) delay(1000);
  }

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");

  webSocket.beginSSL(NODE_RED_HOST, 443, "/cam");
  webSocket.onEvent(onWebSocket);
  webSocket.setReconnectInterval(5000);
}

void loop() {
  webSocket.loop();
  if (!connected) return;

  camera_fb_t* fb = esp_camera_fb_get();
  if (fb == NULL) return;
  webSocket.sendBIN(fb->buf, fb->len);
  esp_camera_fb_return(fb);
  delay(200);                            // about 5 frames a second
}
```

## Line by line

### Comments and libraries

```cpp
// AI demo: ESP32-CAM live stream to Node-RED over a secure WebSocket
// ...
```

The header says where frames go (`wss://<your-app>.onrender.com/cam`), which Node-RED tab receives them, and the board and upload settings.

```cpp
#include "esp_camera.h"
#include <WiFi.h>
#include <WebSocketsClient.h>
```

The camera driver, Wi-Fi, and the WebSocket client (see the table above).

### Settings

```cpp
#define WIFI_SSID      "IoT-Workshop"
#define WIFI_PASS      "change-me"
#define NODE_RED_HOST  "your-app.onrender.com"   // no https://, no /
```

Wi-Fi name and password, and your Render app's **host name only**, as in Lab 10. The library adds the `wss://` and the path itself.

### Camera pins

```cpp
// AI Thinker ESP32-CAM pins
#define PWDN_GPIO_NUM  32
#define RESET_GPIO_NUM -1
#define XCLK_GPIO_NUM  0
#define SIOD_GPIO_NUM  26
#define SIOC_GPIO_NUM  27
#define Y9_GPIO_NUM    35
...
#define Y2_GPIO_NUM    5
#define VSYNC_GPIO_NUM 25
#define HREF_GPIO_NUM  23
#define PCLK_GPIO_NUM  22
```

Which ESP32 pins the camera (an OV2640) is soldered to on the **AI Thinker** board. You never change these; other camera boards have different lists. What they do:

| Pin name | Job |
|---|---|
| `PWDN` (32) | Power-down: turns the camera on and off. |
| `RESET` (-1) | Not connected on this board; `-1` means "none". |
| `XCLK` (0) | A clock signal the ESP32 gives the camera so it can run. (Also the pin you connect to GND for uploading.) |
| `SIOD` / `SIOC` (26 / 27) | A 2-wire control bus (SCCB, like I²C) used to send settings: resolution, brightness... |
| `Y2` to `Y9` | 8 data wires: the picture comes in one byte at a time. |
| `VSYNC` | "A new picture starts." |
| `HREF` | "A row of pixels is being sent." |
| `PCLK` | Pixel clock: "the byte on Y2 to Y9 is ready, read it now." |

### Objects

```cpp
WebSocketsClient webSocket;
bool connected = false;
```

The WebSocket client, and a flag that remembers whether Node-RED is connected. We don't want to grab and send pictures while there's nobody to send them to.

### The event callback

```cpp
void onWebSocket(WStype_t type, uint8_t* payload, size_t length) {
  if (type == WStype_CONNECTED) { connected = true; Serial.println("Connected to Node-RED"); }
  if (type == WStype_DISCONNECTED) { connected = false; Serial.println("Disconnected"); }
}
```

The library calls this function when something happens on the WebSocket (as in Lab 10). We only care about two events: connected (set the flag, start sending) and disconnected (clear the flag, stop sending). Node-RED never sends anything to the camera, so there's no `WStype_TEXT` case.

### `setup()`: the camera

```cpp
void setup() {
  Serial.begin(115200);
```

Serial Monitor at 115200.

```cpp
  camera_config_t config = {};
```

A **struct**: one variable with many named fields. `= {}` starts every field at zero. Then we fill in the fields one by one.

```cpp
  config.ledc_channel = LEDC_CHANNEL_0;
  config.ledc_timer = LEDC_TIMER_0;
```

The ESP32 makes the XCLK clock with its **LEDC** hardware (the same unit that does PWM for dimming LEDs). These lines pick which LEDC timer and channel to use.

```cpp
  config.pin_d0 = Y2_GPIO_NUM;
  ...
  config.pin_d7 = Y9_GPIO_NUM;
```

The 8 data pins. The camera module calls them Y2 to Y9; the driver calls them d0 to d7.

```cpp
  config.pin_xclk = XCLK_GPIO_NUM;
  config.pin_pclk = PCLK_GPIO_NUM;
  config.pin_vsync = VSYNC_GPIO_NUM;
  config.pin_href = HREF_GPIO_NUM;
  config.pin_sccb_sda = SIOD_GPIO_NUM;
  config.pin_sccb_scl = SIOC_GPIO_NUM;
  config.pin_pwdn = PWDN_GPIO_NUM;
  config.pin_reset = RESET_GPIO_NUM;
```

The clock, sync, control-bus, power-down and reset pins from the table above.

```cpp
  config.xclk_freq_hz = 20000000;
```

Run the camera's clock at 20 MHz, the usual value for the OV2640.

```cpp
  config.pixel_format = PIXFORMAT_JPEG;
```

Ask the camera for **JPEG** pictures. The OV2640 compresses them itself, so a 640×480 picture is a few tens of kilobytes instead of almost a megabyte of raw pixels. Small enough to send 5 a second over Wi-Fi, and browsers can show JPEG directly.

```cpp
  config.frame_size = FRAMESIZE_VGA;     // 640x480: enough for the AI, small enough for Wi-Fi
```

Picture size: VGA = 640×480 pixels. Bigger (`FRAMESIZE_SVGA` 800×600, `FRAMESIZE_UXGA` 1600×1200) looks sharper but is slower to send.

```cpp
  config.jpeg_quality = 14;              // 10 = better picture, 20 = smaller frames
```

JPEG quality, from 0 to 63, where **lower = better picture, bigger file**. 14 is a balance. Going very low (under about 10) can make frames too big for the buffer.

```cpp
  config.fb_count = 2;
```

Two **frame buffers** (memory slots for pictures). While we send one picture, the camera can already fill the other.

```cpp
  config.fb_location = CAMERA_FB_IN_PSRAM;
```

Keep the frame buffers in **PSRAM**: an extra 4 MB memory chip on the ESP32-CAM. The ESP32's own RAM (about 320 KB) is too small for two pictures plus Wi-Fi and TLS. This is why the board setting must be *AI Thinker ESP32-CAM*: it switches PSRAM on.

```cpp
  config.grab_mode = CAMERA_GRAB_LATEST;
```

When we ask for a picture, give the **newest** one and drop older ones. For a live view you want "now", not a queue of old frames. (This mode needs `fb_count` of 2 or more.)

```cpp
  if (esp_camera_init(&config) != ESP_OK) {
    Serial.println("Camera init failed: check the board type and the power supply");
    while (true) delay(1000);
  }
```

Start the camera with these settings. `&config` passes the address of our struct. If it fails (`!= ESP_OK`), print a hint and stop forever: `while (true) delay(1000);` is an endless wait, since nothing else can work without a camera. Press reset to try again.

### `setup()`: Wi-Fi and WebSocket

```cpp
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");
```

Join the Wi-Fi, a dot every half second, as in Lab 6.

```cpp
  webSocket.beginSSL(NODE_RED_HOST, 443, "/cam");
```

Open a **secure** WebSocket to `wss://your-app.onrender.com/cam`: host, port 443 (the HTTPS port), path `/cam`. Same as Lab 10, but the path is `/cam`, where the Camera tab's WebSocket node listens.

```cpp
  webSocket.onEvent(onWebSocket);
  webSocket.setReconnectInterval(5000);
}
```

Register the event callback, and if the connection drops (Render restarting, Wi-Fi hiccup), try again every 5 s automatically.

### `loop()`

```cpp
void loop() {
  webSocket.loop();
```

Let the library do its work: finish connecting, reconnect, answer pings, call `onWebSocket`. Must run every loop.

```cpp
  if (!connected) return;
```

Not connected yet? Skip the rest. No point taking pictures nobody receives.

```cpp
  camera_fb_t* fb = esp_camera_fb_get();
  if (fb == NULL) return;
```

Ask the camera for the latest picture. We get a **pointer** (`*`) to a frame buffer: a small struct where `fb->buf` is the address of the JPEG bytes and `fb->len` is how many bytes there are. If the camera had nothing ready, we get `NULL` and simply try again next loop. `->` reads a field through a pointer.

```cpp
  webSocket.sendBIN(fb->buf, fb->len);
```

Send the whole JPEG as one **binary** WebSocket message. In Lab 10 we used `sendTXT` for text (JSON); a picture is raw bytes, not text, so it goes as binary. Node-RED receives it as a Buffer and the dashboard shows it as an image.

```cpp
  esp_camera_fb_return(fb);
```

Give the buffer back to the camera driver so it can fill it with the next picture. **Forgetting this line** is a classic bug: after two frames (`fb_count = 2`) all buffers are in use and `esp_camera_fb_get()` never returns a picture again.

```cpp
  delay(200);                            // about 5 frames a second
}
```

Wait 200 ms: at most 1000 / 200 = 5 pictures a second. Sending takes time too, so the real rate is a bit lower. Fewer frames save Wi-Fi bandwidth and Render's free-tier capacity.

## On the Serial Monitor (115200 baud)

```
....... Wi-Fi connected
Connected to Node-RED
```

Then nothing more: pictures go to Node-RED, not to the Serial Monitor. Open the dashboard's Camera page to see them.

## Try this

- Change `FRAMESIZE_VGA` to `FRAMESIZE_QVGA` (320×240) and `delay(200)` to `delay(100)`: smoother, smaller video.
- Tick *Find objects* on the dashboard and hold up a cup, a phone or a bottle.
- Type a question in *Ask*: "How many people are in the picture?"

## If it doesn't work

| What you see | Why |
|---|---|
| Upload: "Failed to connect to ESP32" | GPIO 0 not connected to GND, or reset not pressed before uploading. TX/RX swapped on the adapter. |
| Nothing runs after upload | GPIO 0 is still connected to GND: remove it and press reset. |
| `Camera init failed` | Wrong board selected (PSRAM off), the camera ribbon cable is loose, or the power supply is weak. |
| "Brownout detector was triggered", endless resets | Not enough power: use a good 5 V supply and a short cable, not the 3.3 V pin. |
| Dots forever | Wrong Wi-Fi name/password, or a 5 GHz-only network (the ESP32 only does 2.4 GHz). |
| `Connected` / `Disconnected` again and again | Wrong `NODE_RED_HOST`, or the Camera tab (`camera-flow.json`) isn't imported in your Node-RED. |
| Dashboard shows nothing | Check the Camera tab is deployed and its WebSocket node path is `/cam`. |
