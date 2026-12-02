// Extra 4: Night light in the cloud
//
// The ESP32 only measures and obeys. Node-RED decides.
//   publishes   ws/<group>/light     light level 0..100 % every 2 s
//   subscribes  ws/<group>/led/set   ON / OFF from Node-RED's rule
//   publishes   ws/<group>/led/state the LED's real state
//
// Needs: LDR from 3V3 to GPIO 34, 10 kΩ from GPIO 34 to GND. LED: on-board (GPIO 2).
// Node-RED: import nodered-flow.json from this folder (tab "Extra 4: Night light in the cloud").
// Library: "PubSubClient" by Nick O'Leary

#include <WiFi.h>
#include <PubSubClient.h>

#define WIFI_SSID    "IoT-Workshop"
#define WIFI_PASS    "change-me"
#define TOPIC_LIGHT  "ws/g01/light"        // change g01 to your group
#define TOPIC_SET    "ws/g01/led/set"
#define TOPIC_STATE  "ws/g01/led/state"
#define LDR_PIN      34
#define LED_PIN      2

WiFiClient net;
PubSubClient mqtt(net);
unsigned long lastSend = 0;

// Called when Node-RED sends ON or OFF
void onMessage(char* topic, byte* payload, unsigned int length) {
  String msg = "";
  for (int i = 0; i < length; i++) msg += (char)payload[i];
  Serial.println("Node-RED says " + msg);

  if (msg == "ON") digitalWrite(LED_PIN, HIGH);
  if (msg == "OFF") digitalWrite(LED_PIN, LOW);
  mqtt.publish(TOPIC_STATE, msg.c_str(), true);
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
  mqtt.loop();

  if (millis() - lastSend > 2000) {
    lastSend = millis();
    int light = analogRead(LDR_PIN) * 100 / 4095;   // 0 = dark, 100 = bright
    mqtt.publish(TOPIC_LIGHT, String(light).c_str());
    Serial.println("Light " + String(light) + " %");
  }
}
