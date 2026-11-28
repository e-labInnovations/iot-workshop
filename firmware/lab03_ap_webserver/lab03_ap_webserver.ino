// Lab 3: The ESP32 makes its own Wi-Fi and serves a web page with LED buttons
//
// 1. Upload, then join the Wi-Fi "ESP32-g01" (password 12345678) from your phone
// 2. Open http://192.168.4.1

#include <WiFi.h>
#include <WebServer.h>

#define AP_SSID  "ESP32-g01"     // change g01 to your group
#define AP_PASS  "12345678"      // at least 8 characters
#define LED_PIN  2

WebServer server(80);

const char PAGE[] = R"rawliteral(
<!doctype html>
<html>
<head><meta name="viewport" content="width=device-width"></head>
<body style="font-family:sans-serif; text-align:center">
  <h1>ESP32 LED</h1>
  <a href="/on"><button style="font-size:40px">ON</button></a>
  <a href="/off"><button style="font-size:40px">OFF</button></a>
</body>
</html>
)rawliteral";

void handleRoot() {
  server.send(200, "text/html", PAGE);
}

void handleOn() {
  digitalWrite(LED_PIN, HIGH);
  server.send(200, "text/html", PAGE);
}

void handleOff() {
  digitalWrite(LED_PIN, LOW);
  server.send(200, "text/html", PAGE);
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);

  WiFi.softAP(AP_SSID, AP_PASS);
  Serial.print("Join Wi-Fi ");
  Serial.print(AP_SSID);
  Serial.print(" and open http://");
  Serial.println(WiFi.softAPIP());

  server.on("/", handleRoot);
  server.on("/on", handleOn);
  server.on("/off", handleOff);
  server.begin();
}

void loop() {
  server.handleClient();
}
