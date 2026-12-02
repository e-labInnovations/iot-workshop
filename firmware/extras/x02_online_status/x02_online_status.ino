// Extra 2: An online / offline badge, kept up to date by the broker itself
//
// Broker: broker.emqx.io, port 1883 (public, no password, NOT encrypted)
//   publishes   ws/<group>/status   "online" when connected (retained)
//   last will   ws/<group>/status   "offline": the BROKER publishes this if the ESP32 disappears
//
// Needs:     nothing extra (the on-board LED shows "connected")
// Node-RED:  import nodered-flow.json from this folder (tab "Extra 2: Online badge")
// Library:   "PubSubClient" by Nick O'Leary

#include <WiFi.h>
#include <PubSubClient.h>

#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
#define TOPIC_STATUS  "ws/g01/status"     // change g01 to your group
#define LED_PIN       2

WiFiClient net;
PubSubClient mqtt(net);

void connectMqtt() {
  while (!mqtt.connected()) {
    digitalWrite(LED_PIN, LOW);
    Serial.print("MQTT connecting... ");
    String clientId = "esp32-" + String(random(100000));
    // the last 4 values are the "last will": topic, QoS 1, retained, message
    if (mqtt.connect(clientId.c_str(), TOPIC_STATUS, 1, true, "offline")) {
      Serial.println("connected");
      mqtt.publish(TOPIC_STATUS, "online", true);   // retained: new dashboards see it at once
      digitalWrite(LED_PIN, HIGH);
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
  mqtt.loop();      // also sends the "I'm still here" pings the broker waits for
}
