// Extra 5: Too-hot alert
//
// The ESP32 sends readings; Node-RED compares them with the limit you set on the dashboard
// and switches an alarm on the ESP32: the LED blinks fast while it's too hot.
//   publishes   ws/<group>/sensors   {"temperature":..,"humidity":..} every 5 s
//   subscribes  ws/<group>/alarm     ON / OFF from Node-RED
//
// Needs: DHT11 DATA -> GPIO 4, VCC -> 3V3, GND -> GND. LED: on-board (GPIO 2).
// Node-RED: import nodered-flow.json from this folder (tab "Extra 5: Too-hot alert").
// Libraries: "PubSubClient" by Nick O'Leary, "DHT sensor library" by Adafruit

#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

#define WIFI_SSID    "IoT-Workshop"
#define WIFI_PASS    "change-me"
#define TOPIC_DATA   "ws/g01/sensors"      // change g01 to your group
#define TOPIC_ALARM  "ws/g01/alarm"
#define LED_PIN      2

DHT dht(4, DHT11);
WiFiClient net;
PubSubClient mqtt(net);
unsigned long lastSend = 0;
unsigned long lastBlink = 0;
bool alarmOn = false;

// Called when Node-RED switches the alarm
void onMessage(char* topic, byte* payload, unsigned int length) {
  String msg = "";
  for (int i = 0; i < length; i++) msg += (char)payload[i];
  Serial.println("Alarm " + msg);

  alarmOn = (msg == "ON");
  if (!alarmOn) digitalWrite(LED_PIN, LOW);
}

void connectMqtt() {
  while (!mqtt.connected()) {
    Serial.print("MQTT connecting... ");
    String clientId = "esp32-" + String(random(100000));
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("connected");
      mqtt.subscribe(TOPIC_ALARM);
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
  mqtt.loop();

  // blink fast while the alarm is on, without stopping the rest of the loop
  if (alarmOn && millis() - lastBlink > 150) {
    lastBlink = millis();
    digitalWrite(LED_PIN, !digitalRead(LED_PIN));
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
