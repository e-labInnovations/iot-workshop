// Extra 7: Inside vs outside
//
// Publishes the room's temperature and humidity to ws/<group>/sensors every 5 s.
// Node-RED asks a free weather service (Open-Meteo, no key needed) for the weather
// outside, and the dashboard shows inside and outside side by side.
//
// Needs: DHT11 (DATA -> GPIO 4, VCC -> 3V3, GND -> GND)
// Node-RED: import nodered-flow.json from this folder
// Libraries: "PubSubClient" by Nick O'Leary, "DHT sensor library" by Adafruit

#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

#define WIFI_SSID   "IoT-Workshop"
#define WIFI_PASS   "change-me"
#define TOPIC_DATA  "ws/g01/sensors"      // change g01 to your group

DHT dht(4, DHT11);
WiFiClient net;
PubSubClient mqtt(net);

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

  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (!isnan(t) && !isnan(h)) {
    String json = "{\"temperature\":" + String(t) + ",\"humidity\":" + String(h) + "}";
    mqtt.publish(TOPIC_DATA, json.c_str());
    Serial.println("Published " + json);
  }

  delay(5000);
}
