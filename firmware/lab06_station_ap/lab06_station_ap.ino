// Lab 6: Station + hotspot at the same time
//
// The ESP32 joins the workshop Wi-Fi AND keeps its own hotspot.
// The LED page works from both:
//   on the workshop Wi-Fi:   http://<IP printed below>
//   on the ESP32 hotspot:    http://192.168.4.1

#include <WiFi.h>
#include <WebServer.h>

#define WIFI_SSID  "IoT-Workshop"
#define WIFI_PASS  "change-me"
#define AP_SSID    "ESP32-g01"
#define AP_PASS    "12345678"
#define LED_PIN    2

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

  WiFi.mode(WIFI_AP_STA);            // both modes
  WiFi.softAP(AP_SSID, AP_PASS);
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  Serial.print("Connecting");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();

  Serial.print("Workshop Wi-Fi: http://");
  Serial.println(WiFi.localIP());
  Serial.print("ESP32 hotspot:  http://");
  Serial.println(WiFi.softAPIP());

  server.on("/", handleRoot);
  server.on("/on", handleOn);
  server.on("/off", handleOff);
  server.begin();
}

void loop() {
  server.handleClient();
}
