// Extra 1: Press the button, get a notification on the dashboard
//
// Broker: broker.emqx.io, port 1883 (public, no password, NOT encrypted)
//   publishes   ws/<group>/button   "pressed", each time you press the button
//
// Needs:     push button between GPIO 19 and GND (no resistor: the ESP32's own pull-up is used)
// Node-RED:  import nodered-flow.json from this folder (tab "Extra 1: Button notification")
// Library:   "PubSubClient" by Nick O'Leary

#include <WiFi.h>
#include <PubSubClient.h>

#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
#define TOPIC_BUTTON  "ws/g01/button"     // change g01 to your group
#define BUTTON_PIN    19

WiFiClient net;
PubSubClient mqtt(net);
int lastState = HIGH;                     // HIGH = not pressed (the pull-up holds the pin high)
unsigned long lastChange = 0;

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
  pinMode(BUTTON_PIN, INPUT_PULLUP);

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

  int state = digitalRead(BUTTON_PIN);
  if (state != lastState && millis() - lastChange > 50) {   // ignore the 50 ms of contact bounce
    lastChange = millis();
    lastState = state;
    if (state == LOW) {                                      // LOW = pressed
      mqtt.publish(TOPIC_BUTTON, "pressed");
      Serial.println("Button pressed: published");
    }
  }
}
