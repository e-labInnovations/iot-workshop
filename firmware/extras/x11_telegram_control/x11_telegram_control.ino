// Extra 11: Control the LED from Telegram
//
// You send /on or /off to your Telegram bot; Node-RED turns that into an MQTT command.
// The ESP32 switches the LED and reports the real state, which the bot sends back to you.
//   subscribes  ws/<group>/led/set     ON / OFF from Node-RED
//   publishes   ws/<group>/led/state   the LED's real state (retained)
//
// Needs: nothing extra, the on-board LED (GPIO 2).
// Node-RED: import nodered-flow.json from this folder (tab "Extra 11: Control from Telegram"),
// plus the palette node-red-contrib-telegrambot and your own bot (see the docs page).
// Libraries: "PubSubClient" by Nick O'Leary

#include <WiFi.h>
#include <PubSubClient.h>

#define WIFI_SSID    "IoT-Workshop"
#define WIFI_PASS    "change-me"
#define TOPIC_SET    "ws/g01/led/set"       // change g01 to your group
#define TOPIC_STATE  "ws/g01/led/state"
#define LED_PIN      2

WiFiClient net;
PubSubClient mqtt(net);

// Called when Node-RED sends ON or OFF
void onMessage(char* topic, byte* payload, unsigned int length) {
  String msg = "";
  for (int i = 0; i < length; i++) msg += (char)payload[i];
  Serial.println("Received " + msg);

  if (msg == "ON") digitalWrite(LED_PIN, HIGH);
  if (msg == "OFF") digitalWrite(LED_PIN, LOW);
  String state = digitalRead(LED_PIN) == HIGH ? "ON" : "OFF";
  mqtt.publish(TOPIC_STATE, state.c_str(), true);   // retained: the last state is kept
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
  mqtt.loop();      // must run often: this is where commands arrive
}
