// Extra 10: Telegram alert
//
// The ESP32 sends button presses and readings; Node-RED turns them into Telegram messages
// on your phone: one for every button press, and one when the room gets too hot.
//   publishes   ws/<group>/button    "pressed", each time you press the button
//   publishes   ws/<group>/sensors   {"temperature":..,"humidity":..} every 5 s
//
// Needs: push button between GPIO 19 and GND. DHT11 DATA -> GPIO 4, VCC -> 3V3, GND -> GND.
// Node-RED: import nodered-flow.json from this folder (tab "Extra 10: Telegram alert"),
// plus the palette node-red-contrib-telegrambot and your own bot (see the docs page).
// Libraries: "PubSubClient" by Nick O'Leary, "DHT sensor library" by Adafruit

#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
#define TOPIC_BUTTON  "ws/g01/button"      // change g01 to your group
#define TOPIC_DATA    "ws/g01/sensors"
#define BUTTON_PIN    19

DHT dht(4, DHT11);
WiFiClient net;
PubSubClient mqtt(net);
int lastState = HIGH;                      // HIGH = not pressed (the pull-up holds the pin high)
unsigned long lastChange = 0;
unsigned long lastSend = 0;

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

  int state = digitalRead(BUTTON_PIN);
  if (state != lastState && millis() - lastChange > 50) {   // ignore the 50 ms of contact bounce
    lastChange = millis();
    lastState = state;
    if (state == LOW) {                                      // LOW = just pressed
      mqtt.publish(TOPIC_BUTTON, "pressed");
      Serial.println("Button pressed");
    }
  }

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
