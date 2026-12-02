// Extra 6: LED scheduler
//
// The ESP32 just obeys ON / OFF. The clock and the timetable live in Node-RED:
// set "on at" and "off at" on the dashboard and the LED follows the time of day.
//   subscribes  ws/<group>/led/set     ON / OFF from Node-RED
//   publishes   ws/<group>/led/state   the LED's real state
//
// Needs: nothing extra. LED: on-board (GPIO 2), or a relay on GPIO 2 for a real lamp.
// Node-RED: import nodered-flow.json from this folder (tab "Extra 6: LED scheduler").
// Library: "PubSubClient" by Nick O'Leary

#include <WiFi.h>
#include <PubSubClient.h>

#define WIFI_SSID    "IoT-Workshop"
#define WIFI_PASS    "change-me"
#define TOPIC_SET    "ws/g01/led/set"      // change g01 to your group
#define TOPIC_STATE  "ws/g01/led/state"
#define LED_PIN      2

WiFiClient net;
PubSubClient mqtt(net);

// Called when Node-RED sends ON or OFF
void onMessage(char* topic, byte* payload, unsigned int length) {
  String msg = "";
  for (int i = 0; i < length; i++) msg += (char)payload[i];
  Serial.println("Schedule says " + msg);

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
}
