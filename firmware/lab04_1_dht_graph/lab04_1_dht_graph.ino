// Lab 4.1 (bonus): Live temperature and humidity graph from the ESP32's own hotspot
//
// Lab 4's hotspot + WebSocket, now with the DHT11 sensor. Every 2 s the ESP32 reads it
// and pushes {"t":28.4,"h":61.0} to every open page, and the page draws a live graph.
// No internet needed: the phone's browser draws the graph with a few lines of JavaScript.
//
// 1. Upload, then join the Wi-Fi "ESP32-g01" (password 12345678) from your phone
// 2. Open http://192.168.4.1
//
// Libraries: "WebSockets" by Markus Sattler, "DHT sensor library" by Adafruit
// Wiring: DHT11 DATA -> GPIO 4, VCC -> 3V3, GND -> GND

#include <WiFi.h>
#include <WebServer.h>
#include <WebSocketsServer.h>
#include <DHT.h>

#define AP_SSID  "ESP32-g01"     // change g01 to your group
#define AP_PASS  "12345678"
#define HISTORY  60              // readings kept for pages that open later: 60 x 2 s = 2 minutes

WebServer server(80);              // serves the page
WebSocketsServer webSocket(81);    // pushes the readings
DHT dht(4, DHT11);

float temps[HISTORY];              // the last readings, oldest first
float hums[HISTORY];
int count = 0;                     // how many are stored (0 to HISTORY)
unsigned long lastRead = 0;

const char PAGE[] = R"rawliteral(
<!doctype html>
<html>
<head><meta name="viewport" content="width=device-width"></head>
<body style="font-family:sans-serif; text-align:center">
  <h1>ESP32 Weather</h1>
  <h2><span id="t" style="color:#d9480f">--</span> &deg;C &nbsp; <span id="h" style="color:#1c7ed6">--</span> %</h2>
  <canvas id="chart" width="360" height="220" style="width:100%; max-width:640px"></canvas>
  <p><b style="color:#d9480f">&#9473; temperature &deg;C</b> &nbsp; <b style="color:#1c7ed6">&#9473; humidity %</b></p>
  <script>
    var MAX = 60, temps = [], hums = [];
    var cv = document.getElementById("chart"), g = cv.getContext("2d");
    var L = 30, R = 10, T = 10, B = 20;                 // margins inside the canvas

    function x(i) { return L + i * (cv.width - L - R) / (MAX - 1); }
    function y(v) { return cv.height - B - v * (cv.height - T - B) / 100; }   // 0..100 on one scale

    function line(data, color) {
      g.strokeStyle = color; g.lineWidth = 2; g.beginPath();
      for (var i = 0; i < data.length; i++) {
        if (i == 0) g.moveTo(x(i), y(data[i])); else g.lineTo(x(i), y(data[i]));
      }
      g.stroke();
    }

    function draw() {
      g.clearRect(0, 0, cv.width, cv.height);
      g.font = "11px sans-serif"; g.lineWidth = 1;
      for (var v = 0; v <= 100; v += 20) {               // grid lines and numbers
        g.strokeStyle = "#ddd"; g.beginPath(); g.moveTo(L, y(v)); g.lineTo(cv.width - R, y(v)); g.stroke();
        g.fillStyle = "#888"; g.fillText(v, 4, y(v) + 4);
      }
      g.fillText("last 2 minutes", L, cv.height - 4);
      line(temps, "#d9480f");
      line(hums, "#1c7ed6");
    }

    var ws = new WebSocket("ws://" + location.hostname + ":81/");
    ws.onmessage = function (e) {
      var d = JSON.parse(e.data);                        // {"t":28.4,"h":61.0}
      temps.push(d.t); hums.push(d.h);
      if (temps.length > MAX) { temps.shift(); hums.shift(); }
      document.getElementById("t").innerText = d.t;
      document.getElementById("h").innerText = d.h;
      draw();
    };
    draw();
  </script>
</body>
</html>
)rawliteral";

String toJson(float t, float h) {
  return "{\"t\":" + String(t, 1) + ",\"h\":" + String(h, 1) + "}";
}

void handleRoot() {
  server.send(200, "text/html", PAGE);
}

// A new page connected: send it the readings it missed, so its graph isn't empty
void onWebSocket(uint8_t client, WStype_t type, uint8_t* payload, size_t length) {
  if (type == WStype_CONNECTED) {
    Serial.printf("Page %d connected, sending %d old readings\n", client, count);
    for (int i = 0; i < count; i++) {
      String json = toJson(temps[i], hums[i]);
      webSocket.sendTXT(client, json);
    }
  }
}

void setup() {
  Serial.begin(115200);
  dht.begin();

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

  if (millis() - lastRead > 2000) {        // the DHT11 can't be read faster than about once a second
    lastRead = millis();
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    if (isnan(t) || isnan(h)) {
      Serial.println("DHT11 read failed, check the wiring");
      return;
    }

    if (count == HISTORY) {                // full: forget the oldest, move the rest down
      for (int i = 1; i < HISTORY; i++) {
        temps[i - 1] = temps[i];
        hums[i - 1] = hums[i];
      }
      count--;
    }
    temps[count] = t;
    hums[count] = h;
    count++;

    String json = toJson(t, h);
    webSocket.broadcastTXT(json);          // to every open page
    Serial.println("Sent " + json);
  }
}
