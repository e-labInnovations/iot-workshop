// Lab 10: One WebSocket to Node-RED: sensors go up, LED commands come down
//
// The ESP32 opens   wss://<your-app>.onrender.com/ws/esp32   and keeps it open.
// No more polling: the dashboard switch reaches the LED instantly.
//
// Libraries: "WebSockets" by Markus Sattler, "DHT sensor library" by Adafruit

#include <WiFi.h>
#include <WebSocketsClient.h>
#include <DHT.h>

#define WIFI_SSID      "IoT-Workshop"
#define WIFI_PASS      "change-me"
#define NODE_RED_HOST  "your-app.onrender.com"   // host name only: no https://, no /
#define LED_PIN        2

DHT dht(4, DHT11);
WebSocketsClient webSocket;
unsigned long lastSend = 0;

// Called when Node-RED sends something
void onWebSocket(WStype_t type, uint8_t* payload, size_t length) {
  if (type == WStype_CONNECTED) Serial.println("WebSocket connected");
  if (type == WStype_DISCONNECTED) Serial.println("WebSocket disconnected");

  if (type == WStype_TEXT) {
    Serial.printf("Node-RED says: %s\n", payload);
    if (strcmp((char*)payload, "ON") == 0) digitalWrite(LED_PIN, HIGH);
    if (strcmp((char*)payload, "OFF") == 0) digitalWrite(LED_PIN, LOW);
    webSocket.sendTXT(payload, length);   // report back, so the dashboard switch moves
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  dht.begin();

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");

  webSocket.beginSSL(NODE_RED_HOST, 443, "/ws/esp32");
  webSocket.onEvent(onWebSocket);
  webSocket.setReconnectInterval(5000);
}

void loop() {
  webSocket.loop();   // keep the connection alive and receive messages

  if (millis() - lastSend > 5000) {
    lastSend = millis();
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    if (!isnan(t) && !isnan(h)) {
      String json = "{\"temperature\":" + String(t) + ",\"humidity\":" + String(h) + "}";
      webSocket.sendTXT(json);
      Serial.println("Sent " + json);
    }
  }
}
