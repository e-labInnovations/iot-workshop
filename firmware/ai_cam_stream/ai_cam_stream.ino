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
