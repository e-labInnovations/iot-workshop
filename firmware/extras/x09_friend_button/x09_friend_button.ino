// Extra 9: Friend's button
//
// Pair up with another group. Your button switches THEIR LED, their button switches YOURS.
//   publishes   ws/<FRIEND>/poke         "toggle" when you press your button
//   subscribes  ws/<MY_GROUP>/poke       someone poked you: toggle the LED
//   publishes   ws/<MY_GROUP>/poke/seen  your LED's new state, ON or OFF
//
// Needs: push button between GPIO 19 and GND (on-board LED on GPIO 2)
// Node-RED: import nodered-flow.json from this folder
// Library: "PubSubClient" by Nick O'Leary

#include <WiFi.h>
#include <PubSubClient.h>

#define WIFI_SSID   "IoT-Workshop"
#define WIFI_PASS   "change-me"
#define MY_GROUP    "g01"                  // your group
#define FRIEND      "g02"                  // the group you pair up with
#define LED_PIN     2
#define BUTTON_PIN  19

// Text written side by side is joined into one: "ws/" "g01" "/poke" = "ws/g01/poke"
#define TOPIC_POKE_ME      "ws/" MY_GROUP "/poke"
#define TOPIC_SEEN         "ws/" MY_GROUP "/poke/seen"
#define TOPIC_POKE_FRIEND  "ws/" FRIEND "/poke"

WiFiClient net;
PubSubClient mqtt(net);
bool ledOn = false;
bool lastButton = HIGH;                    // HIGH = not pressed (pull-up)
unsigned long lastChange = 0;

// Called when a message arrives on a subscribed topic: someone poked us
void onMessage(char* topic, byte* payload, unsigned int length) {
  ledOn = !ledOn;
  digitalWrite(LED_PIN, ledOn ? HIGH : LOW);
  Serial.println(ledOn ? "Poked! LED ON" : "Poked! LED OFF");
  mqtt.publish(TOPIC_SEEN, ledOn ? "ON" : "OFF");
}

void connectMqtt() {
  while (!mqtt.connected()) {
    Serial.print("MQTT connecting... ");
    String clientId = "esp32-" + String(random(100000));
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("connected");
      mqtt.subscribe(TOPIC_POKE_ME);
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
  pinMode(BUTTON_PIN, INPUT_PULLUP);       // reads LOW while pressed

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

  bool now = digitalRead(BUTTON_PIN);
  if (now != lastButton && millis() - lastChange > 50) {   // ignore the 50 ms of contact bounce
    lastChange = millis();
    lastButton = now;
    if (now == LOW) {                      // just pressed
      mqtt.publish(TOPIC_POKE_FRIEND, "toggle");
      Serial.println("Poked " FRIEND);
    }
  }
}
