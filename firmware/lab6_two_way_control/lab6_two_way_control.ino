/*
 * Lab 6: Two-way IoT. Sensors go up, commands come down.
 * Lab 7: same sketch; switch the EDIT ME block to your own EMQX Serverless (TLS + login).
 *
 * Publishes
 *   ws/<GROUP_ID>/sensors     JSON every 5 s
 *   ws/<GROUP_ID>/button      "pressed" when the button is pressed
 *   ws/<GROUP_ID>/led/state   "ON" / "OFF"        (retained)
 *   ws/<GROUP_ID>/status      "online"            (retained, LWT = "offline")
 * Subscribes
 *   ws/<GROUP_ID>/led/set     "ON" / "OFF" / "TOGGLE"
 *
 * Libraries: "PubSubClient" by Nick O'Leary, "DHT sensor library" by Adafruit
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <DHT.h>
#include "ca_cert.h"

// ====== EDIT ME ======
#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
#define GROUP_ID      "g01"                   // your group number, lowercase, no spaces

// Lab 5 + 6: public broker, no TLS, no login. Anyone can read ws/<GROUP_ID>/#
#define MQTT_HOST     "broker.emqx.io"
#define MQTT_PORT     1883
#define MQTT_USER     ""                      // empty = no login
#define MQTT_PASS     ""
#define USE_TLS       0

// Lab 7: your own EMQX Serverless (TLS only). Replace the five lines above with:
//   #define MQTT_HOST  "xxxxxxxx.ala.asia-southeast1.emqxsl.com"  // EMQX Overview page
//   #define MQTT_PORT  8883
//   #define MQTT_USER  "esp32"                // EMQX > Access Control > Authentication
//   #define MQTT_PASS  "your-password"
//   #define USE_TLS    1
#define TLS_INSECURE  0                       // 1 = skip certificate check (debugging only!)
// =====================

#define DHT_PIN     4
#define DHT_TYPE    DHT11
#define LDR_PIN     34
#define BUTTON_PIN  19
#define LED_PIN     2      // on-board LED; an external LED or relay works on the same pin
#define PUBLISH_MS  5000

#if USE_TLS
WiFiClientSecure net;
#else
WiFiClient net;
#endif
PubSubClient mqtt(net);
DHT dht(DHT_PIN, DHT_TYPE);

const String base = String("ws/") + GROUP_ID;
const String tSensors  = base + "/sensors";
const String tButton   = base + "/button";
const String tLedSet   = base + "/led/set";
const String tLedState = base + "/led/state";
const String tStatus   = base + "/status";

String clientId;
bool ledOn = false;
unsigned long lastPublish = 0, lastMqttTry = 0, lastButtonChange = 0;
int lastButton = HIGH;

// No username -> connect without login (NULL), instead of logging in as ""
const char* user() { return MQTT_USER[0] ? MQTT_USER : nullptr; }
const char* pass() { return MQTT_USER[0] ? MQTT_PASS : nullptr; }

String num(float v, int decimals) {
  return isnan(v) ? String("null") : String(v, decimals);
}

void setLed(bool on) {
  ledOn = on;
  digitalWrite(LED_PIN, on ? HIGH : LOW);
  // Report the REAL state back, retained, so the dashboard is always correct
  mqtt.publish(tLedState.c_str(), on ? "ON" : "OFF", true);
  Serial.printf("LED -> %s\n", on ? "ON" : "OFF");
}

// Called by PubSubClient when a subscribed message arrives
void onMessage(char* topic, byte* payload, unsigned int length) {
  String msg;
  for (unsigned int i = 0; i < length; i++) msg += (char)payload[i];
  msg.trim();
  msg.toUpperCase();
  Serial.printf("RECV %s : %s\n", topic, msg.c_str());

  if (tLedSet == topic) {
    if (msg == "ON" || msg == "1" || msg == "TRUE") setLed(true);
    else if (msg == "OFF" || msg == "0" || msg == "FALSE") setLed(false);
    else if (msg == "TOGGLE") setLed(!ledOn);
  }
}

void connectWiFi() {
  Serial.printf("Wi-Fi: connecting to %s", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.printf("\nWi-Fi: connected, IP %s\n", WiFi.localIP().toString().c_str());
}

bool connectMqtt() {
  Serial.printf("MQTT: connecting to %s:%d as %s ... ", MQTT_HOST, MQTT_PORT, clientId.c_str());
  // Last Will: if we vanish without saying goodbye, the broker publishes "offline" for us
  if (!mqtt.connect(clientId.c_str(), user(), pass(), tStatus.c_str(), 1, true, "offline")) {
    Serial.printf("failed, state=%d (see docs/troubleshooting.md)\n", mqtt.state());
    return false;
  }
  Serial.println("connected");
  mqtt.publish(tStatus.c_str(), "online", true);
  mqtt.subscribe(tLedSet.c_str(), 1);
  mqtt.publish(tLedState.c_str(), ledOn ? "ON" : "OFF", true);
  return true;
}

void publishSensors() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  int light = map(analogRead(LDR_PIN), 0, 4095, 0, 100);

  String json = String("{\"temperature\":") + num(t, 1) +
                ",\"humidity\":" + num(h, 1) +
                ",\"light\":" + light +
                ",\"led\":" + (ledOn ? "true" : "false") +
                ",\"rssi\":" + WiFi.RSSI() +
                ",\"uptime\":" + (millis() / 1000) + "}";

  bool ok = mqtt.publish(tSensors.c_str(), json.c_str());
  Serial.printf("%s %s -> %s\n", ok ? "PUB" : "FAIL", tSensors.c_str(), json.c_str());
}

void checkButton() {
  int b = digitalRead(BUTTON_PIN);
  if (b != lastButton && millis() - lastButtonChange > 50) {
    lastButtonChange = millis();
    lastButton = b;
    if (b == LOW) {
      mqtt.publish(tButton.c_str(), "pressed");
      setLed(!ledOn);  // local control still works, and the dashboard follows
    }
  }
}

void setup() {
  Serial.begin(115200);
  delay(500);
  pinMode(LED_PIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  dht.begin();

  clientId = String("esp32-") + GROUP_ID + "-" + String((uint32_t)ESP.getEfuseMac(), HEX);

#if USE_TLS
#if TLS_INSECURE
  net.setInsecure();
#else
  net.setCACert(EMQX_CA_CERT);
#endif
#endif

  connectWiFi();
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(onMessage);
  mqtt.setBufferSize(512);
  mqtt.setKeepAlive(30);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) connectWiFi();

  if (!mqtt.connected()) {
    if (millis() - lastMqttTry > 5000) {
      lastMqttTry = millis();
      connectMqtt();
    }
    return;
  }
  mqtt.loop();
  checkButton();

  if (millis() - lastPublish >= PUBLISH_MS) {
    lastPublish = millis();
    publishSensors();
  }
}
