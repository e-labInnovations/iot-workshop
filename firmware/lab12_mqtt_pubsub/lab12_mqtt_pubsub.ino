// Lab 12: Publish sensors AND subscribe to LED commands over MQTT
//
// Broker: broker.emqx.io, port 1883 (public, no password, NOT encrypted)
//   publishes   ws/<group>/sensors     every 5 s
//   subscribes  ws/<group>/led/set     ON / OFF from the dashboard
//   publishes   ws/<group>/led/state   the LED's real state, so the switch moves
//
// Libraries: "PubSubClient" by Nick O'Leary, "DHT sensor library" by Adafruit

#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

#define WIFI_SSID    "IoT-Workshop"
#define WIFI_PASS    "change-me"
#define TOPIC_DATA   "ws/g01/sensors"      // change g01 to your group
#define TOPIC_SET    "ws/g01/led/set"
#define TOPIC_STATE  "ws/g01/led/state"
#define LED_PIN      2

DHT dht(4, DHT11);
WiFiClient net;
PubSubClient mqtt(net);
unsigned long lastSend = 0;

// Called when a message arrives on a subscribed topic
void onMessage(char* topic, byte* payload, unsigned int length) {
  String msg = "";
  for (int i = 0; i < length; i++) msg += (char)payload[i];
  Serial.println("Received " + msg);

  if (msg == "ON") digitalWrite(LED_PIN, HIGH);
  if (msg == "OFF") digitalWrite(LED_PIN, LOW);
  mqtt.publish(TOPIC_STATE, msg.c_str(), true);   // retained: last state is kept
}

void connectMqtt() {
  while (!mqtt.connected()) {
    Serial.print("MQTT connecting... ");
    String clientId = "esp32-" + String(random(100000));
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("connected");
      mqtt.subscribe(TOPIC_SET);
    } else {
      Serial.print("failed, state ");
      Serial.println(mqtt.state());
      delay(2000);
    }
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

  mqtt.setServer("broker.emqx.io", 1883);
  mqtt.setCallback(onMessage);
}

void loop() {
  connectMqtt();
  mqtt.loop();      // must run often: this is where messages arrive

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
