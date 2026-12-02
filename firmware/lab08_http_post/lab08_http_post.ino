// Lab 8: Send sensor readings to Node-RED over HTTP
//
// Every 5 s:  POST https://<your-app>.onrender.com/api/sensors
//             {"temperature":28.4,"humidity":61.0}
//
// Libraries: "DHT sensor library" by Adafruit
// Wiring: DHT11 DATA -> GPIO 4, VCC -> 3V3, GND -> GND

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <DHT.h>

#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
#define NODE_RED_URL  "https://your-app.onrender.com"   // no / at the end

DHT dht(4, DHT11);
WiFiClientSecure client;

void setup() {
  Serial.begin(115200);
  dht.begin();
  client.setInsecure();   // HTTPS, but we don't check the server's certificate

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");
}

void loop() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();

  if (isnan(t) || isnan(h)) {
    Serial.println("DHT11 read failed, check the wiring");
    delay(2000);
    return;
  }

  String json = "{\"temperature\":" + String(t) + ",\"humidity\":" + String(h) + "}";

  HTTPClient http;
  http.begin(client, String(NODE_RED_URL) + "/api/sensors");
  http.addHeader("Content-Type", "application/json");
  int code = http.POST(json);

  Serial.print(json);
  Serial.print("  ->  HTTP ");
  Serial.println(code);     // 200 = OK
  http.end();

  delay(5000);
}
