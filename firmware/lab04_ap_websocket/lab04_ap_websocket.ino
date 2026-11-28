// Lab 4: Same hotspot, but the LED is controlled over a WebSocket
//
// The page stays open and talks to the ESP32 without reloading.
// Open it on two phones: press ON on one, and BOTH update instantly.
//
// Library: "WebSockets" by Markus Sattler

#include <WiFi.h>
#include <WebServer.h>
#include <WebSocketsServer.h>

#define AP_SSID  "ESP32-g01"
#define AP_PASS  "12345678"
#define LED_PIN  2

WebServer server(80);              // serves the page
WebSocketsServer webSocket(81);    // the live connection

const char PAGE[] = R"rawliteral(
<!doctype html>
<html>
<head><meta name="viewport" content="width=device-width"></head>
<body style="font-family:sans-serif; text-align:center">
  <h1>ESP32 LED</h1>
  <h2 id="state">?</h2>
  <button style="font-size:40px" onclick="ws.send('ON')">ON</button>
  <button style="font-size:40px" onclick="ws.send('OFF')">OFF</button>
  <script>
    var ws = new WebSocket("ws://" + location.hostname + ":81/");
    ws.onmessage = function (e) { document.getElementById("state").innerText = e.data; };
  </script>
</body>
</html>
)rawliteral";

void handleRoot() {
  server.send(200, "text/html", PAGE);
}

// Called when a browser sends something over the WebSocket
void onWebSocket(uint8_t client, WStype_t type, uint8_t* payload, size_t length) {
  if (type == WStype_TEXT) {
    Serial.printf("Browser %d says: %s\n", client, payload);

    if (strcmp((char*)payload, "ON") == 0) digitalWrite(LED_PIN, HIGH);
    if (strcmp((char*)payload, "OFF") == 0) digitalWrite(LED_PIN, LOW);

    webSocket.broadcastTXT(payload, length);   // tell EVERY open page
  }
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
  server.begin();

  webSocket.begin();
  webSocket.onEvent(onWebSocket);
}

void loop() {
  server.handleClient();
  webSocket.loop();
}
