// Lab 8: Control the LED from the Node-RED dashboard over HTTP (polling)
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
