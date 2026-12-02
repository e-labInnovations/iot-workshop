// Extra 3: A dashboard slider dims the LED
//
// Broker: broker.emqx.io, port 1883 (public, no password, NOT encrypted)
//   subscribes  ws/<group>/led/level         0 to 100 (%) from the dashboard slider
//   publishes   ws/<group>/led/level/state   the level the LED is really at
//
// Needs:     nothing extra (on-board LED on GPIO 2; an external LED + 220 ohm on GPIO 2 looks better)
// Node-RED:  import nodered-flow.json from this folder (tab "Extra 3: Dimmer")
// Library:   "PubSubClient" by Nick O'Leary

#include <WiFi.h>
#include <PubSubClient.h>

#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
#define TOPIC_LEVEL   "ws/g01/led/level"          // change g01 to your group
#define TOPIC_STATE   "ws/g01/led/level/state"
#define LED_PIN       2

WiFiClient net;
PubSubClient mqtt(net);

// Called when a message arrives on a subscribed topic
void onMessage(char* topic, byte* payload, unsigned int length) {
  String msg = "";
  for (int i = 0; i < length; i++) msg += (char)payload[i];

  int level = constrain(msg.toInt(), 0, 100);     // percent, kept between 0 and 100
  analogWrite(LED_PIN, level * 255 / 100);        // PWM: 0 = off, 255 = full brightness
  Serial.println("Brightness " + String(level) + " %");

  mqtt.publish(TOPIC_STATE, String(level).c_str(), true);   // retained
}

void connectMqtt() {
  while (!mqtt.connected()) {
    Serial.print("MQTT connecting... ");
    String clientId = "esp32-" + String(random(100000));
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("connected");
      mqtt.subscribe(TOPIC_LEVEL);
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
  mqtt.loop();      // must run often: this is where the slider's messages arrive
}
