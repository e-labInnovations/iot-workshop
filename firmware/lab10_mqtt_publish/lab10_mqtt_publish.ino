// Lab 10: Publish sensor readings over MQTT
//
// Broker: broker.emqx.io, port 1883 (public, no password, NOT encrypted)
// Topic:  ws/<group>/sensors
//
// Libraries: "PubSubClient" by Nick O'Leary, "DHT sensor library" by Adafruit

#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

#define WIFI_SSID  "IoT-Workshop"
#define WIFI_PASS  "change-me"
#define TOPIC      "ws/g01/sensors"      // change g01 to your group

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
    mqtt.publish(TOPIC, json.c_str());
    Serial.println("Published " + json);
  }

  delay(5000);
}
