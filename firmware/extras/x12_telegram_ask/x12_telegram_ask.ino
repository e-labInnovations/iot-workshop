// Extra 12: Ask your room on Telegram
//
// The ESP32 sends readings every 5 s. Node-RED remembers the latest one, and when you send
// /temp to your Telegram bot it answers with the temperature, humidity and how old they are.
//   publishes   ws/<group>/sensors   {"temperature":..,"humidity":..} every 5 s
//
// Needs: DHT11 DATA -> GPIO 4, VCC -> 3V3, GND -> GND.
// Node-RED: import nodered-flow.json from this folder (tab "Extra 12: Ask your room"),
// plus the palette node-red-contrib-telegrambot and your own bot (see the docs page).
// Libraries: "PubSubClient" by Nick O'Leary, "DHT sensor library" by Adafruit

#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

#define WIFI_SSID   "IoT-Workshop"
#define WIFI_PASS   "change-me"
#define TOPIC_DATA  "ws/g01/sensors"       // change g01 to your group

DHT dht(4, DHT11);
WiFiClient net;
PubSubClient mqtt(net);
unsigned long lastSend = 0;

void connectMqtt() {
  while (!mqtt.connected()) {
    Serial.print("MQTT connecting... ");
    String clientId = "esp32-" + String(random(100000));
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("connected");
    } else {
      Serial.print("failed, state ");
      Serial.println(mqtt.state());
      delay(2000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  dht.begin();

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");

  mqtt.setServer("broker.emqx.io", 1883);
}

void loop() {
  connectMqtt();
  mqtt.loop();

  if (millis() - lastSend > 5000) {
    lastSend = millis();
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    if (!isnan(t) && !isnan(h)) {
      String json = "{\"temperature\":" + String(t) + ",\"humidity\":" + String(h) + "}";
      mqtt.publish(TOPIC_DATA, json.c_str());
      Serial.println("Published " + json);
    }
  }
}
