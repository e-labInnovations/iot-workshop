/*
 * Lab 4: Send sensor data to Node-RED over HTTP
 *
 * Every 5 s the ESP32 POSTs JSON to  <NODE_RED_URL>/api/sensors
 *   {"temperature":28.4,"humidity":61.0,"light":47,"led":false,"rssi":-58,"uptime":123}
 * Node-RED replies with the LED state the dashboard wants:
 *   {"ok":true,"led":"ON"}
 *
 * Notice the problem: the dashboard switch only reaches the LED on the NEXT post,
 * up to 5 s later. Node-RED can't call the ESP32 (it sits behind the Wi-Fi router),
 * so the board has to keep asking. MQTT (Lab 5) fixes this.
 *
 * Libraries: "DHT sensor library" by Adafruit. HTTPClient comes with the ESP32 core.
 * Node-RED side: the "Stage 1) HTTP" nodes in node-red/starter-flow.json.
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <DHT.h>
#include "render_ca.h"

// ====== EDIT ME ======
#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
#define NODE_RED_URL  "https://your-app.onrender.com"  // no trailing slash, no /red
#define HTTPS_CHECK   0     // 0 = encrypted but the server is NOT verified (fine for Lab 4)
                            // 1 = verify the server with render_ca.h (do this after Lab 7)
// =====================

#define DHT_PIN     4
#define DHT_TYPE    DHT11
#define LDR_PIN     34
#define BUTTON_PIN  19
#define LED_PIN     2
#define POST_MS     5000

DHT dht(DHT_PIN, DHT_TYPE);
WiFiClientSecure tlsClient;   // for https:// (Render)
WiFiClient plainClient;       // for http:// (Node-RED on a Pi or laptop on the same Wi-Fi)

const String url = String(NODE_RED_URL) + "/api/sensors";
bool ledOn = false;
unsigned long lastPost = 0, lastButtonChange = 0;
int lastButton = HIGH;

String num(float v, int decimals) {
  return isnan(v) ? String("null") : String(v, decimals);
}

void setLed(bool on) {
  if (on != ledOn) Serial.printf("LED -> %s\n", on ? "ON" : "OFF");
  ledOn = on;
  digitalWrite(LED_PIN, on ? HIGH : LOW);
}

void connectWiFi() {
  Serial.printf("Wi-Fi: connecting to %s", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.printf("\nWi-Fi: connected, IP %s\n", WiFi.localIP().toString().c_str());
}

void postSensors() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  int light = map(analogRead(LDR_PIN), 0, 4095, 0, 100);

  String json = String("{\"temperature\":") + num(t, 1) +
                ",\"humidity\":" + num(h, 1) +
                ",\"light\":" + light +
                ",\"led\":" + (ledOn ? "true" : "false") +
                ",\"rssi\":" + WiFi.RSSI() +
                ",\"uptime\":" + (millis() / 1000) + "}";

  HTTPClient http;
  bool https = url.startsWith("https://");
  bool ok = https ? http.begin(tlsClient, url) : http.begin(plainClient, url);
  if (!ok) {
    Serial.println("HTTP: bad NODE_RED_URL");
    return;
  }
  http.setTimeout(20000);  // a sleeping Render app needs up to ~50 s to wake: first posts may time out
  http.addHeader("Content-Type", "application/json");

  unsigned long t0 = millis();
  int code = http.POST(json);
  unsigned long ms = millis() - t0;

  if (code == 200) {
    String reply = http.getString();
    Serial.printf("POST %s -> 200 in %lu ms, reply %s\n", json.c_str(), ms, reply.c_str());
    // The reply is tiny, so a string search is enough (no JSON library needed)
    if (reply.indexOf("\"led\":\"ON\"") >= 0) setLed(true);
    else if (reply.indexOf("\"led\":\"OFF\"") >= 0) setLed(false);
  } else if (code > 0) {
    Serial.printf("POST -> HTTP %d in %lu ms: %s\n", code, ms, http.getString().c_str());
  } else {
    // negative = never got an answer: wrong URL, no internet, TLS problem, or Render waking up
    Serial.printf("POST failed: %s (see docs/troubleshooting.md)\n", http.errorToString(code).c_str());
  }
  http.end();
}

void checkButton() {
  int b = digitalRead(BUTTON_PIN);
  if (b != lastButton && millis() - lastButtonChange > 50) {
    lastButtonChange = millis();
    lastButton = b;
    if (b == LOW) {
      setLed(!ledOn);
      lastPost = 0;  // report it now instead of waiting for the next 5 s tick
    }
  }
}

void setup() {
  Serial.begin(115200);
  delay(500);
  pinMode(LED_PIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  dht.begin();

#if HTTPS_CHECK
  tlsClient.setCACert(RENDER_CA_CERTS);
#else
  tlsClient.setInsecure();
#endif

  connectWiFi();
  Serial.printf("Posting to %s every %d s\n", url.c_str(), POST_MS / 1000);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) connectWiFi();
  checkButton();

  if (lastPost == 0 || millis() - lastPost >= POST_MS) {
    lastPost = millis();
    postSensors();
  }
}
